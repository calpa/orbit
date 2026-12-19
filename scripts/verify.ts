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
assert.equal((await client.getTransaction(failed)).status, "FAILED");
console.log("Verified expected failure", failed);
let matched = 0;
const total = Object.values(expected).flat().length;
for (const ref of refs) {
	const { transfers } = await evidence(ref, client);
	// Exact lists also detect missing refunds, duplicates and unexpected transfers.
	assert.deepEqual(
		transfers.map(({ from, to, token, amount }) => [from, to, token, amount]),
		expected[ref],
		`Transfer mismatch for ${ref}`,
	);
	matched += transfers.length;
	console.log("SUCCESS", ref);
}
console.log(
	`${refs.size} successful transactions verified plus one expected failure, ${matched} of ${total} transfers matched`,
);
