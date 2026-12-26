import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { server } from "../packages/rails/escrow.ts";
import { evidence } from "../packages/sdk/audit.ts";
import { expected } from "./transfers.ts";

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
const failedStatus = (await client.getTransaction(failed)).status;
if (failedStatus === "NOT_FOUND") {
	// The public Soroban RPC keeps a rolling retention window (~7 days). An older
	// hash is still on Horizon and stellar.expert, but the RPC cannot re-check it.
	console.log(
		"Expected failure is outside the Soroban RPC retention window (not re-checked)",
		failed,
	);
} else {
	assert.equal(failedStatus, "FAILED");
	console.log("Verified expected failure", failed);
}
let verified = 0;
let matched = 0;
let expectedInWindow = 0;
const outside: string[] = [];
const total = Object.values(expected).flat().length;
for (const ref of [...refs].sort()) {
	const evidenceResult = await evidence(ref, client).catch((error) => {
		if (error instanceof Error && error.message === "NOT_FOUND") return null;
		throw error;
	});
	if (evidenceResult === null) {
		outside.push(ref);
		continue;
	}
	const { transfers } = evidenceResult;
	// Exact lists also detect missing refunds, duplicates and unexpected transfers.
	assert.deepEqual(
		transfers.map(({ from, to, token, amount }) => [from, to, token, amount]),
		expected[ref],
		`Transfer mismatch for ${ref}`,
	);
	verified += 1;
	matched += transfers.length;
	expectedInWindow += expected[ref].length;
	console.log("SUCCESS", ref);
}
for (const ref of outside) console.log("OUTSIDE_RETENTION", ref);
if (outside.length > 0) {
	console.log(
		`${outside.length} recorded transactions are outside the Soroban RPC retention window and were not re-checked; they remain visible on Horizon and stellar.expert.`,
	);
}
console.log(
	`${verified} successful transactions verified, ${outside.length} outside the Soroban RPC retention window, one expected failure; ${matched} of ${expectedInWindow} expected transfers matched in the verified window (${total} expected transfers in total)`,
);
