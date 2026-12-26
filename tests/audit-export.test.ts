import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
	Account,
	Keypair,
	Networks,
	type Transaction,
} from "@stellar/stellar-sdk";
import { expect, onTestFinished, test, vi } from "vitest";
import { Ledger } from "../packages/core/index.ts";
import { XLM } from "../packages/schemas/index.ts";
import {
	AUDIT_MEMO_LENGTH,
	anchorAudit,
	auditMemo,
	canonicalJson,
	exportAudit,
	verifyAudit,
	verifyAuditAnchor,
} from "../packages/sdk/audit-export.ts";

const digest = (text: string) =>
	createHash("sha256").update(text).digest("hex");
function ledger() {
	const db = new Ledger(
		":memory:",
		{
			transaction: 10,
			daily: 30,
			providers: ["provider"],
			stop: false,
		},
		`simulated:${XLM}`,
	);
	onTestFinished(() => db.db.close());
	return db;
}

function seeded() {
	const db = ledger();
	const job = db.job("task", 10);
	const line = db.reserve(job, "api", "provider", 6);
	db.finish(
		line,
		4,
		["simulated:z", "simulated:a"],
		2,
		{ b: 1, a: true },
		{ payer: "buyer", stroops: 1 },
	);
	db.credit("simulated:income", 3);
	return db;
}

test("canonical JSON recursively sorts keys, including numeric names, and preserves arrays", () => {
	const data = { "2": 2, "10": 10, b: null, a: [{ z: -0, c: "a\nb" }, false] };
	expect(canonicalJson(data)).toBe(
		'{"10":10,"2":2,"a":[{"c":"a\\nb","z":0},false],"b":null}',
	);
	expect(canonicalJson({ b: [2, { z: 1, a: 3 }], a: 4 })).toBe(
		canonicalJson({ a: 4, b: [2, { a: 3, z: 1 }] }),
	);
	for (const input of [
		undefined,
		Number.NaN,
		Infinity,
		3n,
		{ x: undefined },
		new Date(),
		Array(2),
	])
		expect(() => canonicalJson(input)).toThrow();
});

test("empty head binds the asset to the v1 genesis", () => {
	const bundle = exportAudit(ledger());
	expect(bundle.entries).toEqual([]);
	expect(bundle.head).toBe(digest(`orbit-audit-v1:genesis:${bundle.asset}`));
	expect(verifyAudit(bundle)).toEqual({
		ok: true,
		entries: 0,
		head: bundle.head,
		errors: [],
	});
	expect(verifyAudit({ ...bundle, asset: "other" }).ok).toBe(false);
});

test("repeated snapshots have a deterministic head and one-based, ordered entries", () => {
	const db = seeded();
	const now = new Date(0);
	const first = exportAudit(db, { now });
	const second = exportAudit(db, { now: new Date(1) });
	expect(first.generatedAt).toBe(now.toISOString());
	expect(first).toEqual({ ...second, generatedAt: first.generatedAt });
	expect(first.counts).toEqual({
		jobs: 1,
		lines: 1,
		events: 2,
		income: 1,
		policyChecks: 0,
	});
	const [job, line, a, z, income] = first.entries;
	expect(first.entries.map((e) => e.type)).toEqual([
		"job",
		"line",
		"event",
		"event",
		"income",
	]);
	expect(job.hash).toBe(
		digest(
			`${"0".repeat(64)}\n{"data":{"cap":10,"id":"${job.id}","task":"task"},"id":"${job.id}","seq":1,"type":"job"}`,
		),
	);
	expect(line.prev).toBe(job.hash);
	expect(line.data).toEqual({
		id: line.id,
		job: job.id,
		kind: "api",
		provider: "provider",
		reserved: 6,
		actual: 4,
		day: expect.any(String),
		tokens: 2,
		proof: '["simulated:z","simulated:a"]',
		output: { a: true, b: 1 },
		payer: null,
		reason: null,
		fee_payer: "buyer",
		fee: 1,
	});
	expect([a.id, z.id]).toEqual(["simulated:a", "simulated:z"]);
	expect(first.head).toBe(income.hash);
	expect(verifyAudit(JSON.parse(canonicalJson(first))).ok).toBe(true);
	db.db.exec("UPDATE lines SET output='unparsed text'");
	expect(exportAudit(db).entries[1].data).toMatchObject({
		output: "unparsed text",
	});
});

test("optional policy checks use every column in line order, independently of column order", () => {
	const db = ledger();
	db.db.exec(`DROP TABLE IF EXISTS policy_checks;
			CREATE TABLE policy_checks(line TEXT PRIMARY KEY, day INTEGER NOT NULL,
		provider TEXT NOT NULL, amount INTEGER NOT NULL, ref TEXT NOT NULL, spent INTEGER);
		INSERT INTO policy_checks VALUES ('b',2,'p',4,'second',4), ('a',1,'p',3,'first',NULL)`);
	const bundle = exportAudit(db);
	expect(bundle.counts.policyChecks).toBe(2);
	expect(bundle.entries.map((e) => e.id)).toEqual(["a", "b"]);
	expect(bundle.entries[0]).toMatchObject({
		type: "policy_check",
		data: {
			line: "a",
			day: 1,
			provider: "p",
			amount: 3,
			ref: "first",
			spent: null,
		},
	});
	db.db.exec(`ALTER TABLE policy_checks RENAME TO previous_checks;
		CREATE TABLE policy_checks AS SELECT ref, spent, provider, day, line, amount FROM previous_checks`);
	expect(exportAudit(db).head).toBe(bundle.head);
	expect(verifyAudit(bundle).ok).toBe(true);
});

