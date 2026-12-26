import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import {
	type Account,
	Keypair,
	Memo,
	Networks,
	Operation,
	Transaction,
	TransactionBuilder,
	type xdr,
} from "@stellar/stellar-sdk";
import { z } from "zod";
import type { Ledger } from "../core/index.ts";
import { hash } from "../schemas/index.ts";

const countKey = {
	job: "jobs",
	line: "lines",
	event: "events",
	income: "income",
	policy_check: "policyChecks",
} as const;

export type AuditEntry = {
	seq: number;
	type: keyof typeof countKey;
	id: string;
	data: unknown;
	prev: string;
	hash: string;
};

export type AuditBundle = {
	version: 1;
	generatedAt: string;
	asset: string;
	entries: AuditEntry[];
	head: string;
	counts: Record<(typeof countKey)[AuditEntry["type"]], number>;
	anchor?: {
		ref: string;
		network: "testnet";
		memo: string;
		source: string;
		recordedAt: string;
	};
};

function plainObject(value: unknown): value is Record<string, unknown> {
	if (typeof value !== "object" || value === null) return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === null || prototype === Object.prototype;
}

export function canonicalJson(value: unknown): string {
	if (
		value === null ||
		typeof value === "boolean" ||
		typeof value === "string" ||
		(typeof value === "number" && Number.isFinite(value))
	)
		return JSON.stringify(value);
	if (Array.isArray(value))
		return `[${Array.from(value, canonicalJson).join(",")}]`;
	if (!plainObject(value) || Object.getOwnPropertySymbols(value).length)
		throw Error("Expected a JSON value");
	// Emit keys directly so even integer-like keys keep lexical order.
	return `{${Object.keys(value)
		.sort()
		.map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
		.join(",")}}`;
}

const sha256 = (value: string) =>
	createHash("sha256").update(value).digest("hex");
const genesis = "0".repeat(64);
const emptyHead = (asset: string) => sha256(`orbit-audit-v1:genesis:${asset}`);
const entryHash = (
	prev: string,
	{ seq, type, id, data }: Omit<AuditEntry, "prev" | "hash">,
) => sha256(`${prev}\n${canonicalJson({ seq, type, id, data })}`);
const emptyCounts = () => ({
	jobs: 0,
	lines: 0,
	events: 0,
	income: 0,
	policyChecks: 0,
});

function output(value: unknown): unknown {
	if (typeof value !== "string") return value;
	try {
		const parsed: unknown = JSON.parse(value);
		// An overflowing literal such as `1e400` parses to a non-finite number,
		// which has no canonical form; keep the stored text in that case.
		if (typeof parsed === "number" && !Number.isFinite(parsed)) return value;
		return parsed;
	} catch {
		return value;
	}
}

export function exportAudit(
	ledger: Ledger,
	options: { now?: Date } = {},
): AuditBundle {
	const { asset, db } = ledger;
	// Take one snapshot across tables. Never read authorization drafts.
	const rows = ledger.atomic(() => ({
		jobs: db.prepare("SELECT id, task, cap FROM jobs ORDER BY id").all(),
		lines: db
			.prepare(`SELECT id, job, kind, provider, reserved, actual, day, tokens,
			proof, output, payer, reason, fee_payer, fee FROM lines ORDER BY id`)
			.all(),
		events: db.prepare("SELECT line, ref FROM events ORDER BY line, ref").all(),
		income: db.prepare("SELECT ref, amount FROM income ORDER BY ref").all(),
		policyChecks: db
			.prepare(
				"SELECT 1 FROM sqlite_master WHERE type='table' AND name='policy_checks'",
			)
			.get()
			? db.prepare("SELECT * FROM policy_checks ORDER BY line").all()
			: [],
	}));
	const entries: AuditEntry[] = [];
	const counts = emptyCounts();
	let prev = genesis;
	function add(type: AuditEntry["type"], id: string, data: unknown) {
		const body = { seq: entries.length + 1, type, id, data };
		const hash = entryHash(prev, body);
		entries.push({ ...body, prev, hash });
		counts[countKey[type]]++;
		prev = hash;
	}
	for (const row of rows.jobs) add("job", String(row.id), row);
	for (const row of rows.lines)
		add("line", String(row.id), { ...row, output: output(row.output) });
	for (const row of rows.events) add("event", String(row.ref), row);
	for (const row of rows.income) add("income", String(row.ref), row);
	for (const row of rows.policyChecks)
		add("policy_check", String(row.line), row);
	return {
		version: 1,
		generatedAt: (options.now ?? new Date()).toISOString(),
		asset,
		entries,
		head: entries.length ? prev : emptyHead(asset),
		counts,
	};
}

const entrySchema = z.strictObject({
	seq: z.int(),
	type: z.enum(["job", "line", "event", "income", "policy_check"]),
	id: z.string().min(1),
	data: z.custom<Record<string, unknown>>(plainObject),
	prev: z.string(),
	hash: z.string(),
});

