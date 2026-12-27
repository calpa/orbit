import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { findSecrets, scanRepository } from "../scripts/audit.ts";

// The scanner runs inside `verify` and prints what it finds. Every assertion below checks that the secret
// itself never leaves the scanner, not only that something was detected. (Audit P1-6: the earlier version
// returned the whole match and the entrypoint logged it.)

const seed = `S${"A".repeat(55)}`;
const token = `sk-${"1".repeat(24)}`;

test("secret audit detects seed and provider tokens without flagging public IDs", () => {
	const seedFindings = findSecrets(`ORBIT_SECRET_KEY=${seed}`);
	expect(seedFindings).toHaveLength(1);
	expect(seedFindings[0].kind).toBe("ed25519 seed");
	const tokenFindings = findSecrets(`token=${token}`);
	expect(tokenFindings).toHaveLength(1);
	expect(tokenFindings[0].kind).toBe("provider token");
	expect(findSecrets(`G${"A".repeat(55)}`)).toEqual([]);
	expect(findSecrets("a".repeat(64))).toEqual([]);
	expect(findSecrets("ORBIT_SECRET_KEY is documented by name only")).toEqual(
		[],
	);
});

test("no field of a finding carries the secret", () => {
	const findings = findSecrets(`key=${seed}\ntoken=${token}`);
	expect(findings).toHaveLength(2);
	for (const finding of findings) {
		expect(JSON.stringify(finding)).not.toContain(seed);
		expect(JSON.stringify(finding)).not.toContain(token);
		expect(finding).not.toHaveProperty("match");
	}
	// the description still tells two different secrets apart
	expect(findings[0].redacted).not.toBe(findings[1].redacted);
});

test("scanRepository reports the path and a redaction, never the file's contents", async () => {
	const root = await mkdtemp(join(tmpdir(), "orbit-secret-audit-"));
	await mkdir(join(root, "packages"));
	await writeFile(
		join(root, "packages", "keys.ts"),
		`export const ORBIT_SECRET_KEY = "${seed}";\n`,
	);
	const result = await scanRepository(root);
	expect(result.ok).toBe(false);
	expect(result.filesScanned).toBe(1);
	expect(result.findings).toEqual([
		{
			path: join("packages", "keys.ts"),
			redacted: `ed25519 seed, ${seed.length} characters`,
		},
	]);
	// what the entrypoint prints
	const printed = JSON.stringify(result, null, 2);
	expect(printed).not.toContain(seed);
	expect(printed).toContain("keys.ts");
});

test("an env file other than the example is reported by name only", async () => {
	const root = await mkdtemp(join(tmpdir(), "orbit-secret-audit-"));
	await writeFile(join(root, ".env"), `KEY=${seed}\n`);
	await writeFile(join(root, ".env.example"), `KEY=\n`);
	const result = await scanRepository(root);
	expect(result.findings).toEqual([
		{ path: ".env", redacted: "secret env file" },
	]);
	expect(JSON.stringify(result)).not.toContain(seed);
});