test("pending reservations keep their event reference without any submission payload", () => {
	const db = ledger();
	const line = db.reserve(db.job("pending", 3), "api", "provider", 2);
	db.saveDraft(line, "buyer", {
		signed: "simulated:draft-hash",
		encoded: "mock-authorization",
		first: 1,
		started: 2,
		hint: null,
	});
	const bundle = exportAudit(db);
	expect(bundle.counts).toMatchObject({ jobs: 1, lines: 1, events: 1 });
	expect(bundle.entries[1].data).toMatchObject({ actual: null, output: null });
	expect(bundle.entries[2].data).toEqual({ line, ref: "simulated:draft-hash" });
	expect(canonicalJson(bundle)).not.toContain("mock-authorization");
	db.db.exec("UPDATE submissions SET encoded='other', hint='omitted'");
	expect(exportAudit(db).head).toBe(bundle.head);
});

test("a stored output that overflows keeps its text and does not fail the export", () => {
	const db = ledger();
	const line = db.reserve(db.job("overflow", 3), "api", "provider", 2);
	db.finish(line, 1, ["simulated:overflow"]);
	// The SDK never writes such a row; a hand-edited or legacy ledger can.
	db.db.prepare("UPDATE lines SET output=? WHERE id=?").run("1e400", line);
	const bundle = exportAudit(db);
	const entry = bundle.entries.find((item) => item.type === "line");
	expect(entry?.data).toMatchObject({ id: line, output: "1e400" });
	expect(verifyAudit(bundle).ok).toBe(true);
});

test("verification reports amount, reference, deletion, order and metadata tampering", () => {
	const bundle = exportAudit(seeded());
	const check = (change: (copy: typeof bundle) => void, message: string) => {
		const copy = structuredClone(bundle);
		change(copy);
		const result = verifyAudit(copy);
		expect(result.ok).toBe(false);
		expect(result.errors).toContain(message);
	};
	check((b) => {
		b.entries[4].data = { amount: 8, ref: b.entries[4].id };
	}, "hash mismatch at 5");
	check((b) => {
		b.entries[2].data = { ref: "changed", line: b.entries[1].id };
	}, "hash mismatch at 3");
	check((b) => {
		b.entries.splice(1, 1);
	}, "non-contiguous seq at 2");
	check((b) => {
		b.entries.reverse();
	}, "non-contiguous seq at 1");
	check((b) => {
		b.entries[0].prev = "altered";
	}, "prev mismatch at 1");
	check((b) => {
		b.entries[0].hash = "altered";
	}, "hash mismatch at 1");
	check((b) => {
		b.head = "altered";
	}, "head mismatch");
	check((b) => {
		b.counts.events++;
	}, "counts mismatch");
	expect(verifyAudit({ ...bundle, version: 2 }).errors).toContain(
		"bad version",
	);
	expect(verifyAudit({ ...bundle, entries: [null] }).errors).toContain(
		"malformed entry at 1",
	);
	expect(verifyAudit(null).ok).toBe(false);
});

test("a fake RPC receives a signed classic transaction with the full head and a text memo", async () => {
	const bundle = exportAudit(seeded());
	const key = Keypair.random();
	const source = key.publicKey();
	let sent: Transaction | undefined;
	const client = {
		getAccount: async (id: string) => new Account(id, "41"),
		sendTransaction: async (tx: Transaction) => {
			sent = tx;
			return { status: "PENDING" };
		},
		getTransaction: vi.fn(async (_ref: string) => ({
			status: "SUCCESS",
			envelopeXdr: sent?.toEnvelope(),
		})),
	};
	expect(await verifyAuditAnchor(bundle, client)).toEqual({
		ok: false,
		reason: "no anchor",
	});
	const result = await anchorAudit(bundle, { client, sourceKey: key.secret() });
	if (!sent) throw Error("Missing transaction");
	const ref = Buffer.from(sent.hash()).toString("hex");
	expect(client.getTransaction).toHaveBeenCalledWith(ref);
	expect(result).toEqual({ ref, source, memo: bundle.head.slice(0, 28) });
	expect(Buffer.byteLength(auditMemo(bundle.head))).toBe(AUDIT_MEMO_LENGTH);
	expect(sent.networkPassphrase).toBe(Networks.TESTNET);
	expect(sent.sequence).toBe("42");
	expect(sent.fee).toBe("10000");
	expect(sent.signatures).toHaveLength(1);
	expect(key.verify(sent.hash(), sent.signatures[0].signature)).toBe(true);
	expect(sent.operations).toHaveLength(1);
	expect(sent.operations[0]).toMatchObject({
		type: "manageData",
		name: "orbit.audit",
		value: new Uint8Array(Buffer.from(bundle.head)),
	});
	bundle.anchor = {
		...result,
		network: "testnet",
		recordedAt: new Date().toISOString(),
	};
	expect(await verifyAuditAnchor(bundle, client)).toEqual({ ok: true, ref });
	expect(
		(await verifyAuditAnchor({ ...bundle, head: digest("other") }, client))
			.reason,
	).toBe("memo mismatch");
	const suffix = bundle.head.endsWith("a") ? "b" : "a";
	expect(
		(
			await verifyAuditAnchor(
				{ ...bundle, head: bundle.head.slice(0, -1) + suffix },
				client,
			)
		).reason,
	).toBe("audit data mismatch");
	expect(
		(
			await verifyAuditAnchor(
				{ ...bundle, anchor: { ...bundle.anchor, source: "other" } },
				client,
			)
		).reason,
	).toBe("source mismatch");
	bundle.anchor.memo = "changed";
	expect((await verifyAuditAnchor(bundle, client)).reason).toBe(
		"memo mismatch",
	);
	client.getTransaction.mockResolvedValueOnce({
		status: "FAILED",
		envelopeXdr: undefined,
	});
	expect((await verifyAuditAnchor(bundle, client)).ok).toBe(false);
});

