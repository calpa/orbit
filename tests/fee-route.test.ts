import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import * as timers from "node:timers/promises";
import {
	Account,
	Address,
	Contract,
	type FeeBumpTransaction,
	Keypair,
	Networks,
	nativeToScVal,
	StrKey,
	type Transaction,
	TransactionBuilder,
	xdr,
} from "@stellar/stellar-sdk";
import { afterEach, expect, test, vi } from "vitest";
import { Ledger } from "../packages/core/index.ts";
import { server } from "../packages/rails/escrow.ts";
import * as fees from "../packages/rails/fees.ts";
import * as rails from "../packages/rails/index.ts";
import { feeRoute } from "../packages/rails/recovery.ts";
import { quote, XLM } from "../packages/schemas/index.ts";

// The settler waits between the lookups of an unconfirmed transaction. The
// wait is a recorder here, so the poll runs out at once and can be counted.
vi.mock("node:timers/promises", async (original) => ({
	...(await original<typeof timers>()),
	setTimeout: vi.fn(async () => undefined),
}));

const { FEE_EXCEEDS_MAXIMUM, feeCeiling, settleBuyerFee } = fees;

afterEach(() => {
	vi.restoreAllMocks();
});
const buyer = Keypair.random(),
	provider = Keypair.random().publicKey(),
	sponsor = Keypair.random();
const requirements = quote.parse({
	scheme: "exact",
	network: "stellar:testnet",
	payTo: provider,
	amount: "1",
	asset: XLM,
	maxTimeoutSeconds: 60,
	extra: { areFeesSponsored: false },
});
const payer = buyer.publicKey();

// A buyer-fee envelope: the buyer is the source, signs the envelope and the
// authorization, and pays one stroop to the provider.
function payment(
	variant: {
		sign?: boolean;
		to?: string;
		amount?: bigint;
		authorization?: xdr.ScVal;
	} = {},
) {
	const op = new Contract(XLM).call(
		"transfer",
		nativeToScVal(payer, { type: "address" }),
		nativeToScVal(variant.to ?? provider, { type: "address" }),
		nativeToScVal(variant.amount ?? 1n, { type: "i128" }),
	);
	if (op.body.type !== "invokeHostFunction") throw Error();
	const host = op.body.invokeHostFunctionOp;
	if (host.hostFunction.type !== "hostFunctionTypeInvokeContract")
		throw Error();
	host.auth.push(
		new xdr.SorobanAuthorizationEntry({
			credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
				new xdr.SorobanAddressCredentials({
					address: new Address(payer).toScAddress(),
					nonce: 0n,
					signatureExpirationLedger: 20,
					signature: variant.authorization ?? nativeToScVal("fake"),
				}),
			),
			rootInvocation: new xdr.SorobanAuthorizedInvocation({
				function:
					xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
						host.hostFunction.invokeContract,
					),
				subInvocations: [],
			}),
		}),
	);
	const tx = new TransactionBuilder(new Account(payer, "7"), {
		fee: "100",
		networkPassphrase: Networks.TESTNET,
	})
		.addOperation(op)
		.setTimeout(60)
		.build();
	if (variant.sign !== false) tx.sign(buyer);
	return tx;
}
const payload = (tx: Transaction | FeeBumpTransaction) => ({
	x402Version: 2,
	payload: { transaction: tx.toXDR() },
	accepted: requirements,
});
const ref = (tx: Transaction | FeeBumpTransaction) =>
	Buffer.from(tx.hash()).toString("hex");