export function verifyAudit(bundle: unknown) {
	const errors: string[] = [];
	if (!plainObject(bundle) || !Array.isArray(bundle.entries))
		return { ok: false, entries: 0, head: "", errors: ["malformed bundle"] };
	if (bundle.version !== 1) errors.push("bad version");
	const asset = typeof bundle.asset === "string" ? bundle.asset : "";
	if (!asset) errors.push("malformed asset");
	const counts = emptyCounts();
	let prev = genesis;
	for (const [index, item] of bundle.entries.entries()) {
		const parsed = entrySchema.safeParse(item);
		const seq = index + 1;
		if (!parsed.success) {
			errors.push(`malformed entry at ${seq}`);
			continue;
		}
		const entry = parsed.data;
		counts[countKey[entry.type]]++;
		if (entry.seq !== seq) errors.push(`non-contiguous seq at ${seq}`);
		if (entry.prev !== prev) errors.push(`prev mismatch at ${seq}`);
		try {
			prev = entryHash(prev, entry);
			if (entry.hash !== prev) errors.push(`hash mismatch at ${seq}`);
		} catch {
			errors.push(`malformed entry at ${seq}`);
		}
	}
	const head = bundle.entries.length ? prev : emptyHead(asset);
	if (head !== bundle.head) errors.push("head mismatch");
	const claimed = bundle.counts;
	if (
		!plainObject(claimed) ||
		Object.values(countKey).some((key) => claimed[key] !== counts[key])
	)
		errors.push("counts mismatch");
	return { ok: !errors.length, entries: bundle.entries.length, head, errors };
}

export const AUDIT_MEMO_LENGTH = 28;
export const auditMemo = (head: string) => head.slice(0, AUDIT_MEMO_LENGTH);
const dataName = "orbit.audit";

type AnchorReader = {
	getTransaction(
		ref: string,
	): Promise<{ status: string; envelopeXdr?: xdr.TransactionEnvelope }>;
};
type AnchorClient = AnchorReader & {
	getAccount(source: string): Promise<Account>;
	sendTransaction(tx: Transaction): Promise<{ status: string }>;
};

export async function anchorAudit(
	bundle: AuditBundle,
	input: {
		client: AnchorClient;
		sourceKey: string;
		networkPassphrase?: string;
	},
) {
	if (!verifyAudit(bundle).ok) throw Error("Invalid audit bundle");
	const { client, sourceKey, networkPassphrase = Networks.TESTNET } = input;
	const signer = Keypair.fromSecret(sourceKey);
	const source = signer.publicKey();
	const { head } = bundle;
	const memo = auditMemo(head);
	const tx = new TransactionBuilder(await client.getAccount(source), {
		fee: "10000",
		networkPassphrase,
	})
		.addOperation(Operation.manageData({ name: dataName, value: head }))
		.addMemo(Memo.text(memo))
		.setTimeout(60)
		.build();
	tx.sign(signer);
	const ref = Buffer.from(tx.hash()).toString("hex");
	// A lost response can still mean the transaction was accepted. Preserve
	// its locally computed reference so the caller can check before retrying.
	const pending = () => {
		throw Error(`Check pending transaction ${ref}`);
	};
	const sent = await client.sendTransaction(tx).catch(pending);
	if (sent.status !== "PENDING" && sent.status !== "DUPLICATE")
		throw Error(`Submission ${sent.status}`);
	for (let attempt = 0; attempt < 40; attempt++) {
		if (attempt) await sleep(1500);
		const result = await client.getTransaction(ref).catch(pending);
		if (result.status === "SUCCESS") return { ref, memo, source };
		if (result.status === "FAILED") throw Error(`Audit anchor failed: ${ref}`);
	}
	return pending();
}

export async function verifyAuditAnchor(
	bundle: AuditBundle,
	client: AnchorReader,
): Promise<{ ok: boolean; ref?: string; reason?: string }> {
	if (!bundle.anchor) return { ok: false, reason: "no anchor" };
	const { ref, memo, source, network } = bundle.anchor;
	if (
		network !== "testnet" ||
		!hash.safeParse(ref).success ||
		!hash.safeParse(bundle.head).success
	)
		return { ok: false, reason: "malformed anchor" };
	const fail = (reason: string) => ({ ok: false, ref, reason });
	try {
		const result = await client.getTransaction(ref);
		if (result.status !== "SUCCESS")
			return fail(`transaction ${result.status}`);
		const envelope = result.envelopeXdr;
		if (envelope?.type !== "envelopeTypeTx")
			return fail("expected v1 transaction");
		const actual = envelope.v1.tx.memo;
		if (
			actual.type !== "memoText" ||
			actual.value !== auditMemo(bundle.head) ||
			actual.value !== memo
		)
			return fail("memo mismatch");
		// Check the complete commitment and its source, beyond the memo prefix.
		const tx = new Transaction(envelope, Networks.TESTNET);
		if (tx.source !== source) return fail("source mismatch");
		const [op] = tx.operations;
		if (
			tx.operations.length !== 1 ||
			op?.type !== "manageData" ||
			op.source ||
			op.name !== dataName ||
			!op.value ||
			Buffer.from(op.value).toString() !== bundle.head
		)
			return fail("audit data mismatch");
		if (Buffer.from(tx.hash()).toString("hex") !== ref)
			return fail("transaction hash mismatch");
		return { ok: true, ref };
	} catch {
		return fail("anchor transaction unavailable or malformed");
	}
}
