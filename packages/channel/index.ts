import { setTimeout as sleep } from "node:timers/promises";
import { channel as buyer } from "@stellar/mpp/channel/client";
import {
	closeWithLatestCommitment,
	getChannelState,
	channel as seller,
} from "@stellar/mpp/channel/server";
import {
	Contract,
	hash,
	Keypair,
	Networks,
	nativeToScVal,
	rpc,
	StrKey,
	scValToNative,
	type Transaction,
	TransactionBuilder,
	xdr,
} from "@stellar/stellar-sdk";
import type { Store } from "mppx";
import { Mppx as Client } from "mppx/client";
import { Mppx as Server } from "mppx/server";
import type { Ledger } from "../core/index.ts";
import { asset, decimal } from "../schemas/index.ts";

function store(ledger: Ledger): Store.AtomicStore {
	const db = ledger.db;
	db.exec("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)");
	const get = (k: string) =>
		JSON.parse(
			String(db.prepare("SELECT v FROM kv WHERE k=?").get(k)?.v ?? null),
		);
	const put = (k: string, v: unknown) =>
		db
			.prepare("INSERT OR REPLACE INTO kv VALUES(?,?)")
			.run(k, JSON.stringify(v));
	const del = (k: string) => db.prepare("DELETE FROM kv WHERE k=?").run(k);
	return {
		async get(k) {
			return get(k);
		},
		async put(k, v) {
			put(k, v);
		},
		async delete(k) {
			del(k);
		},
		async update(k, fn) {
			return ledger.atomic(() => {
				const change = fn(get(k));
				if (change.op === "set") put(k, change.value);
				if (change.op === "delete") del(k);
				return change.result;
			});
		},
	};
}

// The close ceiling when no setting says otherwise: the pinned MPP build's own
// default, 1 XLM.
export const DEFAULT_CHANNEL_MAX_FEE_STROOPS = 10_000_000;
// The close ceiling in stroops from its setting. Unset or zero keeps the
// default; anything but a whole number of stroops is refused.
export function channelMaxFee(value: string | undefined) {
	if (!value || value === "0") return DEFAULT_CHANNEL_MAX_FEE_STROOPS;
	if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)))
		throw Error(
			"ORBIT_CHANNEL_MAX_FEE_STROOPS must be a whole number of stroops",
		);
	return Number(value);
}
export type ChannelAdminMethod = "close_start" | "refund";

export async function rememberChannelCall(
	ledger: Ledger,
	channel: string,
	method: ChannelAdminMethod,
	ref: string,
) {
	await store(ledger).put(`channelcall:${method}:${channel}:${ref}`, {
		at: new Date().toISOString(),
	});
}

export async function invokeChannelAdmin(
	channel: string,
	method: ChannelAdminMethod,
	envelopeSigner: string,
	client: rpc.Server,
	record: (ref: string) => void | Promise<void>,
) {
	const keypair = Keypair.fromSecret(envelopeSigner);
	const tx = new TransactionBuilder(
		await client.getAccount(keypair.publicKey()),
		{
			fee: "10000",
			networkPassphrase: Networks.TESTNET,
		},
	)
		.addOperation(new Contract(channel).call(method))
		.setTimeout(90)
		.build();
	const prepared = await client.prepareTransaction(tx);
	prepared.sign(keypair);
	const ref = Buffer.from(prepared.hash()).toString("hex");
	await record(ref);
	const sent = await client.sendTransaction(prepared);
	if (sent.status !== "PENDING")
		throw Error(`Channel submission ${sent.status} for ${ref}`);
	for (let attempt = 0; attempt < 40; attempt++) {
		await sleep(1500);
		const result = await client.getTransaction(ref);
		if (result.status === "SUCCESS") return ref;
		if (result.status === "FAILED")
			throw Error(`Channel ${method} transaction failed: ${ref}`);
	}
	throw Error(`Check pending channel transaction ${ref}`);
}