// One transfer event of `amount` from `from` to `to`, as the token contract
// publishes it.
const event = (from: string, to: string, amount: bigint, contract = XLM) => ({
	event: {
		type: "contract",
		contractId: { value: StrKey.decodeContract(contract) },
		body: {
			type: "v0",
			v0: {
				topics: [
					nativeToScVal("transfer"),
					new Address(from).toScVal(),
					new Address(to).toScVal(),
				],
				data: nativeToScVal(amount, { type: "i128" }),
			},
		},
	},
	inSuccessfulContractCall: true,
});
const transferEvent = event(payer, provider, 1n);
// An RPC double for the settler: the simulation accepts, the chain confirms.
function chain(status: "SUCCESS" | "FAILED" = "SUCCESS") {
	const client = server();
	const tx = payment();
	vi.spyOn(client, "simulateTransaction").mockResolvedValue({
		transactionData: {},
		minResourceFee: "106660",
		events: [transferEvent],
	} as never);
	const send = vi
		.spyOn(client, "sendTransaction")
		.mockResolvedValue({ status: "PENDING", hash: "pending" } as never);
	vi.spyOn(client, "getTransaction").mockImplementation(
		async (hash) =>
			(hash === ref(tx)
				? {
						status,
						envelopeXdr: tx.toEnvelope(),
						resultXdr: { feeCharged: 106760n },
						events: { contractEventsXdr: [[transferEvent.event]] },
					}
				: { status: "NOT_FOUND" }) as never,
	);
	return { client, send, tx };
}

test("only the fee-ceiling refusal is recognised, and only before broadcast", () => {
	const refused = {
		isValid: false,
		invalidReason: FEE_EXCEEDS_MAXIMUM,
		invalidMessage:
			"simulation-derived fee 106760 stroops exceeds ceiling 50000 stroops",
	};
	// The answer is returned stripped of everything but its reasons.
	expect(feeCeiling(refused)).toEqual({
		invalidReason: FEE_EXCEEDS_MAXIMUM,
		invalidMessage: refused.invalidMessage,
	});
	// A settlement that stopped before broadcasting publishes no transaction.
	expect(
		feeCeiling({
			success: false,
			transaction: "",
			errorReason: FEE_EXCEEDS_MAXIMUM,
			errorMessage: refused.invalidMessage,
		}),
	).toMatchObject({ errorReason: FEE_EXCEEDS_MAXIMUM });
	// Every other refusal, and a settlement that did broadcast, is not it.
	for (const other of [
		{ ...refused, invalidReason: "invalid_exact_stellar_payload_wrong_amount" },
		{ ...refused, invalidReason: `${FEE_EXCEEDS_MAXIMUM}_x` },
		{ ...refused, invalidReason: undefined },
		{
			success: false,
			transaction: "a".repeat(64),
			errorReason: FEE_EXCEEDS_MAXIMUM,
		},
		{ isValid: true },
		null,
		"invalid_exact_stellar_payload_fee_exceeds_maximum",
	])
		expect(feeCeiling(other)).toBeNull();
});

test("the fee route is read from the envelope, and a fee bump charges its source", () => {
	const tx = payment();
	expect(
		feeRoute({ envelopeXdr: tx.toEnvelope(), resultXdr: undefined }),
	).toEqual({ source: payer, charged: null });
	expect(
		feeRoute({
			envelopeXdr: tx.toEnvelope(),
			resultXdr: { feeCharged: 106760n },
		} as never),
	).toEqual({ source: payer, charged: 106760n });
	const bump = TransactionBuilder.buildFeeBumpTransaction(
		sponsor.publicKey(),
		"200",
		tx,
		Networks.TESTNET,
	);
	expect(
		feeRoute({ envelopeXdr: bump.toEnvelope(), resultXdr: undefined }),
	).toEqual({ source: sponsor.publicKey(), charged: null });
});

test("the settler verifies a buyer-fee envelope and broadcasts it as signed", async () => {
	const { client, send, tx } = chain();
	expect(
		await settleBuyerFee("verify", payload(tx), requirements, client),
	).toEqual({ isValid: true, payer });
	expect(send).not.toHaveBeenCalled();
	expect(
		await settleBuyerFee("settle", payload(tx), requirements, client),
	).toEqual({
		success: true,
		transaction: ref(tx),
		network: requirements.network,
		payer,
	});
	expect(send).toHaveBeenCalledTimes(1);
	// A rebroadcast is a duplicate of the same envelope and settles the same hash.
	send.mockResolvedValue({ status: "DUPLICATE", hash: ref(tx) } as never);
	expect(
		await settleBuyerFee("settle", payload(tx), requirements, client),
	).toMatchObject({ success: true, transaction: ref(tx) });
});

