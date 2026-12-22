import { once } from "node:events";
import { afterEach, expect, test, vi } from "vitest";
import { demo } from "../apps/cli/demo.ts";
import { Ledger } from "../packages/core/index.ts";
import { encode, paywall } from "../packages/rails/index.ts";
import { parse, quote, XLM } from "../packages/schemas/index.ts";
import { config } from "../packages/sdk/index.ts";

afterEach(() => vi.unstubAllEnvs());
const make = () =>
	new Ledger(
		":memory:",
		{ transaction: 5, daily: 8, providers: ["p"], stop: false },
		XLM,
	);
test("a blank RPC setting falls back to the default Testnet endpoint", () => {
	const blank = config({ ORBIT_RPC_URL: "" });
	expect(blank.rpcUrl).toBeUndefined();
	expect(blank.client.serverURL.href).toBe(
		"https://soroban-testnet.stellar.org/",
	);
	const custom = config({ ORBIT_RPC_URL: "https://custom-rpc.example" });
	expect(custom.rpcUrl).toBe("https://custom-rpc.example");
	expect(custom.client.serverURL.href).toBe("https://custom-rpc.example/");
});

test("money is exact", () => {
	expect(parse("1.0000001")).toBe(10000001);
	for (const s of ["0", "0.00000001", "1e7", "-1", "9007199254740992"])
		expect(() => parse(s)).toThrow();
});
test("pending, paid, replay, conflict, refund and provider income", () => {
	const l = make(),
		job = l.job("a", 6);
	const id = l.reserve(job, "api", "p", 5);
	expect(l.stats()).toMatchObject({ pending: 5 });
	expect(() => l.reserve(job, "hire", "p", 2)).toThrow();
	expect(() => l.finish(id, 6, ["a"])).toThrow();
	l.finish(id, 4, ["a"], 2);
	l.finish(id, 4, ["a"], 2);
	expect(() => l.finish(id, 3, ["a"])).toThrow();
	const second = l.reserve(job, "hire", "p", 2);
	expect(() => l.finish(second, 2, ["a"])).toThrow();
	l.finish(second, 0, ["fund", "refund"]);
	expect(l.credit("a", 4)).toBe(true);
	expect(l.credit("a", 4)).toBe(false);
	expect(l.stats()).toMatchObject({
		spend: 4,
		tokens: 2,
		pending: 0,
		income: 4,
	});
});
test("transaction, provider, emergency and daily checks include pending reservations", () => {
	const l = make(),
		a = l.job("a", 9),
		b = l.job("b", 9);
	expect(() => l.reserve(a, "api", "p", 6)).toThrow();
	expect(() => l.reserve(a, "api", "q", 1)).toThrow();
	l.policy.stop = true;
	expect(() => l.reserve(a, "api", "p", 1)).toThrow();
	l.policy.stop = false;
	const id = l.reserve(a, "api", "p", 5);
	expect(() => l.reserve(b, "api", "p", 4)).toThrow();
	l.finish(id, 5, ["a"]);
	expect(() => l.reserve(b, "api", "p", 4)).toThrow();
	l.reserve(b, "api", "p", 3);
});
test("fake facilitator denies missing, invalid, unsettled and replayed requests", async () => {
	const l = make();
	const q = quote.parse({
		scheme: "exact",
		network: "stellar:testnet",
		asset: XLM,
		amount: "1",
		payTo: XLM,
		extra: { areFeesSponsored: true },
		maxTimeoutSeconds: 60,
	});
	const run = vi.fn(async () => Response.json({ ok: true }));
	const gate = (signed: boolean, valid = true, settled = true) =>
		paywall(
			new Request("http://localhost/api", {
				headers: signed ? { "payment-signature": encode({ accepted: q }) } : {},
			}),
			q,
			(...a) => l.credit(...a),
			run,
			async () => ({
				isValid: valid,
				success: settled,
				network: q.network,
				transaction: "a".repeat(64),
			}),
		);
	expect((await gate(false)).status).toBe(402);
	expect((await gate(true, false)).status).toBe(402);
	expect((await gate(true, true, false)).status).toBe(402);
	expect((await gate(true)).status).toBe(200);
	expect((await gate(true)).status).toBe(402);
	expect(run).toHaveBeenCalledTimes(1);
});
test("CLI drives HTTP fake model, paid API and scripted hire, cuts off generation", async () => {
	vi.stubEnv("ORBIT_DB", ":memory:");
	vi.stubEnv("ORBIT_SIMULATE", "1");
	vi.stubEnv("ORBIT_PROVIDERS", "scripted");
	const job = await demo([
		"run",
		"--task",
		"Hello",
		"--budget",
		"0.0000003",
		"--json",
	]);
	expect(job).toMatchObject({
		lines: [{ tokens: 1, actual: 1 }, { actual: 1 }, { actual: 1 }],
	});
	expect(await demo(["infer", "--budget", "0.0000002"])).toMatchObject({
		lines: [{ tokens: 1 }, { tokens: 1 }],
	});
	await expect(
		demo(["run", "--task", "hello", "--budget", "0.0000002"]),
	).rejects.toThrow(/Budget/);
});

