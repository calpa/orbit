import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "vitest";
import { CHANNEL_SOURCE_COMMIT } from "../packages/setup/index.ts";
import { type RunCommand, setupTestnet } from "../scripts/setup-testnet.ts";

const CONTRACT = "CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF";

type ExecCall = {
	command: string;
	args: string[];
	environment?: NodeJS.ProcessEnv;
};

async function harness() {
	const root = await mkdtemp(join(tmpdir(), "orbit-setup-flow-"));
	const cache = join(root, "cache");
	await mkdir(join(cache, ".git"), { recursive: true });
	const output = join(root, "testnet.env");
	const events: string[] = [];
	const calls: ExecCall[] = [];
	const writes: { path: string; text: string }[] = [];
	const execute: RunCommand = async (command, args, _cwd, environment) => {
		events.push(`exec:${command}`);
		calls.push({ command, args, environment });
		if (command === "git" && args.includes("rev-parse"))
			return { stdout: `${CHANNEL_SOURCE_COMMIT}\n`, stderr: "" };
		if (command === "rustup")
			return { stdout: "aarch64-apple-darwin\nwasm32v1-none\n", stderr: "" };
		if (command === "stellar" && args[1] === "deploy")
			return { stdout: `deployed ${CONTRACT}\n`, stderr: "" };
		return { stdout: "", stderr: "" };
	};
	const fetcher = (async (input: RequestInfo | URL) => {
		const url = String(input);
		events.push(
			url.includes("friendbot") ? "fetch:friendbot" : "fetch:horizon",
		);
		return new Response("ok");
	}) as typeof fetch;
	const writeFile = async (path: string, text: string) => {
		writes.push({ path, text });
	};
	const run = (writer = writeFile) =>
		setupTestnet(
			{
				output,
				db: join(root, "ledger.sqlite"),
				deposit: 100,
				waitingPeriod: 20,
			},
			{
				execute,
				fetcher,
				writeFile: writer,
				cache,
				environment: {},
				log: () => {},
			},
		);
	return {
		events,
		calls,
		writes,
		output,
		run,
		cleanup: () => rm(root, { recursive: true, force: true }),
	};
}

test("the pre-funding recovery file carries the voucher commitment keys", async () => {
	const h = await harness();
	try {
		await h.run();
		const initial = h.writes[0];
		expect(initial.path).toContain(".recovery-");
		expect(initial.text).toContain("export ORBIT_COMMITMENT_SECRET=S");
		expect(initial.text).toContain("export ORBIT_COMMITMENT_PUBLIC=G");
	} finally {
		await h.cleanup();
	}
});

test("the channel deployer secret reaches the CLI through process environment", async () => {
	const h = await harness();
	try {
		await h.run();
		const deploy = h.calls.find(
			(call) => call.command === "stellar" && call.args.includes("deploy"),
		);
		expect(deploy).toBeDefined();
		const published = h.writes.find((write) => write.path === h.output);
		expect(published).toBeDefined();
		const secret = published?.text.match(/export ORBIT_SECRET_KEY=(\S+)/)?.[1];
		expect(secret).toMatch(/^S[A-Z2-7]{20,}$/);
		expect(deploy?.environment?.STELLAR_ACCOUNT).toBe(secret);
	} finally {
		await h.cleanup();
	}
});

test("preflight checks run before any Friendbot funding", async () => {
	const h = await harness();
	try {
		await h.run();
		const stellar = h.events.indexOf("exec:stellar");
		const rustup = h.events.indexOf("exec:rustup");
		const funding = h.events.indexOf("fetch:friendbot");
		expect(stellar).toBeGreaterThanOrEqual(0);
		expect(rustup).toBeGreaterThanOrEqual(0);
		expect(funding).toBeGreaterThan(stellar);
		expect(funding).toBeGreaterThan(rustup);
	} finally {
		await h.cleanup();
	}
});

test("a failed publication keeps a recovery file with the deployed channel", async () => {
	const h = await harness();
	try {
		const failingWriter = async (path: string, text: string) => {
			h.writes.push({ path, text });
			if (path === h.output) throw Error("injected publication failure");
		};
		await expect(h.run(failingWriter)).rejects.toThrow(
			/Recovery configuration retained/,
		);
		const recoveryWrites = h.writes.filter((write) =>
			write.path.includes(".recovery-"),
		);
		const last = recoveryWrites.at(-1);
		expect(recoveryWrites.length).toBeGreaterThan(1);
		expect(last?.text).toContain(`export ORBIT_CHANNEL=${CONTRACT}`);
		expect(last?.text).toContain("export ORBIT_COMMITMENT_SECRET=S");
	} finally {
		await h.cleanup();
	}
});

test("the setup and demo command entrypoints print usage", async () => {
	const root = fileURLToPath(new URL("..", import.meta.url));
	const execute = promisify(execFile);
	for (const [script, usage] of [
		["scripts/setup-testnet.ts", "Usage: pnpm setup:testnet"],
		["scripts/demo-testnet.ts", "Usage: pnpm demo:testnet"],
	]) {
		const result = await execute(
			process.execPath,
			["--import", "tsx", script, "--help"],
			{ cwd: root },
		);
		expect(result.stdout).toContain(usage);
	}
}, 30000);