test.each([
	[
		"that is not signed by the buyer",
		{ sign: false },
		"invalid_exact_stellar_payload_missing_payer_signature",
	],
	[
		"whose authorization is not signed",
		{ authorization: xdr.ScVal.scvVoid() },
		"invalid_exact_stellar_payload_missing_payer_signature",
	],
	[
		"that pays someone else",
		{ to: sponsor.publicKey() },
		"invalid_exact_stellar_payload_wrong_amount",
	],
])(
	"the settler refuses an envelope %s without simulating or broadcasting",
	async (_case, variant, reason) => {
		const { client, send } = chain();
		const tx = payment(variant);
		expect(
			await settleBuyerFee("settle", payload(tx), requirements, client),
		).toMatchObject({ isValid: false, invalidReason: reason, payer });
		expect(client.simulateTransaction).not.toHaveBeenCalled();
		expect(send).not.toHaveBeenCalled();
	},
);

test("the settler reports a failed, refused or unsimulated broadcast", async () => {
	const failed = chain("FAILED");
	expect(
		await settleBuyerFee(
			"settle",
			payload(failed.tx),
			requirements,
			failed.client,
		),
	).toMatchObject({
		success: false,
		transaction: ref(failed.tx),
		errorReason: "settle_exact_stellar_transaction_failed",
	});
	const refused = chain();
	refused.send.mockResolvedValue({ status: "ERROR", hash: "" } as never);
	expect(
		await settleBuyerFee(
			"settle",
			payload(refused.tx),
			requirements,
			refused.client,
		),
	).toMatchObject({
		success: false,
		transaction: "",
		errorReason: "settle_exact_stellar_transaction_submission_failed",
	});
	const unsimulated = chain();
	vi.mocked(unsimulated.client.simulateTransaction).mockResolvedValue({
		error: "HostError",
	} as never);
	expect(
		await settleBuyerFee(
			"verify",
			payload(unsimulated.tx),
			requirements,
			unsimulated.client,
		),
	).toMatchObject({
		isValid: false,
		invalidReason: "invalid_exact_stellar_payload_simulation_failed",
	});
	expect(unsimulated.send).not.toHaveBeenCalled();
});

test("a settle that is never confirmed answers with its transaction hash", async () => {
	const { client, send, tx } = chain();
	// The transaction is broadcast, and the chain then never reports it.
	const lookups = vi
		.mocked(client.getTransaction)
		.mockResolvedValue({ status: "NOT_FOUND" } as never);
	const wait = vi.mocked(timers.setTimeout);
	wait.mockClear();
	expect(
		await settleBuyerFee("settle", payload(tx), requirements, client),
	).toEqual({
		success: false,
		network: requirements.network,
		transaction: ref(tx),
		errorReason: "settle_exact_stellar_transaction_unconfirmed",
		payer,
	});
	// Sent once, then looked up once per ledger until the poll gives up.
	expect(send).toHaveBeenCalledTimes(1);
	expect(lookups).toHaveBeenCalledTimes(41);
	expect(lookups.mock.calls.every(([hash]) => hash === ref(tx))).toBe(true);
	expect(wait).toHaveBeenCalledTimes(40);
	expect(wait).toHaveBeenCalledWith(1500);
});

test("a successful simulation without the payer's transfer is refused before anything is broadcast", async () => {
	const another = StrKey.encodeContract(Buffer.alloc(32, 1));
	// Near misses: another payer, another payee, another amount, another
	// contract, events that carry no transfer, and no event at all.
	const misses = [
		[],
		[event(sponsor.publicKey(), provider, 1n)],
		[event(payer, sponsor.publicKey(), 1n)],
		[event(payer, provider, 2n)],
		[event(payer, provider, 1n, another)],
		[{ event: { type: "system" }, inSuccessfulContractCall: true }],
		[
			{
				event: {
					type: "diagnostic",
					contractId: null,
					body: { type: "v0", v0: { topics: [nativeToScVal("fn_call")] } },
				},
				inSuccessfulContractCall: true,
			},
		],
	];
	for (const events of misses) {
		const { client, send, tx } = chain();
		vi.mocked(client.simulateTransaction).mockResolvedValue({
			transactionData: {},
			minResourceFee: "106660",
			events,
		} as never);
		for (const op of ["verify", "settle"]) {
			expect(
				await settleBuyerFee(op, payload(tx), requirements, client),
			).toEqual({
				isValid: false,
				invalidReason: "invalid_exact_stellar_payload_no_transfer_events",
				payer,
			});
		}
		// The simulation is the only call: nothing is sent or looked up.
		expect(client.simulateTransaction).toHaveBeenCalledTimes(2);
		expect(send).not.toHaveBeenCalled();
		expect(client.getTransaction).not.toHaveBeenCalled();
	}
});

