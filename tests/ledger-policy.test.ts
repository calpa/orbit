import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { config, Orbit } from "../packages/sdk/index.ts";

const check = {
	day: 20261227,
	provider: "provider",
	amount: 2,
	ref: "mock-policy",
	spent: 9,
};
const settings = { ORBIT_DB: ":memory:", ORBIT_PROVIDERS: check.provider };

test("v4 ledger upgrades in place and preserves existing fee and proof data", () => {
	const root = mkdtempSync(join(tmpdir(), "orbit-policy-"));
	try {
		const env = { ...settings, ORBIT_DB: join(root, "ledger.sqlite") };
		const old = config(env).ledger;
		const line = old.reserve(old.job("legacy", 2), "api", check.provider, 2);
		old.finish(line, 2, ["mock-payment"], 0, null, {
			payer: "buyer",
			stroops: 123,
		});
		old.db.exec("DROP TABLE policy_checks; PRAGMA user_version=4");
		old.db.close();
		const ledger = config(env).ledger;
		expect(ledger.db.prepare("PRAGMA user_version").get()?.user_version).toBe(
			5,
		);
		expect(ledger.line(line)).toMatchObject({
			actual: 2,
			fee: 123,
			fee_payer: "buyer",
		});
		expect(ledger.refs(line)).toEqual(["mock-payment"]);
		expect(ledger.policyCheck(line)).toBeNull();
		ledger.recordPolicyCheck(line, check);
		ledger.db.close();
		const reopened = config(env).ledger;
		expect(reopened.policyCheck(line)).toEqual({ line, ...check });
		reopened.db.close();
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("checks replay by line and ref without replacing evidence or becoming payment proofs", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger } = orbit.options;
	const line = ledger.reserve(ledger.job("task", 2), "api", check.provider, 2);
	expect((await orbit.receipt(line)).policy).toBeNull();
	ledger.recordPolicyCheck(line, check);
	ledger.recordPolicyCheck(line, { ...check, spent: 10 });
	expect(() =>
		ledger.recordPolicyCheck(line, { ...check, ref: "other" }),
	).toThrow("Policy check conflict");
	expect(ledger.refs(line)).toEqual([]);
	ledger.abandon(line, undefined);
	expect(await orbit.receipt(line)).toMatchObject({
		policy: { line, ...check },
		proofs: [],
		line: { actual: 0 },
	});
	ledger.db.close();
});

test("optional policy totals are never silently rounded", () => {
	const { ledger } = config(settings);
	for (const spent of [undefined, 9007199254740993n]) {
		const line = ledger.reserve(
			ledger.job("task", 2),
			"api",
			check.provider,
			2,
		);
		ledger.recordPolicyCheck(line, { ...check, spent });
		expect(ledger.policyCheck(line)?.spent).toBeNull();
	}
	ledger.db.close();
});

test("a refunded escrow still counts as a transaction while an abandoned hire does not", () => {
	const { ledger } = config(settings);
	const job = ledger.job("task", 2);
	ledger.abandon(ledger.reserve(job, "hire", check.provider, 2), undefined);
	const funded = ledger.reserve(job, "hire", check.provider, 2);
	ledger.finish(funded, 0, ["mock-fund", "mock-refund"]);
	expect(ledger.stats()).toMatchObject({
		spend: 0,
		pending: 0,
		transactions: 1,
	});
	ledger.db.close();
});
