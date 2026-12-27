import {
	Account,
	Address,
	Asset,
	Keypair,
	Networks,
	nativeToScVal,
	Operation,
	StrKey,
	TransactionBuilder,
	xdr,
} from "@stellar/stellar-sdk";
import { expect, test } from "vitest";
import { XLM } from "../packages/schemas/index.ts";
import {
	classify,
	guard,
	horizonTransaction,
	readEnvelope,
	summary,
	transferOf,
	wasmHashOf,
} from "../scripts/verify-window.ts";

const HASH = `${"ab".repeat(32)}`;
// the XLM asset contract, the same constant the evidence table names it by
const TOKEN = XLM;
const alice = Keypair.random().publicKey();
const bob = Keypair.random().publicKey();
const account = new Account(Keypair.random().publicKey(), "7");
const ours = new Set([TOKEN]);

// Unsigned envelopes with one operation, as Horizon serves them. No network.
const envelopeOf = (
	operation: ReturnType<typeof Operation.invokeHostFunction>,
) =>
	new TransactionBuilder(account, {
		fee: "100",
		networkPassphrase: Networks.TESTNET,
	})
		.addOperation(operation)
		.setTimeout(90)
		.build()
		.toXDR();
const hostEnvelope = (func: xdr.HostFunction) =>
	envelopeOf(Operation.invokeHostFunction({ func }));
const invoke = (fn: string, ...args: xdr.ScVal[]) =>
	xdr.HostFunction.hostFunctionTypeInvokeContract(
		new xdr.InvokeContractArgs({
			contractAddress: new Address(TOKEN).toScAddress(),
			functionName: fn,
			args,
		}),
	);
const transferCall = (to: string, amount: bigint) =>
	hostEnvelope(
		invoke(
			"transfer",
			new Address(alice).toScVal(),
			new Address(to).toScVal(),
			nativeToScVal(amount),
		),
	);
const upload = (bytes: Uint8Array) =>
	hostEnvelope(xdr.HostFunction.hostFunctionTypeUploadContractWasm(bytes));
const deploy = (wasmHash: Uint8Array) =>
	hostEnvelope(
		xdr.HostFunction.hostFunctionTypeCreateContract(
			new xdr.CreateContractArgs({
				contractIdPreimage:
					xdr.ContractIdPreimage.contractIdPreimageFromAddress(
						new xdr.ContractIdPreimageFromAddress({
							address: new Address(alice).toScAddress(),
							salt: new Uint8Array(32).fill(7),
						}),
					),
				executable: xdr.ContractExecutable.contractExecutableWasm(wasmHash),
			}),
		),
	);

type Reply = { status: number; body?: unknown };
const horizon = (reply: Reply) => {
	const asked: string[] = [];
	const fetchImpl = (async (url: string | URL) => {
		asked.push(String(url));
		return new Response(JSON.stringify(reply.body ?? {}), {
			status: reply.status,
		});
	}) as typeof fetch;
	return { fetchImpl, asked };
};
const ok = (envelope_xdr: string) => ({
	status: 200,
	body: {
		successful: true,
		ledger: 7,
		created_at: "2026-12-01T00:00:00Z",
		envelope_xdr,
	},
});
const none = new Set<string>();
const inWindow = (transfers: number | null) => async () => transfers;

test("the call of an envelope is read back: contract, entry point and arguments", () => {
	const envelope = readEnvelope(transferCall(bob, 3n));
	expect(envelope.kind).toBe("invoke");
	const call = envelope.kind === "invoke" ? envelope.call : null;
	if (call === null) throw new Error("not a contract call");
	expect(call.contract).toBe(TOKEN);
	expect(call.fn).toBe("transfer");
	expect(transferOf(call)).toEqual([[alice, bob, TOKEN, 3n]]);
});

test("an upload and a deployment are told apart, with the hash the deployment refers to", () => {
	const wasm = new Uint8Array([1, 2, 3, 4]);
	const up = readEnvelope(upload(wasm));
	expect(up.kind).toBe("upload");
	if (up.kind === "upload") expect(wasmHashOf(up.wasm)).toBe(wasmHashOf(wasm));
	// Buffer turns the hex digest into the 32 bytes a deployment refers to.
	const digest = new Uint8Array(Buffer.from(wasmHashOf(wasm), "hex"));
	const de = readEnvelope(deploy(digest));
	expect(de).toEqual({ kind: "create", wasmHash: wasmHashOf(wasm) });
});

test("a payment, which touches no contract, is other", () => {
	const envelope = readEnvelope(
		envelopeOf(
			Operation.payment({
				destination: bob,
				asset: Asset.native(),
				amount: "1",
			}),
		),
	);
	expect(envelope).toMatchObject({ kind: "other" });
});

test("a transaction inside the window is checked against its recorded transfers", async () => {
	expect(
		await classify(HASH, [[alice, bob, TOKEN, 3n]], ours, none, inWindow(1)),
	).toEqual({ kind: "checked", transfers: 1 });
});

test("a hash that was never on chain fails instead of counting as outside the window", async () => {
	const { fetchImpl, asked } = horizon({ status: 404 });
	await expect(
		classify(HASH, [], ours, none, inWindow(null), fetchImpl),
	).rejects.toThrow(/not on chain/);
	expect(asked).toEqual([
		`https://horizon-testnet.stellar.org/transactions/${HASH}`,
	]);
});

test("a recorded success that failed on chain fails", async () => {
	const good = ok(transferCall(bob, 3n)).body as Record<string, unknown>;
	const { fetchImpl } = horizon({
		status: 200,
		body: { ...good, successful: false },
	});
	await expect(
		classify(HASH, [], ours, none, inWindow(null), fetchImpl),
	).rejects.toThrow(/failed on chain/);
});