test.each([
	["one stroop less", 0n],
	["one stroop more", 2n],
])(
	"the settler refuses an envelope paying %s without simulating or broadcasting",
	async (_case, amount) => {
		const { client, send } = chain();
		const tx = payment({ amount });
		expect(
			await settleBuyerFee("settle", payload(tx), requirements, client),
		).toEqual({
			isValid: false,
			invalidReason: "invalid_exact_stellar_payload_wrong_amount",
			payer,
		});
		expect(client.simulateTransaction).not.toHaveBeenCalled();
		expect(send).not.toHaveBeenCalled();
	},
);

test("the paywall offers both routes and settles a buyer-fee payment itself", async () => {
	const { client, tx } = chain();
	// The paywall's own settler, answering from this chain instead of Testnet.
	vi.spyOn(fees, "settleBuyerFee").mockImplementation((op, paid, offer) =>
		settleBuyerFee(op, paid, offer, client),
	);
	const sponsored = quote.parse({
		...requirements,
		extra: { areFeesSponsored: true },
	});
	const run = vi.fn(async () => Response.json({ ok: true }));
	const credit = vi.fn(() => true);
	// With no relay given, a buyer-fee payment never reaches a facilitator.
	const facilitator = vi
		.spyOn(rails, "facilitate")
		.mockRejectedValue(Error("The facilitator must not be called"));
	const denied = await rails.paywall(
		new Request("http://localhost/api"),
		sponsored,
		credit,
		run,
	);
	expect(denied.status).toBe(402);
	const challenge: { accepts: unknown[] } = rails.decode(
		denied.headers.get("payment-required"),
	);
	expect(challenge.accepts).toEqual([sponsored, requirements]);
	const paid = new Request("http://localhost/api", {
		headers: { "payment-signature": rails.encode(payload(tx)) },
	});
	expect(
		await (await rails.paywall(paid, sponsored, credit, run)).json(),
	).toEqual({ ok: true });
	expect(credit).toHaveBeenCalledWith(ref(tx), 1);
	expect(facilitator).not.toHaveBeenCalled();
	// A relay given once serves both routes.
	const answers: rails.Relay = async (op) =>
		op === "verify"
			? { isValid: true }
			: {
					success: true,
					network: sponsored.network,
					transaction: "a".repeat(64),
				};
	const relay = vi.fn(answers);
	await rails.paywall(paid, sponsored, () => true, run, relay);
	expect(
		relay.mock.calls.map(([, , terms]) => terms.extra.areFeesSponsored),
	).toEqual([false, false]);
	// A refused payment returns the settler's own answer.
	const refused = await rails.paywall(
		new Request("http://localhost/api", {
			headers: {
				"payment-signature": rails.encode(payload(payment({ sign: false }))),
			},
		}),
		sponsored,
		() => true,
		run,
	);
	expect(refused.status).toBe(402);
	expect(rails.decode(refused.headers.get("payment-rejection"))).toMatchObject({
		isValid: false,
		payer,
	});
});

