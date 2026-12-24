import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { afterEach, expect, test, vi } from "vitest";
import { cli } from "../apps/cli/index.ts";
import { listen, provider } from "../apps/providers/index.ts";
import { specialist } from "../apps/specialists/index.ts";
import type { monitorChannel } from "../packages/channel/monitor.ts";
import { watchChannels } from "../packages/channel/watch.ts";
import { Ledger } from "../packages/core/index.ts";
import { parse } from "../packages/schemas/index.ts";
import { doctor } from "../packages/sdk/doctor.ts";
import { config, Orbit } from "../packages/sdk/index.ts";
import { readRegistry } from "../packages/sdk/registry.ts";
import { writeReport } from "../packages/sdk/report.ts";

afterEach(() => vi.unstubAllEnvs());

function simOptions(extra: NodeJS.ProcessEnv = {}) {
	for (const [key, value] of Object.entries({
		ORBIT_DB: ":memory:",
		ORBIT_SIMULATE: "1",
		ORBIT_PROVIDERS: "provider",
		ORBIT_TX_CAP: "0.1",
		ORBIT_DAY_CAP: "1",
		...extra,
	}))
		vi.stubEnv(key, value);
	return config();
}

test("watchChannels normalizes channels forwards options and stops once", async () => {
	const calls: unknown[][] = [];
	const stops: number[] = [];
	const monitor = vi.fn(async (...args: unknown[]) => {
		calls.push(args);
		const index = calls.length;
		return () => {
			stops.push(index);
		};
	}) as unknown as typeof monitorChannel;
	const stop = await watchChannels(
		{} as Ledger,
		[" c1 ", "c2", "c1"],
		"signer",
		{
			rpcUrl: "rpc",
			maxFeeStroops: 42,
			log: () => {},
			monitor,
		},
	);
	expect(calls.map((call) => call[1])).toEqual(["c1", "c2"]);
	expect(calls[0]?.[3]).toBe("rpc");
	expect(calls[0]?.[5]).toMatchObject({ maxFeeStroops: 42 });
	stop();
	stop();
	expect(stops).toEqual([1, 2]);
});

test("watchChannels rejects an empty channel list and stops started monitors on failure", async () => {
	await expect(
		watchChannels({} as Ledger, [" ", ""], "signer", { log: () => {} }),
	).rejects.toThrow("ORBIT_CHANNEL");
	const stops: number[] = [];
	const monitor = vi
		.fn()
		.mockResolvedValueOnce(() => {
			stops.push(1);
		})
		.mockRejectedValueOnce(
			new Error("watch failed"),
		) as unknown as typeof monitorChannel;
	await expect(
		watchChannels({} as Ledger, ["c1", "c2"], "signer", {
			log: () => {},
			monitor,
		}),
	).rejects.toThrow("watch failed");
	expect(stops).toEqual([1]);
});

test("doctor reports healthy local ledger and flags bad node or policy", () => {
	const options = simOptions();
	const healthy = doctor(options, "24.24.0");
	expect(healthy.ok).toBe(true);
	expect(healthy.checks.find((check) => check.name === "schema")).toEqual({
		name: "schema",
		ok: true,
		detail: "version 4",
	});
	expect(healthy.environment).toMatchObject({
		simulation: true,
		database: ":memory:",
	});
	expect(doctor(options, "22.14.0").ok).toBe(false);
	const badPolicy = simOptions({ ORBIT_TX_CAP: "2", ORBIT_DAY_CAP: "1" });
	const result = doctor(badPolicy, "24.24.0");
	expect(result.ok).toBe(false);
	expect(result.checks.find((check) => check.name === "policy")?.ok).toBe(
		false,
	);
});