export function channelServer(
	ledger: Ledger,
	channel: string,
	commitmentKey: string,
	secretKey: string,
	recipient: string,
) {
	const server = Server.create({
		secretKey,
		methods: [
			seller({
				channel,
				commitmentKey,
				recipient,
				currency: asset.parse(ledger.asset.split(":").at(-1)),
				network: "stellar:testnet",
				store: store(ledger),
			}),
		],
	});
	return async (req: Request, amount: number, run: () => Promise<Response>) => {
		const result = await server.channel({ channel, amount: decimal(amount) })(
			req,
		);
		if (result.status === 402) return result.challenge;
		return result.withReceipt(await run());
	};
}
export async function voucher(
	ledger: Ledger,
	channel: string,
	commitmentSecret: string,
	amount: number,
	url: string,
	init: RequestInit,
) {
	let ref = "";
	let challenged = false;
	const client = Client.create({
		polyfill: false,
		methods: [
			buyer({
				commitmentSecret,
				network: "stellar:testnet",
				allowedChannels: [channel],
				store: store(ledger),
				onProgress(event) {
					if (event.type === "challenge") {
						if (challenged || BigInt(event.amount) !== BigInt(amount))
							throw Error("Unexpected MPP price");
						challenged = true;
					}
					if (event.type === "signed")
						ref = `voucher:${channel}:${event.cumulativeAmount}`;
				},
			}),
		],
	});
	const response = await client.fetch(url, {
		...init,
		redirect: "error",
		signal: init.signal ?? AbortSignal.timeout(120000),
	});
	if (!ref || !response.ok || !response.headers.has("payment-receipt"))
		throw Error("Missing MPP receipt");
	return { response, ref };
}

export type ChannelClosePayout = {
	ref: string;
	amount: bigint;
	ledger: number;
};

type EventClient = {
	getLatestLedger(): Promise<{ sequence: number }>;
	getTransaction(ref: string): Promise<rpc.Api.GetTransactionResponse>;
	getEvents(
		request: rpc.Api.GetEventsRequest,
	): Promise<rpc.Api.GetEventsResponse>;
};

function withdrawPayouts(events: rpc.Api.EventResponse[]) {
	const withdrawals = new Map<string, { amount: bigint; ledger: number }>();
	for (const event of events) {
		const type = event.topic[0] ? String(scValToNative(event.topic[0])) : "";
		if (type !== "withdraw") continue;
		const fields = scValToNative(event.value) as Record<string, unknown>;
		withdrawals.set(event.txHash, {
			amount: BigInt(fields.amount as string | number | bigint),
			ledger: event.ledger,
		});
	}
	return [...withdrawals.entries()].map(([ref, payout]) => ({
		ref,
		...payout,
	}));
}

export function closePayoutEvents(events: rpc.Api.EventResponse[]) {
	const closes = new Set<string>();
	for (const event of events) {
		const type = event.topic[0] ? String(scValToNative(event.topic[0])) : "";
		const fields = scValToNative(event.value) as Record<string, unknown>;
		if (type === "close" && Number(fields.effective_at_ledger) === event.ledger)
			closes.add(event.txHash);
	}
	return withdrawPayouts(events).filter(({ ref }) => closes.has(ref));
}

export function transactionInvokesChannelClose(
	tx: rpc.Api.GetTransactionResponse,
	channel: string,
) {
	if (tx.status !== "SUCCESS") return false;
	const op =
		tx.envelopeXdr.type === "envelopeTypeTx"
			? tx.envelopeXdr.v1.tx.operations[0]?.body
			: null;
	const host =
		op?.type === "invokeHostFunction"
			? op.invokeHostFunctionOp.hostFunction
			: null;
	const call =
		host?.type === "hostFunctionTypeInvokeContract"
			? host.invokeContract
			: null;
	return (
		call?.contractAddress.type === "scAddressTypeContract" &&
		StrKey.encodeContract(call.contractAddress.contractId.value) === channel &&
		Buffer.from(call.functionName.bytes).toString() === "close"
	);
}

function largestPayout(payouts: ChannelClosePayout[]) {
	return payouts.reduce((largest, payout) =>
		payout.amount > largest.amount ? payout : largest,
	);
}

