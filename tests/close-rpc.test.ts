import { Buffer } from "node:buffer";
import {
	Account,
	Address,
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
import { afterEach, expect, test, vi } from "vitest";
import { channelClose, closingFee, settle } from "../packages/channel/index.ts";
import { Ledger } from "../packages/core/index.ts";
import { XLM } from "../packages/schemas/index.ts";

// The pinned MPP build makes its own RPC client from the network's URL, so the
// client's methods are answered in process on the class itself: the channel's
// getters, the recipient's account, the simulation of a close, its broadcast
// and its confirmation. Every call is recorded.
const channel = StrKey.encodeContract(Buffer.alloc(32, 1));
const funder = Keypair.random();
const recipient = Keypair.random();
// A second channel, deployed only to read the close fee, and the commitment
// key of each, as the chain holds them: it simulates a close only when the
// signature verifies under the key of the channel the close is sent to.
const probe = StrKey.encodeContract(Buffer.alloc(32, 2));
const channelKey = Keypair.random();
const probeKey = Keypair.random();
const keys: Record<string, Keypair> = {
	[channel]: channelKey,
	[probe]: probeKey,
};
// What an RPC that is not honest could change in the commitment it answers.
let lie:
	| "channel"
	| "amount"
	| "network"
	| "domain"
	| "undecodable"
	| undefined;
const calls: {
	method: string;
	name?: string;
	contract?: string;
	amount?: bigint;
	signature?: Uint8Array;
}[] = [];
const sent: string[] = [];
const answers = { resourceFee: "74408" };
// The commitment as the contract builds it from `prepare_commitment`: a map of
// amount, channel, domain and network.
function commitmentFor(contract: string, amount: bigint, change?: string) {
	return change === "undecodable"
		? Buffer.alloc(48, 7)
		: xdr.ScVal.scvMap([
				new xdr.ScMapEntry({
					key: nativeToScVal("amount", { type: "symbol" }),
					val: nativeToScVal(change === "amount" ? amount + 1n : amount, {
						type: "i128",
					}),
				}),
				new xdr.ScMapEntry({
					key: nativeToScVal("channel", { type: "symbol" }),
					val: new Address(
						change === "channel"
							? StrKey.encodeContract(Buffer.alloc(32, 3))
							: contract,
					).toScVal(),
				}),
				new xdr.ScMapEntry({
					key: nativeToScVal("domain", { type: "symbol" }),
					val: nativeToScVal(change === "domain" ? "otherdom" : "chancmmt", {
						type: "symbol",
					}),
				}),
				new xdr.ScMapEntry({
					key: nativeToScVal("network", { type: "symbol" }),
					val: xdr.ScVal.scvBytes(
						change === "network"
							? Buffer.alloc(32)
							: hash(Buffer.from(Networks.TESTNET)),
					),
				}),
			]).toXDR();
}
const resources = new xdr.SorobanResources({
	footprint: new xdr.LedgerFootprint({ readOnly: [], readWrite: [] }),
	instructions: 1000,
	diskReadBytes: 0,
	writeBytes: 0,
});
// A simulation's transaction data carries the resource fee it computed.
const transactionData = (resourceFee: string) =>
	new xdr.SorobanTransactionData({
		ext: xdr.SorobanTransactionDataExt.v0(),
		resources,
		resourceFee: BigInt(resourceFee),
	}).toXDR("base64");
const address = (id: string) => new Address(id).toScVal();
const int = (value: bigint) => nativeToScVal(value, { type: "i128" });
// What each getter of the channel answers.
const getters: Record<string, () => xdr.ScVal> = {
	balance: () => int(100n),
	refund_waiting_period: () => xdr.ScVal.scvU32(20),
	token: () => address(XLM),
	from: () => address(funder.publicKey()),
	to: () => address(recipient.publicKey()),
	withdrawn: () => int(0n),
	deposited: () => int(100n),
};
// The channel's instance entry as the pinned build reads it, holding no key yet.
const instance = {
	type: "contractData",
	contractData: { val: { type: "scvContractInstance", instance: {} } },
};
// The contract call of a transaction, read from its envelope.
const callOf = (tx: Transaction) => {
	const envelope = tx.toEnvelope();
	if (envelope.type !== "envelopeTypeTx") throw Error("Not a transaction");
	const body = envelope.v1.tx.operations[0]?.body as
		| {
				invokeHostFunctionOp?: {
					hostFunction: { invokeContract: xdr.InvokeContractArgs };
				};
		  }
		| undefined;
	if (!body?.invokeHostFunctionOp) throw Error("Not a contract call");
	return body.invokeHostFunctionOp.hostFunction.invokeContract;
};
const prototype = rpc.Server.prototype;
vi.spyOn(prototype, "getAccount").mockImplementation(async (id) => {
	calls.push({ method: "getAccount" });
	return new Account(id, "10");
});
vi.spyOn(prototype, "getLatestLedger").mockImplementation(async () => {
	calls.push({ method: "getLatestLedger" });
	return { sequence: 100 } as never;
});
vi.spyOn(prototype, "getLedgerEntries").mockImplementation(async (...keys) => {
	calls.push({ method: "getLedgerEntries" });
	return {
		entries: [{ key: keys[0], val: instance, lastModifiedLedgerSeq: 5 }],
		latestLedger: 100,
	} as never;
});
vi.spyOn(prototype, "_simulateTransaction").mockImplementation(async (tx) => {
	const call = callOf(tx as Transaction);
	const [amount, signature] = call.args;
	const name = Buffer.from(call.functionName.bytes).toString();
	const contract = Address.fromScAddress(call.contractAddress).toString();
	calls.push({
		method: "simulate",
		name,
		contract,
		amount: amount ? (scValToNative(amount) as bigint) : undefined,
		signature: signature ? (scValToNative(signature) as Uint8Array) : undefined,
	});
	// The chain verifies a close's signature under the key of the channel it
	// closes, and refuses the call otherwise.
	if (name === "close") {
		const key = keys[contract];
		if (
			!key?.verify(
				commitmentFor(contract, scValToNative(amount as xdr.ScVal) as bigint),
				Buffer.from(scValToNative(signature as xdr.ScVal) as Uint8Array),
			)
		)
			return {
				error: "HostError: Error(Contract, #5)",
				latestLedger: "100",
			} as never;
	}
	// The chain authorizes a close by its source account.
	const auth =
		name === "close"
			? [
					new xdr.SorobanAuthorizationEntry({
						// The source account is the transaction's own; the arm carries no address.
						credentials:
							xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
						rootInvocation: new xdr.SorobanAuthorizedInvocation({
							function:
								xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
									call as never,
								),
							subInvocations: [],
						}),
					}).toXDR("base64"),
				]
			: [];
	const resourceFee = name === "close" ? answers.resourceFee : "6367";
	// The contract builds the commitment it is asked for.
	const returned =
		name === "prepare_commitment"
			? xdr.ScVal.scvBytes(
					commitmentFor(
						contract,
						scValToNative(amount as xdr.ScVal) as bigint,
						lie,
					),
				)
			: (getters[name]?.() ?? xdr.ScVal.scvVoid());
	return {
		transactionData: transactionData(resourceFee),
		minResourceFee: resourceFee,
		events: [],
		results: [{ auth, xdr: returned.toXDR("base64") }],
		latestLedger: 100,
	} as never;
});
vi.spyOn(prototype, "sendTransaction").mockImplementation(async (tx) => {
	calls.push({
		method: "send",
		name: Buffer.from(callOf(tx as Transaction).functionName.bytes).toString(),
	});
	sent.push(tx.toXDR());
	return {
		status: "PENDING",
		hash: Buffer.from(tx.hash()).toString("hex"),
		latestLedger: 100,
	} as never;
});
vi.spyOn(prototype, "getTransaction").mockImplementation(async () => {
	calls.push({ method: "getTransaction" });
	return { status: "SUCCESS" } as never;
});

