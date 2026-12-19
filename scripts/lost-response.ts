import assert from "node:assert/strict";
import { Keypair } from "@stellar/stellar-sdk";
import { paywall } from "../packages/rails/index.ts";
import { XLM } from "../packages/schemas/index.ts";
import { config, Orbit } from "../packages/sdk/index.ts";

// In-process provider and simulated header loss. Real one-stroop Testnet settlement.
const payTo = Keypair.fromSecret(
	process.env.ORBIT_PROVIDER_SECRET ?? "",
).publicKey();
const orbit = new Orbit(
	config({
		...process.env,
		ORBIT_ASSET: XLM,
		ORBIT_PROVIDERS: payTo,
		ORBIT_SIMULATE: "0",
		ORBIT_DB: ":memory:",
	}),
);
const { ledger } = orbit.options;
const job = ledger.job("lost response", 1);
const url = "https://provider.invalid/api";
const original = globalThis.fetch;
let submitted = "";
globalThis.fetch = async (input, init) => {
	if (input !== url) return original(input, init);
	const response = await paywall(
		new Request(url, init),
		{
			asset: XLM,
			scheme: "exact",
			network: "stellar:testnet",
			amount: "1",
			payTo,
			maxTimeoutSeconds: 60,
			extra: { areFeesSponsored: true },
		},
		(ref) => {
			submitted = ref;
			return true;
		},
		async () => Response.json({ ok: true }),
	);
	response.headers.delete("payment-response");
	return response;
};
try {
	await assert.rejects(orbit.pay(job, url), /orbit settle/);
} finally {
	globalThis.fetch = original;
}
assert(submitted);
const id = String(ledger.db.prepare("SELECT id FROM lines").get()?.id);
console.log({ submitted, id, before: ledger.stats() });
assert.throws(() => ledger.reserve(job, "api", payTo, 1), /Budget exceeded/);
assert.equal((await orbit.settle(id, 30000)).status, "settled");
assert.deepEqual(ledger.refs(id), [submitted]);
assert.equal((await orbit.release(id)).status, "settled");
console.log({ after: ledger.stats() });