export async function scanChannelClosePayout(
	channel: string,
	startLedger: number,
	endLedger: number,
	client: EventClient,
) {
	const filters: rpc.Api.EventFilter[] = [
		{
			type: "contract",
			contractIds: [channel],
			topics: [["*"]],
		},
	];
	const events: rpc.Api.EventResponse[] = [];
	let pages = 0;
	for (
		let windowStart = startLedger;
		windowStart < endLedger;
		windowStart += 10000
	) {
		const windowEnd = Math.min(windowStart + 10000, endLedger);
		let cursor: string | undefined;
		for (;;) {
			if (++pages > 1000)
				throw Error(`Channel close event scan did not finish for ${channel}`);
			const response = await client.getEvents(
				cursor
					? { filters, cursor, limit: 100 }
					: {
							filters,
							startLedger: windowStart,
							endLedger: windowEnd,
							limit: 100,
						},
			);
			events.push(...response.events);
			if (response.events.length < 100) break;
			if (!response.cursor || response.cursor === cursor)
				throw Error(`Channel close event scan did not advance for ${channel}`);
			cursor = response.cursor;
		}
	}
	const correlated = closePayoutEvents(events);
	if (correlated.length) return largestPayout(correlated);
	const verified: ChannelClosePayout[] = [];
	for (const candidate of withdrawPayouts(events)) {
		const tx = await client.getTransaction(candidate.ref);
		if (transactionInvokesChannelClose(tx, channel)) verified.push(candidate);
	}
	return verified.length ? largestPayout(verified) : null;
}

export async function recoverChannelClose(
	ledger: Ledger,
	channel: string,
	rpcUrl?: string,
	client: EventClient = new rpc.Server(
		rpcUrl ?? "https://soroban-testnet.stellar.org",
	),
	readState: typeof getChannelState = getChannelState,
): Promise<ChannelClosePayout | null> {
	const storage = store(ledger);
	if (typeof (await storage.get(`close:${channel}`)) === "string") return null;
	const cumulative = (await storage.get(
		`stellar:channel:cumulative:${channel}`,
	)) as { amount?: unknown } | null;
	if (!cumulative || BigInt(String(cumulative.amount ?? 0)) === 0n) return null;
	const state = await readState({
		channel,
		network: "stellar:testnet",
		rpcUrl,
	});
	if (state.closeEffectiveAtLedger === null || state.withdrawn === 0n)
		return null;
	const closed = (await storage.get(`stellar:channel:closed:${channel}`)) as {
		amount?: unknown;
		txHash?: unknown;
	} | null;
	if (
		closed &&
		typeof closed.txHash === "string" &&
		/^[0-9a-f]{64}$/.test(closed.txHash)
	)
		return {
			ref: closed.txHash,
			amount: BigInt(String(closed.amount ?? state.withdrawn)),
			ledger: state.closeEffectiveAtLedger,
		};
	const latest = await client.getLatestLedger();
	if (state.closeEffectiveAtLedger > latest.sequence) return null;
	return scanChannelClosePayout(
		channel,
		state.closeEffectiveAtLedger,
		latest.sequence + 1,
		client,
	);
}

function recordChannelClose(
	ledger: Ledger,
	channel: string,
	ref: string,
	amount: number,
) {
	store(ledger);
	ledger.atomic(() => {
		if (amount > 0) ledger.credit(ref, amount);
		ledger.db
			.prepare("INSERT OR REPLACE INTO kv VALUES(?,?)")
			.run(`close:${channel}`, JSON.stringify(ref));
	});
}

// The domain the one-way channel contract writes into every commitment it
// verifies, its `symbol_short!("chancmmt")`.
const COMMITMENT_DOMAIN = "chancmmt";

// Refuses commitment bytes unless they are the commitment for this channel,
// this amount and this network under the channel's own domain. A simulation is
// not authenticated, so an RPC can hand back any bytes; none are signed before
// they are checked. The pinned MPP build makes the same check before it signs,
// and does not export it.
function assertCommitmentBinds(
	bytes: Uint8Array,
	channel: string,
	amount: bigint,
	passphrase: string,
) {
	let decoded: unknown;
	try {
		decoded = scValToNative(xdr.ScVal.fromXDR(Buffer.from(bytes)));
	} catch (error) {
		throw Error(
			`Refusing to sign the simulated commitment: it does not decode (${
				error instanceof Error ? error.message : String(error)
			})`,
		);
	}
	if (decoded === null || typeof decoded !== "object" || Array.isArray(decoded))
		throw Error("Refusing to sign the simulated commitment: it is not one");
	const commitment = decoded as Record<string, unknown>;
	if (commitment.domain !== COMMITMENT_DOMAIN)
		throw Error(
			"Refusing to sign the simulated commitment: its domain is not the channel's",
		);
	if (commitment.channel !== channel)
		throw Error(
			"Refusing to sign the simulated commitment: it is for another channel",
		);
	let bound: bigint;
	try {
		bound = BigInt(commitment.amount as string | number | bigint);
	} catch {
		throw Error(
			"Refusing to sign the simulated commitment: its amount is not an integer",
		);
	}
	if (bound !== amount)
		throw Error(
			`Refusing to sign the simulated commitment: it is for ${bound}, not ${amount}`,
		);
	if (
		!(commitment.network instanceof Uint8Array) ||
		!Buffer.from(commitment.network).equals(hash(Buffer.from(passphrase)))
	)
		throw Error(
			"Refusing to sign the simulated commitment: it is for another network",
		);
}