afterEach(() => {
	calls.length = 0;
	sent.length = 0;
	answers.resourceFee = "74408";
	lie = undefined;
});
// A ledger holding the channel's latest signed commitment, for four stroops,
// signed by the channel's own key as the chain requires.
function ledger() {
	const l = new Ledger(
		":memory:",
		{ transaction: 5, daily: 8, providers: ["p"], stop: false },
		XLM,
	);
	l.db.exec("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)");
	l.db.prepare("INSERT INTO kv VALUES(?,?)").run(
		`stellar:channel:cumulative:${channel}`,
		JSON.stringify({
			amount: "4",
			signature: Buffer.from(
				channelKey.sign(commitmentFor(channel, 4n)),
			).toString("hex"),
		}),
	);
	return l;
}
const sentCloses = () => calls.filter((call) => call.method === "send");

test("a close within its ceiling is signed by the recipient, sent once and recorded", async () => {
	const l = ledger();
	const ref = await settle(l, channel, {
		envelopeSigner: recipient.secret(),
	});
	expect(ref).toMatch(/^[0-9a-f]{64}$/);
	// Sent once, by the recipient, at the simulation's fee plus the inclusion fee.
	expect(sentCloses()).toEqual([{ method: "send", name: "close" }]);
	const broadcast = TransactionBuilder.fromXDR(
		sent[0],
		Networks.TESTNET,
	) as Transaction;
	expect(broadcast.source).toBe(recipient.publicKey());
	expect(broadcast.fee).toBe("74508");
	expect(await channelClose(l, channel)).toBe(ref);
	expect(l.stats()).toMatchObject({ income: 4, spend: 0 });
	expect(
		JSON.parse(
			String(
				l.db
					.prepare("SELECT v FROM kv WHERE k=?")
					.get(`stellar:channel:closed:${channel}`)?.v,
			),
		),
	).toMatchObject({ txHash: ref, amount: "4" });
	l.db.close();
});

