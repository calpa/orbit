import { expect, test } from "vitest";
import { Ledger } from "../packages/core/index.ts";
import { XLM } from "../packages/schemas/index.ts";

function seeded(seed: number) {
	let state = seed >>> 0;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 2 ** 32;
	};
}

function ledger() {
	return new Ledger(
		":memory:",
		{ transaction: 10, daily: 25, providers: ["p"], stop: false },
		`simulated:${XLM}`,
	);
}

test("randomized reservations preserve policy totals and idempotent settlements", () => {
	const next = seeded(0x0b17);
	const book = ledger();
	const jobs = Array.from({ length: 4 }, (_, index) =>
		book.job(`job-${index}`, 18),
	);
	const open: { id: string; amount: number }[] = [];
	let expectedSpend = 0;
	let settledPositive = 0;
	for (let step = 0; step < 80; step++) {
		if (open.length && next() < 0.55) {
			const index = Math.floor(next() * open.length);
			const [line] = open.splice(index, 1);
			if (!line) throw Error("missing open line");
			const actual = Math.floor(next() * (line.amount + 1));
			const ref = `simulated:${step}`;
			book.finish(line.id, actual, [ref]);
			book.finish(line.id, actual, [ref]);
			expect(() => book.finish(line.id, actual, [`other:${step}`])).toThrow(
				"Conflicting replay",
			);
			expectedSpend += actual;
			if (actual > 0) settledPositive++;
		} else {
			const job = jobs[Math.floor(next() * jobs.length)];
			if (!job) throw Error("missing job");
			const amount = 1 + Math.floor(next() * 12);
			try {
				open.push({ id: book.reserve(job, "api", "p", amount), amount });
			} catch (error) {
				expect(String(error)).toMatch(
					/Payment denied by policy|Budget exceeded/,
				);
			}
		}
		const stats = book.stats();
		const rows = book.db.prepare("SELECT actual,reserved FROM lines").all() as {
			actual: number | null;
			reserved: number;
		}[];
		expect(stats.pending).toBe(
			rows
				.filter((row) => row.actual === null)
				.reduce((sum, row) => sum + Number(row.reserved), 0),
		);
		expect(stats.spend).toBe(
			rows
				.filter((row) => row.actual !== null)
				.reduce((sum, row) => sum + Number(row.actual), 0),
		);
		expect(
			rows.every(
				(row) =>
					row.actual === null ||
					(Number(row.actual) >= 0 &&
						Number(row.actual) <= Number(row.reserved)),
			),
		).toBe(true);
		expect(stats.pending).toBeLessThanOrEqual(25);
	}
	for (const line of open) book.abandon(line.id, undefined);
	const final = book.stats();
	expect(final.pending).toBe(0);
	expect(final.spend).toBe(expectedSpend);
	expect(final.spend).toBeLessThanOrEqual(25);
	expect(final.transactions).toBe(settledPositive);
	book.db.close();
});

test("invalid settlements and duplicate proofs leave totals unchanged", () => {
	const book = ledger();
	const job = book.job("a", 10);
	const first = book.reserve(job, "api", "p", 5);
	const second = book.reserve(job, "api", "p", 5);
	const before = book.stats();
	expect(() => book.finish(first, 6, ["proof"])).toThrow("Invalid settlement");
	expect(() => book.finish(first, 5, ["proof"], -1)).toThrow(
		"Invalid settlement",
	);
	expect(book.stats()).toEqual(before);
	book.finish(first, 5, ["proof"]);
	expect(() => book.finish(second, 5, ["proof"])).toThrow("Duplicate proof");
	expect(book.stats()).toMatchObject({ spend: 5, pending: 5 });
	book.db.close();
});