test("registry validates services and CLI filters by kind", async () => {
	const options = simOptions();
	const dir = await mkdtemp(join(tmpdir(), "orbit-registry-"));
	try {
		const path = join(dir, "services.json");
		await writeFile(
			path,
			JSON.stringify({
				services: [
					{
						name: "specialist",
						url: "http://127.0.0.1:4020/specialist",
						kind: "specialist",
					},
					{
						name: "api",
						url: "http://127.0.0.1:4020/api",
						kind: "api",
					},
				],
			}),
		);
		expect((await readRegistry(path)).services).toHaveLength(2);
		expect(
			await cli(["services", path, "--kind", "specialist"], new Orbit(options)),
		).toMatchObject({ path, services: [{ name: "specialist" }] });
		await writeFile(path, JSON.stringify({ services: [{ name: "bad" }] }));
		await expect(readRegistry(path)).rejects.toThrow();
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("provider exposes a paid specialist route", async () => {
	const options = simOptions();
	const server = listen(
		provider(
			options.ledger,
			Keypair.random().publicKey(),
			options.token,
			"http://127.0.0.1:9",
			1000,
		),
	);
	await once(server, "listening");
	try {
		const response = await fetch(
			`http://127.0.0.1:${(server.address() as AddressInfo).port}/specialist?task=review%20brief`,
		);
		expect(response.status).toBe(402);
		const challenge = await response.json();
		expect(challenge.accepts[0].amount).toBe("1");
	} finally {
		server.close();
	}
});

test("Orbit.run pays a configured external specialist endpoint", async () => {
	const recipient = Keypair.random().publicKey();
	const orbit = new Orbit(
		config({
			ORBIT_DB: ":memory:",
			ORBIT_SIMULATE: "1",
			ORBIT_PROVIDERS: recipient,
		}),
	);
	const backend = listen(async () =>
		Response.json({
			choices: [{ message: { content: "Hi" }, finish_reason: "length" }],
			usage: { completion_tokens: 1 },
		}),
	);
	await once(backend, "listening");
	const backendOrigin = `http://127.0.0.1:${(backend.address() as AddressInfo).port}`;
	const relay = async (op: string, payload: unknown) =>
		op === "verify"
			? {
					isValid:
						!!payload && typeof payload === "object" && "simulated" in payload,
				}
			: {
					network: "stellar:testnet",
					transaction: randomUUID(),
					success: true,
				};
	const server = listen(
		provider(
			orbit.options.ledger,
			recipient,
			orbit.options.token,
			backendOrigin,
			1000,
			relay,
			undefined,
			{ verifyReceipt: () => randomUUID() },
		),
	);
	await once(server, "listening");
	const specialistLedger = new Ledger(
		":memory:",
		{ transaction: 10, daily: 10, providers: ["specialist"], stop: false },
		`simulated:${orbit.options.token}`,
	);
	const specialistServer = listen(
		specialist(specialistLedger, recipient, orbit.options.token, {
			relay,
			verifyReceipt: () => randomUUID(),
		}),
	);
	await once(specialistServer, "listening");
	try {
		const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
		const specialistOrigin = `http://127.0.0.1:${(specialistServer.address() as AddressInfo).port}`;
		orbit.options.base = origin;
		orbit.options.specialistUrl = `${specialistOrigin}/specialist`;
		const job = await orbit.run("review this brief", parse("0.000001"));
		const lines = job.lines as unknown as {
			kind: string;
			output: unknown;
		}[];
		expect(lines.map((line) => line.kind)).toEqual([
			"inference",
			"api",
			"specialist",
		]);
		expect(lines[2]?.output).toMatchObject({
			specialist: "scripted",
			words: 3,
		});
	} finally {
		specialistServer.close();
		server.close();
		backend.close();
		specialistLedger.db.close();
		orbit.options.ledger.db.close();
	}
});

test("report writes escaped HTML and is reachable from the CLI", async () => {
	const options = simOptions();
	const job = options.ledger.job("<script>alert(1)</script>", 3);
	const line = options.ledger.reserve(job, "inference", "provider", 1);
	options.ledger.finish(line, 1, ["simulated:tx"], 1, { text: "ok" });
	const dir = await mkdtemp(join(tmpdir(), "orbit-report-"));
	try {
		const path = join(dir, "report.html");
		const result = await writeReport(options, path);
		expect(result).toMatchObject({ path, jobs: 1, lines: 1 });
		const html = await readFile(path, "utf8");
		expect(html).toContain("Orbit ledger report");
		expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
		expect(html).not.toContain("<script>alert(1)</script>");
		const cliResult = await cli(["report", "--out", path], new Orbit(options));
		expect(cliResult).toMatchObject({ path, jobs: 1, lines: 1 });
		expect(await cli(["doctor"], new Orbit(options))).toMatchObject({
			ok: true,
		});
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
