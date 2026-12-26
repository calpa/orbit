import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { fromLedger, proverInputs } from "./orbit-proof-inputs.ts";

const project = fileURLToPath(
	new URL("../policy-attestation/", import.meta.url),
);
const lines: { day: string; provider: string; actual: string }[] = JSON.parse(
	readFileSync(join(project, "receipts.json"), "utf8"),
);
const policy = {
	day: lines[0].day,
	txCap: "0.04",
	dayCap: "0.1",
	providers: lines.map((r) => r.provider).join(","),
};

test("the published sample reproduces the exact Noir inputs with its public salt", () => {
	const sample = readFileSync(join(project, "Prover.toml"), "utf8");
	const salt = Buffer.from(JSON.parse(sample.split("salt = ")[1]));
	expect(proverInputs(lines, policy, salt)).toBe(sample);
	expect(proverInputs(lines, policy)).not.toBe(proverInputs(lines, policy));
});

test("requires an exact batch on the chosen day and validates amounts without rounding", () => {
	const other = { ...lines[0], day: "2026-12-02" };
	expect(() => proverInputs([...lines, other], policy)).not.toThrow();
	for (const input of [
		lines.slice(1),
		[...lines, lines[0]],
		[...lines.slice(1), other],
	]) {
		expect(() => proverInputs(input, policy)).toThrow(/four/);
	}
	for (const actual of ["0", "-1", "0.01", 1.5, null, "18446744073709551616"]) {
		expect(() =>
			proverInputs([...lines.slice(1), { ...lines[0], actual }], policy),
		).toThrow();
	}
	expect(() => proverInputs(lines, { ...policy, txCap: "0.0399999" })).toThrow(
		/transaction cap/,
	);
	expect(() => proverInputs(lines, { ...policy, dayCap: "0.0999999" })).toThrow(
		/daily cap/,
	);
	expect(() =>
		proverInputs(lines, { ...policy, txCap: "0.04000001" }),
	).toThrow();
});

test("membership allows repeat payments but rejects unrelated or duplicate allowlist entries", () => {
	const repeated = lines.map((line) => ({
		...line,
		provider: lines[0].provider,
	}));
	expect(proverInputs(repeated, policy)).toContain("indices = [0,0,0,0]");
	expect(() =>
		proverInputs(lines, {
			...policy,
			providers: repeated.map((l) => l.provider).join(","),
		}),
	).toThrow(/duplicate/);
	const outside = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
	expect(() =>
		proverInputs(
			[...lines.slice(1), { ...lines[0], provider: outside }],
			policy,
		),
	).toThrow(/outside/);
});

test("SQLite selects settled principal by UTC day in line ID order and fails on pending lines", () => {
	const dir = mkdtempSync(join(project, "fixture-"));
	const file = join(dir, "ledger.sqlite");
	const db = new DatabaseSync(file);
	try {
		db.exec(
			"CREATE TABLE lines(id TEXT PRIMARY KEY, day TEXT, provider TEXT, actual INTEGER, fee INTEGER)",
		);
		const add = db.prepare("INSERT INTO lines VALUES(?,?,?,?,99)");
		for (const [i, line] of [...lines.entries()].reverse())
			add.run(String(i), line.day, line.provider, line.actual);
		add.run("zero", policy.day, null, 0);
		add.run("other", "2026-12-02", null, null);
		expect(fromLedger(file, policy.day)).toEqual(lines);
		add.run("pending", policy.day, null, null);
		expect(() => fromLedger(file, policy.day)).toThrow(/pending/);
	} finally {
		db.close();
		rmSync(dir, { recursive: true });
	}
});
