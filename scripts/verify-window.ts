// What a recorded transaction proves once the public Soroban RPC has dropped
// it. The RPC keeps a rolling window of about seven days and answers NOT_FOUND
// for anything older; inside that window the transfers are rebuilt from its
// contract events and compared one by one. Horizon keeps the whole history but
// serves no contract events, so outside the window a transaction can prove
// less, and this file says exactly how much. Every transaction outside the
// window must exist on Horizon and have succeeded; a hash that was never on
// chain answers 404 there. Then, by what its envelope does:
//
//   - a call to one of our contracts at one of our entry points is ours. When
//     it is a plain transfer, the sender, the recipient and the amount must
//     match the recorded transfers;
//   - a contract creation or a WASM upload is ours when the WASM it uses is one
//     whose upload is recorded in the build log (the SHA-256 of the uploaded
//     bytes is the hash a creation refers to).
//
// Transfers caused inside a contract call (fund, deliver, close, refund, a
// channel opened with its first deposit) cannot be rebuilt from Horizon and are
// reported as not re-checked.

import { createHash } from "node:crypto";
import { StrKey, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { Transfer } from "./transfers.ts";

export const HORIZON = "https://horizon-testnet.stellar.org";

// The entry points of the channel and escrow contracts, as recorded in the
// build log. A call to anything else is not one of our transactions.
export const ENTRY_POINTS = new Set([
	"transfer",
	"fund",
	"deliver",
	"accept",
	"refund",
	"close",
	"close_start",
]);

export type Fetch = typeof fetch;

export type HorizonTransaction = {
	successful: boolean;
	ledger: number;
	created_at: string;
	envelope_xdr: string;
};

export async function horizonTransaction(
	hash: string,
	fetchImpl: Fetch = fetch,
	base = HORIZON,
): Promise<HorizonTransaction | null> {
	const response = await fetchImpl(`${base}/transactions/${hash}`, {
		headers: { Accept: "application/json" },
	});
	if (response.status === 404) return null;
	if (!response.ok)
		throw Error(`Horizon answered ${response.status} for ${hash}`);
	const body = (await response.json()) as HorizonTransaction;
	return body;
}

export type Call = { contract: string; fn: string; args: unknown[] };

// What the one operation of a transaction does. `invoke` carries the contract
// call, `create` the WASM hash a deployment runs, `upload` the bytes uploaded;
// `other` is anything that does not touch a contract.
export type Envelope =
	| { kind: "invoke"; call: Call }
	| { kind: "create"; wasmHash: string }
	| { kind: "upload"; wasm: Uint8Array }
	| { kind: "other"; type: string };

const hex = (bytes: Uint8Array<ArrayBufferLike>) =>
	Buffer.from(bytes).toString("hex");
const ascii = (bytes: Uint8Array<ArrayBufferLike>) =>
	Buffer.from(bytes).toString();

// The first operation of the transaction, whatever envelope shape wraps it.
// A transaction of the pre-Soroban shape carries no contract operation, hence
// the explicit type of the envelope's discriminant.
function operationOf(envelope: xdr.TransactionEnvelope): xdr.Operation | null {
	if (envelope instanceof xdr.TransactionEnvelopeTx)
		return envelope.value.tx.operations[0];
	if (envelope instanceof xdr.TransactionEnvelopeTxFeeBump)
		return envelope.value.tx.innerTx.value.tx.operations[0];
	return null;
}

export function readEnvelope(envelopeXdr: string): Envelope {
	const envelope = xdr.TransactionEnvelope.fromXDR(envelopeXdr, "base64");
	const operation = operationOf(envelope);
	if (operation === null) return { kind: "other", type: "envelopeTypeTxV0" };
	const body = operation.body;
	if (body.type !== "invokeHostFunction")
		return { kind: "other", type: body.type };
	const host = body.invokeHostFunctionOp.hostFunction;
	if (host.type === "hostFunctionTypeInvokeContract" && host.invokeContract) {
		const invoke = host.invokeContract;
		if (invoke.contractAddress.type !== "scAddressTypeContract")
			return { kind: "other", type: host.type };
		return {
			kind: "invoke",
			call: {
				contract: StrKey.encodeContract(
					invoke.contractAddress.contractId.value,
				),
				fn: ascii(invoke.functionName.bytes),
				args: invoke.args.map((arg: xdr.ScVal) => scValToNative(arg)),
			},
		};
	}
	// A deployment from a Stellar asset instead of a WASM is not one of ours.
	const create =
		host.type === "hostFunctionTypeCreateContractV2"
			? host.createContractV2
			: host.type === "hostFunctionTypeCreateContract"
				? host.createContract
				: null;
	if (create) {
		const executable = create.executable;
		if (executable.type !== "contractExecutableWasm")
			return { kind: "other", type: host.type };
		return { kind: "create", wasmHash: hex(executable.wasmHash.value) };
	}
	if (host.type === "hostFunctionTypeUploadContractWasm")
		return { kind: "upload", wasm: host.wasm };
	return { kind: "other", type: host.type };
}

// scValToNative gives a 128-bit integer as { hi, lo } over 64-bit halves.
const integer = (value: unknown) => {
	if (typeof value === "bigint") return value;
	if (typeof value === "number" || typeof value === "string")
		return BigInt(value);
	if (value && typeof value === "object" && "hi" in value && "lo" in value) {
		const parts = value as { hi: bigint | number; lo: bigint | number };
		return BigInt(parts.hi) * 2n ** 128n + BigInt(parts.lo);
	}
	throw Error(`not an integer amount: ${JSON.stringify(value)}`);
};

// The transfers a plain transfer call proves: one, from the call's arguments,
// in the asset of the contract called.
export function transferOf(call: Call): Transfer[] {
	if (call.fn !== "transfer" || call.args.length !== 3) return [];
	const transfer: Transfer = [
		String(call.args[0]),
		String(call.args[1]),
		call.contract,
		integer(call.args[2]),
	];
	return [transfer];
}

export const wasmHashOf = (wasm: Uint8Array) =>
	createHash("sha256").update(wasm).digest("hex");

export type Outcome =
	| { kind: "checked"; transfers: number }
	// A plain transfer outside the window: the one transfer it proves matched.
	| { kind: "transfer"; ledger: number }
	// Outside the window, tied to Orbit: a call to one of our contracts, or a
	// WASM upload or deployment the build log records.
	| { kind: "existence"; what: string; ledger: number }
	// Outside the window, on chain and successful, but nothing ties it to
	// Orbit: its transfers are not re-checked and it is counted apart.
	| { kind: "unmatched"; what: string; ledger: number };

export type Counts = {
	checked: number;
	matched: number;
	expectedInWindow: number;
	transfer: number;
	existence: number;
	unmatched: number;
	failedChecked: number;
};

// `recordedWasm` is the set of WASM hashes the build log records, by upload or
// by a deployment that refers to them.
export async function classify(
	ref: string,
	expectedTransfers: Transfer[],
	ours: ReadonlySet<string>,
	recordedWasm: ReadonlySet<string>,
	// Rebuilds the transfers through the RPC, or returns null when the RPC
	// answers NOT_FOUND.
	readInWindow: (ref: string) => Promise<number | null>,
	fetchImpl: Fetch = fetch,
	base = HORIZON,
): Promise<Outcome> {
	const transfers = await readInWindow(ref);
	if (transfers !== null) return { kind: "checked", transfers };
	// Horizon answers 404 for a hash that was never on chain, and reports a
	// failed transaction as such. These two checks are what tells a recorded
	// transaction from an invented one.
	const onChain = await horizonTransaction(ref, fetchImpl, base);
	if (onChain === null)
		throw Error(
			`${ref} is not on chain: the Soroban RPC does not have it and Horizon answers 404`,
		);
	if (!onChain.successful)
		throw Error(
			`${ref} is recorded as a success but failed on chain (Horizon ledger ${onChain.ledger})`,
		);
	const envelope = readEnvelope(onChain.envelope_xdr);
	const outside = (what: string): Outcome => ({
		kind: "unmatched",
		what,
		ledger: onChain.ledger,
	});
	if (envelope.kind === "upload") {
		const hash = wasmHashOf(envelope.wasm);
		return recordedWasm.has(hash)
			? { kind: "existence", what: "WASM upload", ledger: onChain.ledger }
			: outside("WASM upload not recorded in the build log");
	}
	if (envelope.kind === "create") {
		// Horizon serves no result for the transaction, so the contract a
		// deployment created cannot be read back from it.
		return recordedWasm.has(envelope.wasmHash)
			? {
					kind: "existence",
					what: "contract deployment",
					ledger: onChain.ledger,
				}
			: outside(
					`contract deployment from WASM ${envelope.wasmHash.slice(0, 12)}, whose upload is not recorded`,
				);
	}
	if (envelope.kind === "other") return outside(envelope.type);
	const { call } = envelope;
	if (!ours.has(call.contract) || !ENTRY_POINTS.has(call.fn))
		return outside(`${call.fn} on ${call.contract}`);
	if (call.fn === "transfer") {
		const rebuilt = transferOf(call).map((row) => row.map(String));
		const recorded = expectedTransfers.map((row) => row.map(String));
		if (JSON.stringify(rebuilt) !== JSON.stringify(recorded))
			throw Error(
				`${ref} proves ${JSON.stringify(rebuilt)} but ${JSON.stringify(recorded)} is recorded`,
			);
		return { kind: "transfer", ledger: onChain.ledger };
	}
	return {
		kind: "existence",
		what: `${call.fn} on ${call.contract}`,
		ledger: onChain.ledger,
	};
}

// A run that re-checked no transfer in detail proves nothing about them.
export function guard(counts: { checked: number }) {
	if (counts.checked === 0)
		throw Error(
			"no recorded transaction is inside the Soroban RPC retention window, so no transfer was re-checked in detail; record a fresh Testnet run before publishing",
		);
}

export function summary(counts: Counts) {
	const failure =
		counts.failedChecked > 0
			? "the expected failure re-checked through the RPC"
			: "the expected failure confirmed failed on Horizon, not re-checked";
	return [
		`${counts.checked} transactions inside the Soroban RPC retention window verified against their recorded transfers (${counts.matched} of ${counts.expectedInWindow} transfers matched)`,
		`${counts.transfer} outside the window are plain transfers whose sender, recipient and amount matched on Horizon`,
		`${counts.existence} outside the window confirmed on Horizon to exist and to have succeeded, and tied to Orbit by their envelope (a call to an Orbit contract, a recorded WASM upload or deployment); transfers caused inside a contract call were not re-checked`,
		`${counts.unmatched} outside the window confirmed on Horizon to exist and to have succeeded, but not tied to Orbit by their envelope; their transfers were not re-checked`,
		failure,
	].join("; ");
}
