import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import { StrKey } from "@stellar/stellar-sdk";
import { z } from "zod";

const address = z
	.string()
	.length(56)
	.refine(
		(s) => StrKey.isValidEd25519PublicKey(s) || StrKey.isValidContract(s),
		"expected a Stellar G or C address",
	);
const date = z.iso.date();
const receipts = z.array(
	z.object({
		day: date,
		provider: address,
		actual: z
			.string()
			.regex(/^[1-9]\d{0,19}$/)
			.transform(BigInt),
	}),
);

function cap(value: string | undefined) {
	const [whole, fraction = ""] = z
		.string()
		.regex(/^\d+(\.\d{1,7})?$/)
		.parse(value)
		.split(".");
	const amount = BigInt(whole + fraction.padEnd(7, "0"));
	if (amount < 1n || amount >= 1n << 64n)
		throw Error("cap outside positive u64 range");
	return amount;
}

// Read a single snapshot. A pending line cannot be silently treated as a zero.
export function fromLedger(path: string, day: string) {
	const db = new DatabaseSync(path, { readOnly: true });
	try {
		const query = db.prepare(
			"SELECT provider, actual FROM lines WHERE day = ? ORDER BY id",
		);
		query.setReadBigInts(true);
		return query
			.all(day)
			.filter(({ actual }) => actual !== 0n)
			.map(({ provider, actual }) => {
				if (typeof actual !== "bigint")
					throw Error("pending or invalid ledger amount");
				return { day, provider, actual: actual.toString() };
			});
	} finally {
		db.close();
	}
}

function hash(...parts: Buffer[]) {
	return createHash("keccak-256").update(Buffer.concat(parts)).digest();
}

function halves(digest: Buffer) {
	return [digest.subarray(0, 16), digest.subarray(16)].map(
		(part) => `0x${part.toString("hex")}`,
	);
}

export function proverInputs(
	input: unknown,
	policy: {
		day?: string;
		providers?: string;
		txCap?: string;
		dayCap?: string;
	},
	salt = randomBytes(32),
) {
	const day = date.parse(policy.day);
	const txCap = cap(policy.txCap);
	const dayCap = cap(policy.dayCap);
	if (dayCap < txCap) throw Error("day cap below transaction cap");
	const allowed = z
		.array(address)
		.length(4)
		.parse(policy.providers?.split(",").map((s) => s.trim()));
	if (new Set(allowed).size !== 4) throw Error("duplicate allowlist address");
	const lines = receipts.parse(input).filter((line) => line.day === day);
	if (lines.length !== 4)
		throw Error("expected exactly four positive settled payments for the day");
	const amounts = lines.map((line) => line.actual);
	if (amounts.some((n) => n > txCap)) throw Error("transaction cap exceeded");
	if (amounts.reduce((sum, n) => sum + n, 0n) > dayCap)
		throw Error("daily cap exceeded");
	const indices = lines.map((line) => allowed.indexOf(line.provider));
	if (indices.includes(-1)) throw Error("provider outside allowlist");
	if (salt.length !== 32) throw Error("expected 32-byte salt");

	const addresses = allowed.map((s) => Buffer.from(s, "ascii"));
	const [a, b, c, d] = addresses.map((bytes) => hash(bytes));
	const root = hash(hash(a, b), hash(c, d));
	const encoded = amounts.map((n) => {
		const bytes = Buffer.alloc(8);
		bytes.writeBigUInt64BE(n);
		return bytes;
	});
	const commitment = hash(
		...encoded,
		...indices.map((i) => addresses[i]),
		salt,
	);
	const fields = {
		tx_cap: String(txCap),
		day_cap: String(dayCap),
		allowlist_root: halves(root),
		receipts_commitment: halves(commitment),
		amounts: amounts.map(String),
		allowlist: addresses.map((bytes) => [...bytes]),
		indices,
		salt: [...salt],
	};
	return Object.entries(fields)
		.map(([key, value]) => `${key} = ${JSON.stringify(value)}\n`)
		.join("");
}

if (import.meta.main) {
	const { values } = parseArgs({
		options: {
			day: { type: "string" },
			receipts: { type: "string" },
			db: { type: "string" },
			providers: { type: "string" },
			"tx-cap": { type: "string" },
			"day-cap": { type: "string" },
		},
	});
	const day = date.parse(values.day);
	const db = values.db ?? process.env.ORBIT_DB;
	if (values.receipts && values.db) throw Error("choose --db or --receipts");
	let input: unknown;
	if (values.receipts)
		input = JSON.parse(readFileSync(values.receipts, "utf8"));
	else if (db) input = fromLedger(db, day);
	else throw Error("provide --receipts, --db or ORBIT_DB");
	process.stdout.write(
		proverInputs(input, {
			day,
			providers: values.providers ?? process.env.ORBIT_PROVIDERS,
			txCap: values["tx-cap"] ?? process.env.ORBIT_TX_CAP,
			dayCap: values["day-cap"] ?? process.env.ORBIT_DAY_CAP,
		}),
	);
}
