import { createHash } from "node:crypto";
import {
	Contract,
	Keypair,
	Networks,
	rpc,
	StrKey,
	scValToNative,
	TransactionBuilder,
} from "@stellar/stellar-sdk";
import {
	type ChannelAdminMethod,
	invokeChannelAdmin,
	rememberChannelCall,
} from "../channel/index.ts";
import type { Fee, Ledger } from "../core/index.ts";
import { server } from "../rails/escrow.ts";
import { feeRoute } from "../rails/recovery.ts";
import { hash } from "../schemas/index.ts";
import type { config } from "./index.ts";

type Options = ReturnType<typeof config>;
export function warning(
	latest: number,
	deadline: number | null,
	balance: bigint,
) {
	if (deadline === null || !balance) return null;
	return latest >= deadline
		? "Funder can reclaim now"
		: `Settle before ledger ${deadline} (${deadline - latest} ledgers left)`;
}

export type ChannelAdminState = {
	balance: string;
	deadline: number | null;
	latestLedger: number;
};

export function channelAdminPlan(
	method: ChannelAdminMethod,
	state: ChannelAdminState,
) {
	const balance = BigInt(state.balance);
	if (balance === 0n) return "already-empty";
	if (method === "close_start") {
		if (state.deadline === null) return "send";
		return state.latestLedger >= state.deadline
			? "reclaim-ready"
			: "already-closing";
	}
	if (state.deadline === null)
		throw Error("Channel close has not started; use close-start first");
	const left = state.deadline - state.latestLedger;
	if (left > 0)
		throw Error(
			`Reclaim available after ledger ${state.deadline} (${left} ledgers left)`,
		);
	return "send";
}

export async function administerChannel(
	ledger: Ledger,
	client: ReturnType<typeof server>,
	channel: string,
	method: ChannelAdminMethod,
	envelopeSigner: string,
	read: typeof channelState = channelState,
	invoke: typeof invokeChannelAdmin = invokeChannelAdmin,
) {
	const state = await read(channel, client);
	if (state.from !== Keypair.fromSecret(envelopeSigner).publicKey())
		throw Error("ORBIT_SECRET_KEY is not the channel funder");
	const plan = channelAdminPlan(method, state);
	if (plan !== "send")
		return {
			channel,
			method,
			status: plan,
			transaction: null,
			balance: state.balance,
			deadline: state.deadline,
			latestLedger: state.latestLedger,
		};
	const transaction = await invoke(
		channel,
		method,
		envelopeSigner,
		client,
		(ref) => rememberChannelCall(ledger, channel, method, ref),
	);
	return {
		channel,
		method,
		status: "confirmed",
		transaction,
		balance: state.balance,
		deadline: state.deadline,
		latestLedger: state.latestLedger,
	};
}

