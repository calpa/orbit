import { Buffer } from "node:buffer";
import {
	Account,
	Address,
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
const calls: {
	method: string;
	name?: string;
	amount?: bigint;
	signature?: Uint8Array;
}[] = [];
const sent: string[] = [];
const answers = { resourceFee: "74408" };
const commitment = Buffer.alloc(48, 7);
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
	prepare_commitment: () => xdr.ScVal.scvBytes(commitment),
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
	calls.push({
		method: "simulate",
		name,
		amount: amount ? (scValToNative(amount) as bigint) : undefined,
		signature: signature ? (scValToNative(signature) as Uint8Array) : undefined,
	});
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
	return {
		transactionData: transactionData(resourceFee),
		minResourceFee: resourceFee,
		events: [],
		results: [
			{
				auth,
				xdr: (getters[name]?.() ?? xdr.ScVal.scvVoid()).toXDR("base64"),
			},
		],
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
});
// A ledger holding the channel's latest signed commitment, for four stroops.
function ledger() {
	const l = new Ledger(
		":memory:",
		{ transaction: 5, daily: 8, providers: ["p"], stop: false },
		XLM,
	);
	l.db.exec("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)");
	l.db
		.prepare("INSERT INTO kv VALUES(?,?)")
		.run(
			`stellar:channel:cumulative:${channel}`,
			JSON.stringify({ amount: "4", signature: "ab".repeat(64) }),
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

test("the fee a close would cost now is simulated, never paid", async () => {
	const key = Keypair.random();
	// The simulation's resource fee plus the 100-stroop inclusion fee.
	expect(await closingFee(channel, recipient, key, 100)).toBe(74_508);
	const simulated = calls.filter((call) => call.method === "simulate");
	expect(simulated.map((call) => call.name)).toEqual([
		"prepare_commitment",
		"close",
	]);
	// The commitment leaves one stroop to refund, and the close carries the
	// commitment key's signature over what the contract handed back.
	expect(simulated.map((call) => call.amount)).toEqual([99n, 99n]);
	const signature = simulated[1]?.signature;
	expect(signature).toHaveLength(64);
	expect(
		key.verify(commitment, Buffer.from(signature ?? new Uint8Array())),
	).toBe(true);
	expect(sentCloses()).toEqual([]);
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