test("failed anchor submissions and failed confirmations never claim success", async () => {
	const bundle = exportAudit(ledger());
	const input = {
		sourceKey: Keypair.random().secret(),
		client: {
			getAccount: async (id: string) => new Account(id, "1"),
			sendTransaction: vi.fn(async () => ({ status: "ERROR" })),
			getTransaction: vi.fn(async () => ({ status: "FAILED" })),
		},
	};
	await expect(anchorAudit(bundle, input)).rejects.toThrow("Submission ERROR");
	expect(input.client.getTransaction).not.toHaveBeenCalled();
	input.client.sendTransaction.mockResolvedValueOnce({ status: "PENDING" });
	await expect(anchorAudit(bundle, input)).rejects.toThrow(
		"Audit anchor failed",
	);
	bundle.head = "invalid";
	await expect(anchorAudit(bundle, input)).rejects.toThrow(
		"Invalid audit bundle",
	);
	expect(input.client.sendTransaction).toHaveBeenCalledTimes(2);
});

test("lost RPC responses preserve the signed transaction reference without resubmitting", async () => {
	const bundle = exportAudit(ledger());
	for (const lost of ["submission", "confirmation"]) {
		let ref = "";
		const client = {
			getAccount: async (id: string) => new Account(id, "5"),
			sendTransaction: vi.fn(async (tx: Transaction) => {
				ref = Buffer.from(tx.hash()).toString("hex");
				if (lost === "submission") throw Error("disconnected");
				return { status: "PENDING" };
			}),
			getTransaction: async () => {
				throw Error("disconnected");
			},
		};
		const result = anchorAudit(bundle, {
			client,
			sourceKey: Keypair.random().secret(),
		});
		await expect(result).rejects.toThrow(
			/Check pending transaction [a-f0-9]{64}/,
		);
		await expect(result).rejects.toThrow(ref);
		expect(client.sendTransaction).toHaveBeenCalledTimes(1);
	}
});

test("CLI writes private canonical JSON and verifies offline with meaningful exit codes", () => {
	const dir = mkdtempSync(join(process.cwd(), ".audit-test-"));
	onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
	const file = join(dir, "export.json");
	const env = join(dir, "simulation.env");
	writeFileSync(env, "ORBIT_SIMULATE=1\nORBIT_DB=:memory:\n");
	const run = (...args: string[]) =>
		spawnSync(
			process.execPath,
			["--import", "tsx", "scripts/audit-export.ts", ...args],
			{
				encoding: "utf8",
				env: { ORBIT_DB: ":memory:" },
			},
		);
	const result = run("--env", env, "--out", file, "--json");
	expect(result.status).toBe(0);
	expect(result.stdout).toBe("");
	expect(statSync(file).mode & 0o777).toBe(0o600);
	const json = readFileSync(file, "utf8");
	const bundle = JSON.parse(json);
	expect(bundle.asset).toMatch(/^simulated:/);
	expect(json).toBe(`${canonicalJson(bundle)}\n`);
	const verified = run("--verify", file);
	expect(verified.status).toBe(0);
	expect(JSON.parse(verified.stdout)).toMatchObject({
		ok: true,
		head: bundle.head,
	});
	const missing = run("--verify", file, "--anchor");
	expect(missing.status).toBe(1);
	expect(JSON.parse(missing.stdout)).toMatchObject({
		ok: false,
		anchor: { ok: false, reason: "no anchor" },
	});
	writeFileSync(file, JSON.stringify({ ...bundle, head: "changed" }));
	const failed = run("--verify", file);
	expect(failed.status).toBe(1);
	expect(JSON.parse(failed.stdout)).toMatchObject({
		ok: false,
		errors: ["head mismatch"],
	});
	const simulated = run("--env", env, "--anchor");
	expect(simulated.status).toBe(1);
	expect(simulated.stderr).toContain("simulated ledger");
}, 15000);