export async function channelState(id: string, client = server()) {
	const contract = new Contract(id);
	const { entries, latestLedger } = await client.getLedgerEntries(
		contract.getFootprint(),
	);
	const data = entries[0]?.val;
	if (
		data?.type !== "contractData" ||
		data.contractData.val.type !== "scvContractInstance"
	)
		throw Error("Missing channel instance");
	const state = Object.fromEntries(
		(data.contractData.val.instance.storage ?? []).map(({ key, val }) => [
			String(scValToNative(key)),
			scValToNative(val),
		]),
	);
	if (
		!state.From ||
		!state.To ||
		!state.Token ||
		state.RefundWaitingPeriod === undefined
	)
		throw Error("Unsupported channel");
	const tx = new TransactionBuilder(await client.getAccount(state.From), {
		fee: "100",
		networkPassphrase: Networks.TESTNET,
	})
		.addOperation(contract.call("balance"))
		.setTimeout(30)
		.build();
	const simulation = await client.simulateTransaction(tx);
	if (!rpc.Api.isSimulationSuccess(simulation) || !simulation.result)
		throw Error("Balance unavailable");
	const balance = BigInt(scValToNative(simulation.result.retval));
	const deadline = state.CloseEffectiveAtLedger ?? null;
	return {
		id,
		from: state.From,
		to: state.To,
		token: state.Token,
		balance: String(balance),
		withdrawn: String(state.WithdrawnAmount ?? 0),
		latestLedger,
		waitingLedgers: state.RefundWaitingPeriod,
		deadline,
		warning: warning(latestLedger, deadline, balance),
	};
}
function keys(ledger: Ledger) {
	if (!ledger.db.prepare("SELECT 1 FROM sqlite_master WHERE name='kv'").get())
		return [];
	return ledger.db
		.prepare(
			"SELECT k,v FROM kv WHERE k LIKE 'close:%' OR k LIKE 'stellar:channel:cumulative:%' OR k LIKE 'channelcall:%'",
		)
		.all();
}
export async function channels(
	{ ledger, sim, channel, client }: Options,
	read: typeof channelState = channelState,
) {
	if (sim) return { simulated: true, channels: [] };
	const ids = new Set(
		ledger.db
			.prepare("SELECT DISTINCT provider FROM lines WHERE kind='voucher'")
			.all()
			.map((r) => String(r.provider)),
	);
	for (const row of keys(ledger)) {
		const parts = String(row.k).split(":");
		ids.add(parts[0] === "channelcall" ? parts[2] : (parts.pop() as string));
	}
	if (channel) ids.add(channel);
	const result = [];
	for (const id of ids) {
		try {
			result.push(await read(id, client));
		} catch {
			result.push({ id, error: "Channel state unavailable" });
		}
	}
	return result;
}
const digest = (id: string) => createHash("sha256").update(id).digest();
export async function evidence(ref: string, client = server()) {
	const tx = await client.getTransaction(hash.parse(ref));
	if (tx.status !== "SUCCESS") throw Error(tx.status);
	const transfers = tx.events.contractEventsXdr.flat().flatMap((e) => {
		if (!e.contractId || e.body.type !== "v0") return [];
		const [action, from, to] = e.body.v0.topics.map((t) => scValToNative(t));
		return action === "transfer"
			? [
					{
						token: StrKey.encodeContract(e.contractId.value),
						from,
						to,
						amount: scValToNative(e.body.v0.data),
					},
				]
			: [];
	});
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
	const { source: feeSource, charged: feeCharged } = feeRoute(tx);
	return {
		transfers,
		contract:
			call?.contractAddress.type === "scAddressTypeContract"
				? StrKey.encodeContract(call.contractAddress.contractId.value)
				: undefined,
		method: call && Buffer.from(call.functionName.bytes).toString(),
		args: call?.args.map((x) => scValToNative(x)),
		// Who paid the fee, from the submitted envelope.
		feeSource,
		feeCharged,
	};
}
export async function reconcile(
	{ ledger, token, sim, buyer: identity, payee, escrow, client }: Options,
	read = evidence,
	state = channelState,
) {
	const mismatches: { id: string; reason: string }[] = [];
	const report = (id: string, reason: string) =>
		mismatches.push({ id, reason });
	const buyer = identity();
	const totals = new Map<string, bigint>();
	const closes = new Map<string, string>();
	for (const row of keys(ledger))
		if (String(row.k).startsWith("close:"))
			closes.set(String(row.k).slice(6), JSON.parse(String(row.v)));
	let checked = 0;
	const check = async (
		id: string,
		ref: string,
		from: string | undefined,
		to: string | undefined,
		amount: bigint,
		method?: string,
		fee?: Fee,
	) => {
		try {
			const tx = await read(ref, client);
			// A line that started as a sponsored quote is only recorded as
			// sponsored when the envelope's fee source says so.
			if (
				fee &&
				((tx.feeSource === buyer) !== (fee.payer === "buyer") ||
					(fee.stroops !== null &&
						tx.feeCharged !== null &&
						tx.feeCharged !== BigInt(fee.stroops)))
			)
				report(id, `Fee payer record differs from the transaction ${ref}`);
			if (
				method &&
				(!escrow ||
					tx.contract !== escrow ||
					tx.method !== method ||
					!tx.args ||
					!Buffer.from(tx.args[0]).equals(digest(id)))
			)
				report(id, `Wrong escrow call ${ref}`);
			if (
				method !== "deliver" &&
				(!to ||
					!tx.transfers.some(
						(t) =>
							t.token === token &&
							t.to === to &&
							(from === undefined ? !method && id === ref : t.from === from) &&
							t.amount === amount,
					))
			)
				report(id, `Transfer mismatch or missing identity ${ref}`);
		} catch (e) {
			report(id, `${ref} ${e instanceof Error ? e.message : "Unavailable"}`);
		}
	};
	for (const row of ledger.db
		.prepare("SELECT * FROM lines ORDER BY rowid")
		.all()) {
		checked++;
		const id = String(row.id),
			provider = String(row.provider),
			refs = ledger.refs(id);
		if (sim) {
			report(id, "Simulated");
			continue;
		}
		if (row.actual === null) {
			const draft = ledger.submission(id);
			if (draft && refs.length === 1 && refs[0] === draft.signed) {
				report(id, "draft not yet located");
				continue;
			}
			report(id, "Pending reservation");
		} else if (row.proof !== JSON.stringify(refs))
			report(id, "Proof index mismatch");
		const amount = BigInt(String(row.actual ?? row.reserved));
		if (row.kind === "voucher") {
			const total = (totals.get(provider) ?? 0n) + amount;
			totals.set(provider, total);
			if (refs.length !== 1 || refs[0] !== `voucher:${provider}:${total}`)
				report(id, "Cumulative voucher mismatch");
			continue;
		}
		if (row.actual === 0 && (row.kind === "api" || row.kind === "inference")) {
			const draft = ledger.submission(id);
			if (!draft) report(id, "Released without chain evidence");
			else if (refs.length !== 1 || refs[0] !== draft.signed)
				report(id, "Released draft mismatch");
			continue;
		}
		const hire = row.kind === "hire";
		const refund = row.actual === 0;
		// A missed delivery goes straight from funding to refund.
		const methods =
			refund && refs.length === 2
				? ["fund", "refund"]
				: ["fund", "deliver", refund ? "refund" : "accept"];
		if (refs.length !== (hire ? methods.length : 1))
			report(id, "Incomplete or extra proofs");
		for (const [index, ref] of refs.entries()) {
			if (!hire)
				await check(
					id,
					ref,
					buyer,
					provider,
					amount,
					undefined,
					row.fee_payer
						? {
								payer: row.fee_payer === "buyer" ? "buyer" : "facilitator",
								stroops: row.fee === null ? null : Number(row.fee),
							}
						: undefined,
				);
			else {
				if (
					index === 0 &&
					!refund &&
					row.actual !== null &&
					row.actual !== row.reserved
				)
					report(id, "Escrow charge differs from principal");
				await check(
					id,
					ref,
					index === 0 ? buyer : escrow,
					index === 0 ? escrow : refund ? buyer : provider,
					BigInt(String(row.reserved)),
					methods[index],
				);
			}
		}
	}
	for (const [id, total] of totals) {
		try {
			const live = await state(id, client);
			if (
				live.token !== token ||
				live.from !== buyer ||
				(payee && live.to !== payee) ||
				BigInt(live.withdrawn) !== total
			)
				report(
					id,
					"Channel parties, asset or withdrawn total differ (possibly unsettled)",
				);
			const close = closes.get(id);
			if (close) await check(id, close, id, live.to, total);
		} catch {
			report(id, "Channel unavailable");
		}
	}
	for (const row of ledger.db.prepare("SELECT * FROM income").all()) {
		checked++;
		const ref = String(row.ref);
		if (sim) report(ref, "Simulated");
		else
			await check(
				ref,
				ref,
				[...closes].find(([, v]) => v === ref)?.[0],
				payee,
				BigInt(String(row.amount)),
			);
	}
	for (const r of ledger.db
		.prepare(
			"SELECT ref FROM events LEFT JOIN lines ON events.line=lines.id WHERE lines.id IS NULL",
		)
		.all())
		report(String(r.ref), "Orphan proof");
	return { checked, mismatches };
}