test("channel price mismatch stops before signing or backend work", async () => {
	const { Keypair, StrKey } = await import("@stellar/stellar-sdk");
	const { channelServer, voucher } = await import(
		"../packages/channel/index.ts"
	);
	const { listen } = await import("../apps/providers/index.ts");
	const { url } = await import("../apps/cli/demo.ts");
	const l = make(),
		channel = StrKey.encodeContract(Buffer.alloc(32, 1)),
		key = Keypair.random();
	const gate = channelServer(
		l,
		channel,
		key.publicKey(),
		Keypair.random().secret(),
		Keypair.random().publicKey(),
	);
	const run = vi.fn(async () => Response.json({}));
	const s = listen((req) => gate(req, 2, run));
	await once(s, "listening");
	try {
		await expect(
			voucher(l, channel, key.secret(), 1, url(s), {}),
		).rejects.toThrow(/Unexpected MPP price/);
		expect(run).not.toHaveBeenCalled();
		expect(
			l.db.prepare("SELECT * FROM kv WHERE k LIKE '%client:%'").all(),
		).toHaveLength(0);
	} finally {
		s.close();
	}
});

test("cross-connection reservations cannot use the same remaining daily funds", async () => {
	const { mkdtempSync, rmSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const dir = mkdtempSync(join(tmpdir(), "orbit-test-")),
		path = join(dir, "jobs.sqlite");
	const a = new Ledger(path, make().policy, XLM),
		b = new Ledger(path, make().policy, XLM);
	try {
		const id = a.reserve(a.job("one", 5), "api", "p", 5);
		expect(() => b.reserve(b.job("two", 5), "api", "p", 4)).toThrow(/Budget/);
		a.finish(id, 1, ["proof"]);
		b.reserve(b.job("three", 5), "api", "p", 5);
		expect(a.stats()).toMatchObject({ spend: 1, pending: 5 });
	} finally {
		a.db.close();
		b.db.close();
		rmSync(dir, { recursive: true });
	}
});

test("serve requires a backend and rejects simulated ledgers", async () => {
	const { cli } = await import("../apps/cli/index.ts");
	vi.stubEnv("ORBIT_DB", ":memory:");
	vi.stubEnv("ORBIT_SIMULATE", "1");
	await expect(cli(["serve"])).rejects.toThrow(/backend/);
	await expect(
		cli(["serve", "--backend", "http://localhost/v1"]),
	).rejects.toThrow(/simulation/);
});

test("quotes require checksummed accounts or contracts and exact Testnet units", async () => {
	const { Keypair } = await import("@stellar/stellar-sdk");
	const account = Keypair.random().publicKey();
	const valid = {
		scheme: "exact",
		asset: XLM,
		network: "stellar:testnet",
		payTo: account,
		amount: "1",
		maxTimeoutSeconds: 60,
		extra: { areFeesSponsored: true },
	};
	expect(quote.parse(valid)).toEqual(valid);
	for (const patch of [
		{ payTo: account.slice(1) },
		{ payTo: account.slice(0, -1) + (account.endsWith("A") ? "B" : "A") },
		{ payTo: `${XLM.slice(0, -1)}A` },
		{ asset: account },
		{ network: "stellar:pubnet" },
		...["0", "1.2", "01", "9007199254740992"].map((amount) => ({ amount })),
	]) {
		expect(quote.safeParse({ ...valid, ...patch }).success).toBe(false);
	}
});

test("the keyless demo has a guided human-readable settlement summary", async () => {
	const { formatSimulatedJob } = await import("../apps/cli/demo.ts");
	const text = formatSimulatedJob({
		id: "job",
		task: "Review this brief",
		cap: 3,
		lines: [
			{
				id: "line",
				kind: "inference",
				reserved: 1,
				actual: 1,
				tokens: 1,
				refs: ["simulated:proof"],
			},
		],
	});
	expect(text).toContain("simulated; no keys");
	expect(text).toContain("reserved 1, spent 1");
	expect(text).toContain("not transaction hashes");
	expect(text).toContain("pnpm demo job show job");
});

test("demo job inspection and explicit JSON preserve the full saved result", async () => {
	const { printableDemoResult } = await import("../apps/cli/demo.ts");
	const job = {
		id: "job",
		task: "Review this brief",
		cap: 3,
		output: { answer: "saved specialist output" },
		lines: [
			{
				id: "line",
				kind: "inference",
				reserved: 1,
				actual: 1,
				tokens: 1,
				refs: ["simulated:proof"],
			},
		],
	};
	for (const args of [
		["job", "show", "job"],
		["run", "--json"],
	]) {
		const text = printableDemoResult(args, job);
		expect(text).toContain("saved specialist output");
		expect(text).not.toContain("Next inspection commands");
	}
	expect(printableDemoResult(["run"], job)).toContain(
		"Next inspection commands",
	);
});
