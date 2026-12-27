import { expect, onTestFinished, test, vi } from "vitest";
import { connectTestClient } from "../packages/mcp/testing.ts";
import { XLM } from "../packages/schemas/index.ts";
import { config, Orbit } from "../packages/sdk/index.ts";

async function session(extra: NodeJS.ProcessEnv = {}) {
	const orbit = new Orbit(
		config({
			ORBIT_SIMULATE: "1",
			ORBIT_DB: ":memory:",
			ORBIT_ASSET: XLM,
			ORBIT_PROVIDERS: "recipient",
			...extra,
		}),
	);
	const client = await connectTestClient(orbit);
	const ledger = orbit.options.ledger;
	onTestFinished(async () => {
		await client.close();
		ledger.db.close();
	});
	const call = (name: string, args: Record<string, unknown> = {}) =>
		client.callTool({ name, arguments: args });
	async function read(name: string, args?: Record<string, unknown>) {
		const result = await call(name, args);
		expect(result.isError).toBeFalsy();
		if (!Array.isArray(result.content)) throw Error("Expected MCP content");
		const [part] = result.content;
		if (part.type !== "text") throw Error("Expected JSON text");
		return JSON.parse(part.text);
	}
	return { client, orbit, ledger, call, read };
}

test("MCP advertises eight tools and reports simulated stats and local caps", async () => {
	const { client, ledger, read } = await session();
	expect(client.getServerVersion()).toMatchObject({
		name: "orbit",
		version: "0.1.0",
	});
	expect(
		(await client.listTools()).tools.map((tool) => tool.name).sort(),
	).toEqual([
		"orbit_audit_export",
		"orbit_audit_verify",
		"orbit_infer",
		"orbit_pay",
		"orbit_policy",
		"orbit_receipt",
		"orbit_run",
		"orbit_stats",
	]);
	expect(await read("orbit_stats")).toEqual({
		stats: ledger.stats(),
		policy: ledger.policy,
		asset: XLM,
		simulated: true,
	});
	expect(await read("orbit_policy")).toEqual({
		...ledger.policy,
		asset: XLM,
		spendPolicyConfigured: false,
	});
});

test("MCP exports a snapshot and verifies untrusted JSON locally", async () => {
	const { ledger, read } = await session();
	ledger.credit("simulated:income", 5);
	const bundle = await read("orbit_audit_export");
	expect(bundle.counts.income).toBe(1);
	expect(await read("orbit_audit_verify", { bundle })).toEqual({
		ok: true,
		entries: 1,
		head: bundle.head,
		errors: [],
	});
	bundle.entries[0].data.amount++;
	expect((await read("orbit_audit_verify", { bundle })).ok).toBe(false);
	expect((await read("orbit_audit_verify", { bundle: {} })).ok).toBe(false);
});

test("MCP rejects unknown receipts and invalid tool arguments before spending", async () => {
	const { orbit, call, ledger } = await session();
	const pay = vi.spyOn(orbit, "pay").mockResolvedValue(undefined);
	expect(await call("orbit_receipt", { id: "missing" })).toMatchObject({
		isError: true,
		content: [{ type: "text", text: "Error: Unknown receipt" }],
	});
	for (const args of [
		{ url: "invalid", max_cost: "1" },
		{ url: "file:///dev/null", max_cost: "1" },
		{ url: "https://example.invalid", max_cost: "0" },
		{ url: "https://example.invalid", max_cost: "1.00000001" },
		{ url: "https://example.invalid", max_cost: 1 },
	])
		expect((await call("orbit_pay", args)).isError).toBe(true);
	expect(pay).not.toHaveBeenCalled();
	expect(ledger.db.prepare("SELECT count(*) n FROM jobs").get()?.n).toBe(0);
	expect((await call("orbit_run", { task: "", budget: "1" })).isError).toBe(
		true,
	);
});

test("MCP forwards decimal budgets and reports the SDK job and simulated receipt", async () => {
	const { orbit, ledger, read } = await session();
	const url = "https://example.invalid/api";
	const pay = vi.spyOn(orbit, "pay").mockImplementation(async (job) => {
		const id = ledger.reserve(job, "api", "recipient", 3);
		ledger.finish(id, 3, ["simulated:payment"]);
		return { amount: 3, output: null };
	});
	const job = await read("orbit_pay", { url, max_cost: "0.0000004" });
	expect(pay).toHaveBeenCalledWith(job.id, url);
	expect(job).toMatchObject({ task: url, cap: 4, lines: [{ actual: 3 }] });
	expect(await read("orbit_receipt", { id: job.lines[0].id })).toMatchObject({
		proofs: [{ ref: "simulated:payment", status: "simulated" }],
	});
	const run = vi.spyOn(orbit, "run").mockResolvedValue(job);
	const infer = vi.spyOn(orbit, "infer").mockResolvedValue(job);
	const input = { task: "test", budget: "0.002" };
	expect(await read("orbit_run", input)).toEqual(job);
	expect(run).toHaveBeenCalledWith("test", 20000);
	expect(await read("orbit_infer", input)).toEqual(job);
	expect(infer).toHaveBeenCalledWith("test", 20000, expect.any(Function));
});

test("MCP withholds sensitive error messages and provider output", async () => {
	const marker = "mock-credential-marker";
	const { orbit, ledger, call } = await session({ ORBIT_BACKEND_KEY: marker });
	const run = vi.spyOn(orbit, "run");
	const args = { task: "test", budget: "1" };
	run
		.mockRejectedValueOnce(Error("Set ORBIT_SECRET_KEY"))
		.mockRejectedValueOnce(Error(`simulated failure ${marker}`))
		.mockResolvedValueOnce(ledger.show(ledger.job(marker, 1)));
	for (let i = 0; i < 3; i++) {
		const result = await call("orbit_run", args);
		expect(result.isError).toBe(true);
		expect(JSON.stringify(result)).not.toContain(marker);
		expect(JSON.stringify(result)).not.toContain("ORBIT_SECRET_KEY");
	}
});
