import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test, vi } from "vitest";
import { CHANNEL_SOURCE_COMMIT } from "../packages/setup/index.ts";
import {
	CLOSE_RENT_RETRY_MINUTES,
	main,
	type RunCommand,
	type SetupDependencies,
	setupTestnet,
	TESTNET_CHANNEL_MAX_FEE_STROOPS,
} from "../scripts/setup-testnet.ts";

const CONTRACT = "CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF";

type ExecCall = {
	command: string;
	args: string[];
	environment?: NodeJS.ProcessEnv;
};

// `closeFee` is what closing the channel would cost now, in stroops.
async function harness(closeFee = 74_508) {
	const root = await mkdtemp(join(tmpdir(), "orbit-setup-flow-"));
	const cache = join(root, "cache");
	await mkdir(join(cache, ".git"), { recursive: true });
	const output = join(root, "testnet.env");
	const db = join(root, "ledger.sqlite");
	const logs: string[] = [];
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
	const dependencies: SetupDependencies = {
		execute,
		fetcher,
		writeFile,
		cache,
		environment: {},
		log: (message) => logs.push(message),
		closingFee: async () => closeFee,
	};
	const run = (writer = writeFile) =>
		setupTestnet(
			{ output, db, deposit: 100, waitingPeriod: 20 },
			{ ...dependencies, writeFile: writer },
		);
	return {
		events,
		calls,
		writes,
		logs,
		output,
		run,
		// The command's own arguments and dependencies, for `main`.
		args: ["--output", output, "--db", db],
		dependencies,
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

test("the guided Testnet configuration raises the close ceiling", async () => {
	const h = await harness();
	try {
		await h.run();
		const published = h.writes.find((write) => write.path === h.output);
		expect(TESTNET_CHANNEL_MAX_FEE_STROOPS).toBe(50_000_000);
		expect(published?.text).toContain(
			`export ORBIT_CHANNEL_MAX_FEE_STROOPS=${TESTNET_CHANNEL_MAX_FEE_STROOPS}`,
		);
		// The close was priced right after the channel was deployed.
		expect(h.logs.at(-1)).toBe(
			`Closing the channel would now cost about 74508 stroops, within the close ceiling of ${TESTNET_CHANNEL_MAX_FEE_STROOPS}`,
		);
	} finally {
		await h.cleanup();
	}
});

test("a close above the ceiling stops setup with exit code 1 and three numbers", async () => {
	const said = vi.spyOn(console, "error").mockImplementation(() => {});
	const printed = vi.spyOn(console, "log").mockImplementation(() => {});
	const h = await harness(62_000_000);
	try {
		expect(await main(h.args, h.dependencies)).toBe(1);
		const message = said.mock.calls.map(([line]) => String(line)).join("\n");
		// What a close costs now, the ceiling, and how long to wait.
		expect(message).toContain("62000000");
		expect(message).toContain("50000000");
		expect(message).toContain(`Wait ${CLOSE_RENT_RETRY_MINUTES} minutes`);
		expect(message).toContain("--channel-max-fee");
		// Nothing was published, and the recovery file keeps the channel.
		expect(h.writes.filter((write) => write.path === h.output)).toEqual([]);
		const recovery = h.writes
			.filter((write) => write.path.includes(".recovery-"))
			.at(-1);
		expect(recovery?.text).toContain(`export ORBIT_CHANNEL=${CONTRACT}`);
		// Raised past the fee, the same rent passes and the raised value is written.
		expect(
			await main([...h.args, "--channel-max-fee", "100000000"], h.dependencies),
		).toBe(0);
		const published = h.writes.find((write) => write.path === h.output);
		expect(published?.text).toContain(
			"export ORBIT_CHANNEL_MAX_FEE_STROOPS=100000000",
		);
	} finally {
		said.mockRestore();
		printed.mockRestore();
		await h.cleanup();
	}
});

test("the close measured on 2026-12-23 passes the guided ceiling", async () => {
	const printed = vi.spyOn(console, "log").mockImplementation(() => {});
	// 47417639 stroops was Testnet's rent for one close at its peak.
	const h = await harness(47_417_639);
	try {
		expect(await main(h.args, h.dependencies)).toBe(0);
		expect(h.writes.find((write) => write.path === h.output)).toBeDefined();
	} finally {
		printed.mockRestore();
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