test.each([
	["the guided Testnet ceiling", 50_000_000, 47_417_539, false],
	["a ceiling below the fee", 50_000, 74_408, true],
	["the pinned default", 10_000_000, 74_408, false],
] as const)(
	"a close is refused before anything is signed only above %s",
	async (_case, ceiling, resourceFee, refused) => {
		const l = ledger();
		answers.resourceFee = String(resourceFee);
		const closing = settle(l, channel, {
			envelopeSigner: recipient.secret(),
			recover: async () => null,
			maxFeeStroops: ceiling,
		});
		if (!refused) {
			await expect(closing).resolves.toMatch(/^[0-9a-f]{64}$/);
			expect(sentCloses()).toEqual([{ method: "send", name: "close" }]);
			expect(l.stats()).toMatchObject({ income: 4 });
		} else {
			await expect(closing).rejects.toThrow(
				/Close fee exceeds the configured maximum/,
			);
			// Nothing was signed or sent, and nothing was recorded.
			expect(sentCloses()).toEqual([]);
			expect(await channelClose(l, channel)).toBeNull();
			expect(l.stats()).toMatchObject({ income: 0 });
			// The simulation was asked; that is where it stopped.
			expect(calls.filter((call) => call.name === "close")).toHaveLength(1);
		}
		l.db.close();
	},
);

test("the fee a close would cost now is read on the probe channel and never paid", async () => {
	// The simulation's resource fee plus the 100-stroop inclusion fee.
	expect(await closingFee(probe, recipient, probeKey, 2)).toBe(74_508);
	const simulated = calls.filter((call) => call.method === "simulate");
	expect(simulated.map((call) => call.name)).toEqual([
		"prepare_commitment",
		"close",
	]);
	// The RPC hears of the probe channel only; the one holding the payment is
	// never named to it.
	expect(simulated.map((call) => call.contract)).toEqual([probe, probe]);
	// The commitment leaves one stroop to refund, and the close carries the
	// probe key's signature over what the contract handed back.
	expect(simulated.map((call) => call.amount)).toEqual([1n, 1n]);
	const signature = Buffer.from(simulated[1]?.signature ?? new Uint8Array());
	expect(signature).toHaveLength(64);
	expect(probeKey.verify(commitmentFor(probe, 1n), signature)).toBe(true);
	// The same signature is worth nothing on the channel that holds the payment:
	// it verifies under that channel's key for none of its commitments.
	for (const amount of [1n, 99n, 100n])
		expect(channelKey.verify(commitmentFor(channel, amount), signature)).toBe(
			false,
		);
	expect(sentCloses()).toEqual([]);
});

test("a close signed by any key but the channel's own is refused, as the chain refuses it", async () => {
	// So the fee cannot be read on the channel that holds the payment without
	// signing a commitment worth that payment. That is what the probe is for.
	await expect(closingFee(channel, recipient, probeKey, 100)).rejects.toThrow(
		/Simulating the channel close failed/,
	);
	expect(calls.filter((call) => call.name === "close")).toHaveLength(1);
	expect(sentCloses()).toEqual([]);
});

// In each of these nothing is signed: the RPC was asked for the commitment and
// nothing else, so no signature left this process.
const askedForTheCommitmentOnly = () => {
	expect(
		calls.filter((call) => call.method === "simulate").map((call) => call.name),
	).toEqual(["prepare_commitment"]);
	expect(sentCloses()).toEqual([]);
};

test.each(["channel", "amount", "network", "domain"] as const)(
	"a commitment whose %s is not what was asked for is not signed",
	async (field) => {
		lie = field;
		await expect(closingFee(probe, recipient, probeKey, 2)).rejects.toThrow(
			/Refusing to sign the simulated commitment/,
		);
		askedForTheCommitmentOnly();
	},
);

test("a commitment that does not decode is not signed", async () => {
	lie = "undecodable";
	await expect(closingFee(probe, recipient, probeKey, 2)).rejects.toThrow(
		/Refusing to sign the simulated commitment: it does not decode/,
	);
	askedForTheCommitmentOnly();
});

test("settle needs only the signer and the ceiling in its options", async () => {
	// A fee above the pinned default but below the ceiling given with the signer:
	// the close, the recovery scan and the RPC URL come from their defaults.
	answers.resourceFee = "47417539";
	const l = ledger();
	const ref = await settle(l, channel, {
		envelopeSigner: recipient.secret(),
		maxFeeStroops: 50_000_000,
	});
	expect(ref).toMatch(/^[0-9a-f]{64}$/);
	expect(sentCloses()).toEqual([{ method: "send", name: "close" }]);
	const broadcast = TransactionBuilder.fromXDR(
		sent[0],
		Networks.TESTNET,
	) as Transaction;
	expect(broadcast.source).toBe(recipient.publicKey());
	expect(await channelClose(l, channel)).toBe(ref);
	expect(l.stats()).toMatchObject({ income: 4, spend: 0 });
	l.db.close();
	// Without the ceiling the same close is refused, so the option is what let it through.
	const plain = ledger();
	await expect(
		settle(plain, channel, { envelopeSigner: recipient.secret() }),
	).rejects.toThrow(/Close fee exceeds the configured maximum/);
	expect(sentCloses()).toEqual([{ method: "send", name: "close" }]);
	expect(await channelClose(plain, channel)).toBeNull();
	expect(plain.stats()).toMatchObject({ income: 0 });
	plain.db.close();
});