test("the ledger keeps one draft through the retry and the authorization's start", () => {
	const l = new Ledger(
		":memory:",
		{ transaction: 5, daily: 8, providers: ["p"], stop: false },
		XLM,
	);
	const id = l.reserve(l.job("a", 5), "api", "p", 1);
	l.saveDraft(id, payer, {
		signed: "draft",
		encoded: "e",
		first: 10,
		started: 1000,
		hint: null,
	});
	expect(l.line(id)).toMatchObject({ fee_payer: "facilitator", fee: null });
	l.swapDraft(id, {
		signed: "buyer",
		encoded: "f",
		first: 99,
		started: 9999,
		hint: null,
	});
	expect(l.submission(id)).toMatchObject({
		signed: "buyer",
		encoded: "f",
		first: 10,
		started: 1000,
		hint: null,
	});
	expect(l.refs(id)).toEqual(["buyer"]);
	expect(l.line(id)).toMatchObject({ fee_payer: "buyer", fee: null });
	// A reservation that changed underneath cannot be swapped again.
	l.record(id, "other");
	expect(() =>
		l.swapDraft(id, {
			signed: "x",
			encoded: "x",
			first: 1,
			started: 1,
			hint: null,
		}),
	).toThrow("Reservation changed");
});

test("settlement records the fee route and stroops once, and rejects a different replay", () => {
	const l = new Ledger(
		":memory:",
		{ transaction: 5, daily: 8, providers: ["p"], stop: false },
		XLM,
	);
	const id = l.reserve(l.job("a", 5), "api", "p", 1);
	const fee = { payer: "buyer" as const, stroops: 106760 };
	l.finish(id, 1, ["tx"], 0, null, fee);
	l.finish(id, 1, ["tx"], 0, null, fee);
	expect(l.line(id)).toMatchObject({ fee_payer: "buyer", fee: 106760 });
	expect(l.stats()).toMatchObject({ fees: 106760, spend: 1 });
	expect(() =>
		l.finish(id, 1, ["tx"], 0, null, { payer: "facilitator", stroops: 106760 }),
	).toThrow("Conflicting replay");
	const other = l.reserve(l.job("b", 5), "api", "p", 1);
	expect(() =>
		l.finish(other, 1, ["tx"], 0, null, { payer: "buyer", stroops: -1 }),
	).toThrow("Invalid settlement");
});

test("upgrading a version 3 ledger records earlier x402 lines as facilitator-paid", () => {
	const directory = mkdtempSync(join(tmpdir(), "orbit-"));
	const policy = { transaction: 5, daily: 8, providers: ["p"], stop: false };
	try {
		const path = join(directory, "ledger.sqlite");
		const old = new DatabaseSync(path);
		old.exec(`
 CREATE TABLE currency(asset TEXT PRIMARY KEY);
 CREATE TABLE jobs(id TEXT PRIMARY KEY,task TEXT,cap INTEGER);
 CREATE TABLE lines(id TEXT PRIMARY KEY,job TEXT,kind TEXT,provider TEXT,reserved INTEGER,actual INTEGER,day TEXT,tokens INTEGER DEFAULT 0,proof TEXT,output TEXT,payer TEXT,reason TEXT);
 CREATE TABLE events(ref TEXT PRIMARY KEY,line TEXT);
 CREATE TABLE income(ref TEXT PRIMARY KEY,amount INTEGER);
 CREATE TABLE submissions(line TEXT PRIMARY KEY,signed TEXT UNIQUE,encoded TEXT,first INTEGER,started INTEGER,hint TEXT);
 INSERT INTO currency VALUES('testnet:${XLM}');
 INSERT INTO lines(id,kind,reserved,actual) VALUES('paid','api',1,1),('hire','hire',1,1),('open','inference',1,NULL);
 PRAGMA user_version=3;
`);
		old.close();
		const l = new Ledger(path, policy, `testnet:${XLM}`);
		expect(l.line("paid")).toMatchObject({
			fee_payer: "facilitator",
			fee: null,
		});
		expect(l.line("open")).toMatchObject({ fee_payer: "facilitator" });
		// An escrow line never had a sponsored fee.
		expect(l.line("hire")).toMatchObject({ fee_payer: null });
		expect(l.db.prepare("PRAGMA user_version").get()?.user_version).toBe(5);
		l.db.close();
		// Opening it again changes nothing.
		const again = new Ledger(path, policy, `testnet:${XLM}`);
		expect(again.line("paid")).toMatchObject({ fee_payer: "facilitator" });
		again.db.close();
	} finally {
		rmSync(directory, { recursive: true });
	}
});
