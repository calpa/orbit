import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

import { units } from "../schemas/index.ts";
export type Submission = {
	signed: string;
	encoded: string;
	first: number;
	started: number;
	hint: string | null;
};
// Which route paid an x402 fee. Settlement sets it from the submitted envelope.
export type FeePayer = "facilitator" | "buyer";
export type Fee = { payer: FeePayer; stroops: number | null };
export type LedgerStats = {
	asset: string;
	spend: number;
	tokens: number;
	transactions: number;
	pending: number;
	fees: number;
	income: number;
};
type JobRow = { id: string; task: string | null; cap: number };
type LineRow = {
	id: string;
	job: string;
	kind: string;
	provider: string | null;
	reserved: number;
	actual: number | null;
	day: string;
	tokens: number;
	proof: string | null;
	output: string;
	payer?: string | null;
	reason?: string | null;
	fee_payer?: string | null;
	fee?: number | null;
};
export const LEDGER_VERSION = 5;
type PolicyCheck = {
	line: string;
	day: number;
	provider: string;
	amount: number;
	ref: string;
	spent: number | null;
};
export type Policy = {
	transaction: number;
	daily: number;
	providers: string[];
	stop: boolean;
};
export class Ledger {
	db: DatabaseSync;
	constructor(
		path: string,
		readonly policy: Policy,
		readonly asset: string,
	) {
		this.db = new DatabaseSync(path);
		this.db.exec("PRAGMA busy_timeout=5000");
		try {
			this.atomic(() => {
				this.migrate();
				this.db.prepare("INSERT OR IGNORE INTO currency VALUES(?)").run(asset);
				if (this.db.prepare("SELECT * FROM currency WHERE asset<>?").get(asset))
					throw Error("Use a separate ledger per asset and mode");
			});
		} catch (error) {
			this.db.close();
			throw error;
		}
	}
	private migrate() {
		const version = Number(
			this.db.prepare("PRAGMA user_version").get()?.user_version,
		);
		if (version === LEDGER_VERSION) return;
		if (version < 0 || version > LEDGER_VERSION)
			throw Error(`Unsupported ledger schema version ${version}`);
		if (version === 0) {
			this.db.exec(`
 CREATE TABLE IF NOT EXISTS currency(asset TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,task TEXT,cap INTEGER);
 CREATE TABLE IF NOT EXISTS lines(id TEXT PRIMARY KEY,job TEXT,kind TEXT,provider TEXT,reserved INTEGER,actual INTEGER,day TEXT,tokens INTEGER DEFAULT 0,proof TEXT,output TEXT);
 CREATE TABLE IF NOT EXISTS events(ref TEXT PRIMARY KEY,line TEXT);
 CREATE TABLE IF NOT EXISTS income(ref TEXT PRIMARY KEY,amount INTEGER);
ALTER TABLE lines ADD COLUMN payer TEXT;
`);
		}
		if (version < 2)
			this.db.exec(
				`CREATE TABLE submissions(line TEXT PRIMARY KEY,signed TEXT UNIQUE,encoded TEXT,first INTEGER,started INTEGER,hint TEXT);`,
			);
		if (version < 3) this.db.exec(`ALTER TABLE lines ADD COLUMN reason TEXT;`);
		// Version 4 records which route paid each x402 fee. Earlier lines could
		// only settle through the facilitator.
		if (version < 4)
			this.db.exec(`
 ALTER TABLE lines ADD COLUMN fee_payer TEXT;
 ALTER TABLE lines ADD COLUMN fee INTEGER;
 UPDATE lines SET fee_payer='facilitator' WHERE kind IN ('api','inference');
`);
		this.db.exec(`
 CREATE TABLE IF NOT EXISTS policy_checks(line TEXT PRIMARY KEY, day INTEGER NOT NULL, provider TEXT NOT NULL, amount INTEGER NOT NULL, ref TEXT NOT NULL, spent INTEGER);
 PRAGMA user_version=${LEDGER_VERSION};
`);
	}
	atomic<T>(fn: () => T) {
		this.db.exec("BEGIN IMMEDIATE");
		try {
			const result = fn();
			this.db.exec("COMMIT");
			return result;
		} catch (e) {
			this.db.exec("ROLLBACK");
			throw e;
		}
	}
	job(task: string, cap: number) {
		const id = randomUUID();
		this.db
			.prepare("INSERT INTO jobs VALUES(?,?,?)")
			.run(id, task, units.parse(cap));
		return id;
	}
	reserve(job: string, kind: string, provider: string, amount: number) {
		return this.atomic(() => {
			const policy = this.policy,
				day = new Date().toISOString().slice(0, 10);
			units.parse(amount);
			if (
				policy.stop ||
				!policy.providers.includes(provider) ||
				amount > units.parse(policy.transaction)
			)
				throw Error("Payment denied by policy");
			const cap = this.db
				.prepare("SELECT cap FROM jobs WHERE id=?")
				.get(job)?.cap;
			// Pending signatures can settle later, even across a UTC day boundary.
			const used = (where: string, key: string) =>
				Number(
					this.db
						.prepare(
							"SELECT coalesce(sum(coalesce(actual,reserved)),0) AS amount FROM lines WHERE " +
								where,
						)
						.get(key)?.amount,
				);
			if (
				!cap ||
				used("job=?", job) > Number(cap) - amount ||
				used("day=? OR actual IS NULL", day) >
					units.parse(policy.daily) - amount
			)
				throw Error("Budget exceeded");
			const id = randomUUID();
			this.db
				.prepare(
					"INSERT INTO lines(id,job,kind,provider,reserved,day) VALUES(?,?,?,?,?,?)",
				)
				.run(id, job, kind, provider, amount, day);
			return id;
		});
	}
	record(id: string, ref: string) {
		this.db.prepare("INSERT OR IGNORE INTO events VALUES(?,?)").run(ref, id);
		if (
			this.db.prepare("SELECT line FROM events WHERE ref=?").get(ref)?.line !==
			id
		)
			throw Error("Duplicate proof");
	}
	// An authorization consumes policy headroom but is never a transfer proof.
	recordPolicyCheck(
		line: string,
		check: Omit<PolicyCheck, "line" | "spent"> & { spent?: number | bigint },
	) {
		const { day, provider, amount, ref, spent } = check;
		// A contract's i128 total can exceed the safe integer range for receipts.
		const total = Number(spent);
		this.db
			.prepare(
				"INSERT INTO policy_checks VALUES(?,?,?,?,?,?) ON CONFLICT(line) DO NOTHING",
			)
			.run(
				line,
				day,
				provider,
				units.parse(amount),
				ref,
				Number.isSafeInteger(total) ? total : null,
			);
		if (this.policyCheck(line)?.ref !== ref)
			throw Error("Policy check conflict");
	}
	policyCheck(line: string): PolicyCheck | null {
		return (
			(this.db.prepare("SELECT * FROM policy_checks WHERE line=?").get(line) as
				| PolicyCheck
				| undefined) ?? null
		);
	}
	assertNoPendingDraft(job: string) {
		const pending = this.db
			.prepare(
				"SELECT id FROM lines JOIN submissions ON submissions.line=lines.id WHERE job=? AND actual IS NULL LIMIT 1",
			)
			.get(job);
		if (pending)
			throw Error(
				`Unsettled payment on line ${pending.id}. Run orbit settle ${pending.id} or orbit release ${pending.id} after expiry.`,
			);
	}
	saveDraft(
		id: string,
		payer: string,
		payment: Submission,
		feePayer: FeePayer = "facilitator",
	) {
		this.atomic(() => {
			const line = this.line(id);
			if (line?.actual !== null) throw Error("Reservation closed");
			// Another caller may have saved a draft while this one was signing.
			this.assertNoPendingDraft(String(line.job));
			this.db
				.prepare("INSERT INTO submissions VALUES(?,?,?,?,?,?)")
				.run(
					id,
					payment.signed,
					payment.encoded,
					payment.first,
					payment.started,
					null,
				);
			this.record(id, payment.signed);
			this.db
				.prepare("UPDATE lines SET fee_payer=? WHERE id=?")
				.run(feePayer, id);
			this.stagePayment(id, payer, 0, null);
		});
	}
	// The retry that moves the fee to the buyer carries the same authorization,
	// so the line still holds one redeemable signature. Its first ledger and
	// start time remain those of the authorization.
	swapDraft(id: string, payment: Submission) {
		this.atomic(() => {
			const previous = this.submission(id);
			if (
				this.line(id)?.actual !== null ||
				!previous ||
				this.refs(id).length !== 1 ||
				this.refs(id)[0] !== previous.signed
			)
				throw Error("Reservation changed");
			this.db
				.prepare("DELETE FROM events WHERE line=? AND ref=?")
				.run(id, previous.signed);
			this.db
				.prepare("UPDATE submissions SET signed=?,encoded=? WHERE line=?")
				.run(payment.signed, payment.encoded, id);
			this.record(id, payment.signed);
			this.db.prepare("UPDATE lines SET fee_payer='buyer' WHERE id=?").run(id);
		});
	}
	submission(id: string) {
		return this.db.prepare("SELECT * FROM submissions WHERE line=?").get(id) as
			| Submission
			| undefined;
	}
	abandon(
		id: string,
		expected: string | undefined,
		reason: string | null = null,
	) {
		this.atomic(() => {
			const line = this.line(id);
			const refs = this.refs(id);
			if (
				line?.actual !== null ||
				refs.length !== (expected ? 1 : 0) ||
				refs[0] !== expected ||
				this.submission(id)?.signed !== expected
			)
				throw Error("Reservation changed");
			this.db
				.prepare("UPDATE lines SET actual=0,proof=?,reason=? WHERE id=?")
				.run(JSON.stringify(refs), reason, id);
		});
	}
	// Save usage before polling so a later settlement preserves the original receipt.
	stagePayment(id: string, payer: string, tokens: number, output: unknown) {
		this.db
			.prepare(
				"UPDATE lines SET payer=?,tokens=?,output=? WHERE id=? AND actual IS NULL",
			)
			.run(payer, tokens, JSON.stringify(output), id);
	}
	finish(
		id: string,
		actual: number,
		refs: string[],
		tokens = 0,
		output: unknown = null,
		fee?: Fee,
	) {
		this.atomic(() => {
			const row = this.line(id);
			if (
				!row ||
				!Number.isSafeInteger(actual) ||
				actual < 0 ||
				actual > Number(row.reserved) ||
				!Number.isSafeInteger(tokens) ||
				tokens < 0 ||
				!refs.length
			)
				throw Error("Invalid settlement");
			const proof = JSON.stringify(refs);
			if (
				fee &&
				fee.stroops !== null &&
				(!Number.isSafeInteger(fee.stroops) || fee.stroops < 0)
			)
				throw Error("Invalid settlement");
			if (row.actual !== null) {
				if (
					row.actual !== actual ||
					proof !== row.proof ||
					tokens !== row.tokens ||
					(fee && (fee.payer !== row.fee_payer || fee.stroops !== row.fee))
				)
					throw Error("Conflicting replay");
				return;
			}
			const payment = this.submission(id);
			if (payment)
				this.db
					.prepare("DELETE FROM events WHERE line=? AND ref=?")
					.run(id, payment.signed);
			for (const ref of refs) this.record(id, ref);
			this.db
				.prepare(
					`UPDATE lines SET actual=?,proof=?,tokens=?,output=?,day=date('now')${fee ? ",fee_payer=?,fee=?" : ""} WHERE id=?`,
				)
				.run(
					actual,
					proof,
					tokens,
					JSON.stringify(output),
					...(fee ? [fee.payer, fee.stroops] : []),
					id,
				);
		});
	}
	credit(ref: string, amount: number) {
		return (
			this.db
				.prepare("INSERT OR IGNORE INTO income VALUES(?,?)")
				.run(ref, units.parse(amount)).changes === 1
		);
	}
	line(id: string) {
		return this.db.prepare("SELECT * FROM lines WHERE id=?").get(id);
	}
	show(id: string) {
		const job = this.db.prepare("SELECT * FROM jobs WHERE id=?").get(id) as
			| JobRow
			| undefined;
		const lines = this.db
			.prepare("SELECT * FROM lines WHERE job=?")
			.all(id) as LineRow[];
		return {
			...(job ?? ({} as JobRow)),
			asset: this.asset,
			lines: lines.map((row) => ({
				...row,
				output: JSON.parse(String(row.output)),
				refs: this.refs(String(row.id)),
			})),
		};
	}
	refs(id: string) {
		return this.db
			.prepare("SELECT ref FROM events WHERE line=? ORDER BY rowid")
			.all(id)
			.map((r) => String(r.ref));
	}
	stats(): LedgerStats {
		// A refunded hire has proofs even at zero cost. An abandoned line has none.
		const row = this.db
			.prepare(
				"SELECT coalesce(sum(actual),0) spend,coalesce(sum(tokens),0) tokens,count(actual) FILTER(WHERE actual>0 OR (kind NOT IN ('api','inference','specialist') AND proof<>'[]')) transactions,coalesce(sum(reserved) FILTER(WHERE actual IS NULL),0) pending,coalesce(sum(fee) FILTER(WHERE fee_payer='buyer'),0) fees,(SELECT coalesce(sum(amount),0) FROM income) income FROM lines",
			)
			.get() as Record<string, number> | undefined;
		return {
			asset: this.asset,
			spend: Number(row?.spend ?? 0),
			tokens: Number(row?.tokens ?? 0),
			transactions: Number(row?.transactions ?? 0),
			pending: Number(row?.pending ?? 0),
			fees: Number(row?.fees ?? 0),
			income: Number(row?.income ?? 0),
		};
	}
}