// What closing the channel would cost now, in stroops, computed as the pinned
// MPP build computes it before it signs: the simulation's resource fee plus the
// 100-stroop inclusion fee. The commitment is for one stroop less than the
// deposit, so the simulated close pays the recipient and refunds the funder,
// like the close a demo makes. Nothing is sent, but one signature does leave
// this process: the RPC reads it to simulate the close.
//
// The chain simulates a close only when the channel's own key signed its
// commitment, so a fee read on a channel that holds a payment would hand the
// RPC a signature worth that payment. `channel` and `commitment` must therefore
// be a channel deployed for this reading alone, with a throwaway key;
// `setup:testnet` deploys one of two stroops. The bytes the RPC returns are
// checked against the channel, the amount, the network and the domain before
// anything is signed over them.
export async function closingFee(
	channel: string,
	recipient: Keypair,
	commitment: Keypair,
	deposit: number,
	client: rpc.Server = new rpc.Server("https://soroban-testnet.stellar.org"),
) {
	const contract = new Contract(channel);
	const unsigned = async (name: string, ...args: xdr.ScVal[]) =>
		new TransactionBuilder(await client.getAccount(recipient.publicKey()), {
			fee: "100",
			networkPassphrase: Networks.TESTNET,
		})
			.addOperation(contract.call(name, ...args))
			.setTimeout(180)
			.build();
	// A failed simulation carries no fee, so it is an error and not a number.
	const simulate = async (transaction: Transaction) => {
		const simulated = await client.simulateTransaction(transaction);
		if (!rpc.Api.isSimulationSuccess(simulated))
			throw Error(
				`Simulating the channel close failed: ${"error" in simulated ? simulated.error : "unknown error"}`,
			);
		return simulated;
	};
	const bound = BigInt(Math.max(deposit - 1, 0));
	const amount = nativeToScVal(bound, { type: "i128" });
	const commitmentBytes = (
		await simulate(await unsigned("prepare_commitment", amount))
	).result?.retval;
	if (!commitmentBytes)
		throw Error("Simulating the channel close returned no commitment");
	const message = Buffer.from(scValToNative(commitmentBytes) as Uint8Array);
	assertCommitmentBinds(message, channel, bound, Networks.TESTNET);
	const signature = nativeToScVal(Buffer.from(commitment.sign(message)), {
		type: "bytes",
	});
	const close = await unsigned("close", amount, signature);
	return Number(
		rpc.assembleTransaction(close, await simulate(close)).build().fee,
	);
}

// Everything a close needs besides the ledger and the channel. Only the
// signer is required; the rest falls back to the pinned MPP build's close,
// Orbit's recovery scan, the default RPC and the default close ceiling.
export type SettleOptions = {
	envelopeSigner: string;
	rpcUrl?: string;
	close?: typeof closeWithLatestCommitment;
	recover?: typeof recoverChannelClose;
	maxFeeStroops?: number;
};

export async function settle(
	ledger: Ledger,
	channel: string,
	{
		envelopeSigner,
		rpcUrl,
		close = closeWithLatestCommitment,
		recover = recoverChannelClose,
		maxFeeStroops = DEFAULT_CHANNEL_MAX_FEE_STROOPS,
	}: SettleOptions,
) {
	const storage = store(ledger);
	const ref = await close({
		store: storage,
		channel,
		network: "stellar:testnet",
		feePayer: { envelopeSigner },
		rpcUrl,
		maxFeeBumpStroops: maxFeeStroops,
	});
	if (ref) {
		const state = (await storage.get(
			`stellar:channel:cumulative:${channel}`,
		)) as { amount: string };
		recordChannelClose(ledger, channel, ref, Number(state.amount));
		return ref;
	}
	const recovered = await recover(ledger, channel, rpcUrl);
	if (recovered) {
		recordChannelClose(
			ledger,
			channel,
			recovered.ref,
			Number(recovered.amount),
		);
		return recovered.ref;
	}
	return null;
}

export async function channelClose(ledger: Ledger, channel: string) {
	const ref = await store(ledger).get(`close:${channel}`);
	return typeof ref === "string" ? ref : null;
}
