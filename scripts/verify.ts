import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { server } from "../packages/rails/escrow.ts";
import { evidence } from "../packages/sdk/audit.ts";
import { contracts, expected } from "./transfers.ts";
import {
	classify,
	guard,
	horizonTransaction,
	readEnvelope,
	summary,
	wasmHashOf,
} from "./verify-window.ts";

// Every 64-character hash in the build log must be a real Testnet transaction.
// Inside the Soroban RPC retention window its recorded transfers are rebuilt
// and compared one by one. Outside it, Horizon must confirm that it exists and
// succeeded: a hash that was never on chain fails this script, and so does a
// recorded success that failed. What its envelope then proves is reported
// transaction by transaction, and tied and untied ones are counted apart.

const log = readFileSync(
	new URL("../docs/progress.md", import.meta.url),
	"utf8",
);
const refs = new Set(log.match(/\b[0-9a-f]{64}\b/g));
assert(refs.size > 0);
const failed =
	"c7eb5a4b210b0bc3bb1113057f7a0dee6441be1d8f7475c6bcdbc5b755f448a1";
assert(refs.delete(failed));
assert.deepEqual(
	refs,
	new Set(Object.keys(expected)),
	"Evidence table and progress log disagree",
);
const client = server(process.env.ORBIT_RPC_URL);
const read = async (ref: string) => {
	const found = await evidence(ref, client).catch((error) => {
		if (error instanceof Error && error.message === "NOT_FOUND") return null;
		throw error;
	});
	if (found === null) return null;
	// Exact lists also detect missing refunds, duplicates and unexpected transfers.
	assert.deepEqual(
		found.transfers.map(({ from, to, token, amount }) => [
			from,
			to,
			token,
			amount,
		]),
		expected[ref],
		`Transfer mismatch for ${ref}`,
	);
	return found.transfers.length;
};
const failedStatus = (await client.getTransaction(failed)).status;
const failedOnChain = await horizonTransaction(failed);
if (failedStatus === "FAILED") {
	console.log("Verified expected failure", failed);
} else {
	assert.equal(failedStatus, "NOT_FOUND", `Expected failure ${failed}`);
	assert(failedOnChain, `Expected failure ${failed} is not on chain`);
	assert.equal(
		failedOnChain.successful,
		false,
		`Recorded as an expected failure but succeeded: ${failed}`,
	);
	console.log(
		"Expected failure is outside the Soroban RPC retention window; failure confirmed on Horizon",
		failed,
	);
}
// The WASM hashes the build log records, by an upload or by a deployment that
// refers to them. Each is itself a recorded transaction and has to exist and
// have succeeded before its hash counts.
const ordered = [...refs].sort();
const recordedWasm = new Set<string>();
for (const ref of ordered) {
	if (await read(ref)) continue;
	const onChain = await horizonTransaction(ref);
	if (!onChain?.successful) continue;
	const envelope = readEnvelope(onChain.envelope_xdr);
	if (envelope.kind === "upload") recordedWasm.add(wasmHashOf(envelope.wasm));
	if (envelope.kind === "create") recordedWasm.add(envelope.wasmHash);
}
const counts = {
	checked: 0,
	matched: 0,
	expectedInWindow: 0,
	transfer: 0,
	existence: 0,
	unmatched: 0,
	failedChecked: failedStatus === "FAILED" ? 1 : 0,
};
for (const ref of ordered) {
	const outcome = await classify(
		ref,
		expected[ref],
		contracts,
		recordedWasm,
		read,
	);
	if (outcome.kind === "checked") {
		counts.checked += 1;
		counts.matched += outcome.transfers;
		counts.expectedInWindow += expected[ref].length;
		console.log("SUCCESS", ref);
	} else if (outcome.kind === "transfer") {
		counts.transfer += 1;
		console.log(
			"OUTSIDE_RETENTION",
			ref,
			`transfer matched on Horizon, ledger ${outcome.ledger}`,
		);
	} else if (outcome.kind === "existence") {
		counts.existence += 1;
		console.log(
			"OUTSIDE_RETENTION",
			ref,
			`${outcome.what}, ledger ${outcome.ledger}`,
		);
	} else {
		counts.unmatched += 1;
		console.log(
			"OUTSIDE_RETENTION",
			ref,
			`${outcome.what}, ledger ${outcome.ledger}; on chain and successful, not tied to Orbit by its envelope`,
		);
	}
}
guard(counts);
console.log(summary(counts));