test("outside the window a plain transfer must match sender, recipient and amount", async () => {
	const recorded = [[alice, bob, TOKEN, 3n]] as [
		string,
		string,
		string,
		bigint,
	][];
	const { fetchImpl } = horizon(ok(transferCall(bob, 3n)));
	expect(
		await classify(HASH, recorded, ours, none, inWindow(null), fetchImpl),
	).toMatchObject({ kind: "transfer", ledger: 7 });
	const wrong = horizon(ok(transferCall(bob, 3n))).fetchImpl;
	await expect(
		classify(
			HASH,
			[[alice, bob, TOKEN, 4n]],
			ours,
			none,
			inWindow(null),
			wrong,
		),
	).rejects.toThrow(/proves .* but .* is recorded/);
});

test("a call to a contract that is not ours is on chain but not tied to Orbit", async () => {
	// Some other contract on Testnet, derived from a valid 32-byte id.
	const other = StrKey.encodeContract(new Uint8Array(32).fill(0xaa));
	const { fetchImpl } = horizon(
		ok(
			hostEnvelope(
				xdr.HostFunction.hostFunctionTypeInvokeContract(
					new xdr.InvokeContractArgs({
						contractAddress: new Address(other).toScAddress(),
						functionName: "transfer",
						args: [
							new Address(alice).toScVal(),
							new Address(bob).toScVal(),
							nativeToScVal(1n),
						],
					}),
				),
			),
		),
	);
	expect(
		await classify(HASH, [], ours, none, inWindow(null), fetchImpl),
	).toMatchObject({ kind: "unmatched", ledger: 7 });
});

test("a deployment is ours only from a WASM whose upload is recorded", async () => {
	// The build log records the upload of some WASM; its identity is the hash
	// of its bytes, and that is what a deployment refers to.
	const wasm = new Uint8Array(2048).fill(0x5a);
	const recorded = new Set([wasmHashOf(wasm)]);
	const { fetchImpl } = horizon(
		ok(deploy(new Uint8Array(Buffer.from(wasmHashOf(wasm), "hex")))),
	);
	expect(
		await classify(HASH, [], ours, recorded, inWindow(null), fetchImpl),
	).toMatchObject({ kind: "existence", what: "contract deployment" });
	// The build log records most deployments but few of the uploads they came
	// from: such a deployment is real, and says it was not tied back.
	expect(
		await classify(HASH, [], ours, none, inWindow(null), fetchImpl),
	).toMatchObject({
		kind: "unmatched",
		what: expect.stringContaining("whose upload is not recorded"),
	});
});

test("a WASM upload is ours only when its hash is recorded", async () => {
	const wasm = new Uint8Array([9, 9, 9]);
	const { fetchImpl } = horizon(ok(upload(wasm)));
	expect(
		await classify(HASH, [], ours, none, inWindow(null), fetchImpl),
	).toMatchObject({
		kind: "unmatched",
		what: "WASM upload not recorded in the build log",
	});
	expect(
		await classify(
			HASH,
			[],
			ours,
			new Set([wasmHashOf(wasm)]),
			inWindow(null),
			fetchImpl,
		),
	).toMatchObject({ kind: "existence", what: "WASM upload" });
});

test("a transaction that touches no contract is on chain but not tied to Orbit", async () => {
	const payment = envelopeOf(
		Operation.payment({ destination: bob, asset: Asset.native(), amount: "1" }),
	);
	const { fetchImpl } = horizon(ok(payment));
	expect(
		await classify(HASH, [], ours, none, inWindow(null), fetchImpl),
	).toMatchObject({ kind: "unmatched", what: "payment" });
});

test("Horizon being unavailable is an error, never an existence check", async () => {
	const { fetchImpl } = horizon({ status: 503 });
	await expect(
		classify(HASH, [], ours, none, inWindow(null), fetchImpl),
	).rejects.toThrow(/Horizon answered 503/);
});

test("Horizon 404 is null and the base URL is the caller's", async () => {
	const { fetchImpl, asked } = horizon({ status: 404 });
	expect(
		await horizonTransaction(HASH, fetchImpl, "https://example.test"),
	).toBeNull();
	expect(asked).toEqual([`https://example.test/transactions/${HASH}`]);
});

test("a run that re-checked no transfer in detail is refused", () => {
	expect(() => guard({ checked: 1 })).not.toThrow();
	expect(() => guard({ checked: 0 })).toThrow(
		/no recorded transaction is inside/,
	);
});

test("the summary separates what was verified from what was only confirmed", () => {
	const base = {
		checked: 2,
		matched: 3,
		expectedInWindow: 3,
		transfer: 13,
		existence: 42,
	};
	const line = summary({ ...base, unmatched: 12, failedChecked: 0 });
	expect(line).toContain(
		"2 transactions inside the Soroban RPC retention window verified against their recorded transfers (3 of 3 transfers matched)",
	);
	expect(line).toContain("13 outside the window are plain transfers");
	expect(line).toContain(
		"42 outside the window confirmed on Horizon to exist and to have succeeded, and tied to Orbit",
	);
	expect(line).toContain(
		"12 outside the window confirmed on Horizon to exist and to have succeeded, but not tied to Orbit",
	);
	expect(line).toContain("not re-checked");
	expect(line).not.toContain("one expected failure");
	expect(
		summary({
			...base,
			transfer: 0,
			existence: 0,
			unmatched: 0,
			failedChecked: 1,
		}),
	).toContain("the expected failure re-checked through the RPC");
});
