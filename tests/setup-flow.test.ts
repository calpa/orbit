import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Asset, Networks, StrKey } from "@stellar/stellar-sdk";
import { expect, test, vi } from "vitest";
import type { closingFee } from "../packages/channel/index.ts";
import {
	CHANNEL_SOURCE_COMMIT,
	parseEnvFile,
	TESTNET_USDC_CONTRACT,
	TESTNET_USDC_ISSUER,
	TESTNET_XLM_CONTRACT,
} from "../packages/setup/index.ts";
import {
	CLOSE_RENT_RETRY_MINUTES,
	main,
	PROBE_DEPOSIT,
	type RunCommand,
	type SetupDependencies,
	setupTestnet,
	TESTNET_CHANNEL_MAX_FEE_STROOPS,
} from "../scripts/setup-testnet.ts";

const CONTRACT = "CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF";
// The channel deployed only to read the close fee.
const PROBE = StrKey.encodeContract(Buffer.alloc(32, 6));

const POLICY = StrKey.encodeContract(Buffer.alloc(32, 5));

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
	const feeCalls: Parameters<typeof closingFee>[] = [];
	const execute: RunCommand = async (command, args, _cwd, environment) => {
		events.push(`exec:${command}`);
		calls.push({ command, args, environment });
		if (command === "git" && args.includes("rev-parse"))
			return { stdout: `${CHANNEL_SOURCE_COMMIT}\n`, stderr: "" };
		if (command === "rustup")
			return { stdout: "aarch64-apple-darwin\nwasm32v1-none\n", stderr: "" };
		if (command === "stellar" && args[1] === "deploy")
			return {
				// The SpendPolicy, the payment channel, or the payment channel's probe.
				stdout: `deployed ${
					args.some((arg) => arg.endsWith("spend_policy.wasm"))
						? POLICY
						: args[args.indexOf("--amount") + 1] === String(PROBE_DEPOSIT)
							? PROBE
							: CONTRACT
				}\n`,
				stderr: "",
			};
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
		closingFee: async (...args) => {
			feeCalls.push(args);
			return closeFee;
		},
	};
	const run = (writer = writeFile) =>
		setupTestnet(
			{ output, db, deposit: 100, waitingPeriod: 20 },
			{ ...dependencies, writeFile: writer },
		);
	return {
		events,
		calls,
		feeCalls,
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
		expect(h.logs).toContain(
			`Closing the channel would now cost about 74508 stroops, within the close ceiling of ${TESTNET_CHANNEL_MAX_FEE_STROOPS}`,
		);
	} finally {
		await h.cleanup();
	}
});

test("the close is priced on a probe channel with a throwaway key, never on the payment channel", async () => {
	const h = await harness();
	try {
		await h.run();
		const published = h.writes.find((write) => write.path === h.output)?.text;
		expect(published).toBeDefined();
		const env = parseEnvFile(published ?? "");
		const after = (args: string[], flag: string) =>
			args[args.indexOf(flag) + 1];
		const deploys = h.calls.filter((call) =>
			call.args.includes("--commitment_key"),
		);
		expect(deploys).toHaveLength(2);
		const [payment, probe] = deploys.map((call) => call.args);
		// The same contract, token and accounts; two stroops and a key of its own.
		for (const flag of [
			"--wasm",
			"--token",
			"--from",
			"--to",
			"--refund_waiting_period",
		])
			expect(after(probe, flag)).toBe(after(payment, flag));
		expect(after(probe, "--amount")).toBe(String(PROBE_DEPOSIT));
		expect(after(probe, "--commitment_key")).not.toBe(
			after(payment, "--commitment_key"),
		);
		// The configuration keeps the payment channel and its key, not the probe.
		const paymentKey = Buffer.from(
			StrKey.decodeEd25519PublicKey(env.ORBIT_COMMITMENT_PUBLIC ?? ""),
		).toString("hex");
		expect(after(payment, "--commitment_key")).toBe(paymentKey);
		expect(after(probe, "--commitment_key")).not.toBe(paymentKey);
		expect(published).not.toContain(PROBE);
		// The fee was asked of the probe, with the probe's key and its deposit.
		expect(h.feeCalls).toHaveLength(1);
		const [priced, recipient, key, deposit] = h.feeCalls[0];
		expect(priced).toBe(PROBE);
		expect(recipient.publicKey()).toBe(env.ORBIT_PAY_TO);
		expect(deposit).toBe(PROBE_DEPOSIT);
		expect(Buffer.from(key.rawPublicKey()).toString("hex")).toBe(
			after(probe, "--commitment_key"),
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

test("default setup deploys SpendPolicy with the same caps and allowed addresses as the XLM configuration", async () => {
	const h = await harness();
	try {
		const { buyer, provider, channel, spendPolicy } = await h.run();
		const env = parseEnvFile(h.writes.at(-1)?.text ?? "");
		expect(spendPolicy).toBe(POLICY);
		expect(env.ORBIT_SPEND_POLICY).toBe(POLICY);
		expect(env.ORBIT_ASSET).toBe(TESTNET_XLM_CONTRACT);
		expect(env.ORBIT_PROVIDERS).toBe([provider, channel].join(","));
		expect(h.calls.some((c) => c.args[0] === "tx")).toBe(false);
		const commands = h.calls.map((c) => c.args);
		expect(commands).toContainEqual([
			"contract",
			"build",
			"--package",
			"spend-policy",
		]);
		const deploy = h.calls.find((c) =>
			c.args.some((arg) =>
				arg.endsWith("target/wasm32v1-none/release/spend_policy.wasm"),
			),
		);
		expect(deploy?.args.slice(0, 2)).toEqual(["contract", "deploy"]);
		expect(deploy?.args).not.toContain("--");
		const init = h.calls.find((c) => c.args[1] === "invoke");
		expect(init?.args).toEqual([
			"contract",
			"invoke",
			"--id",
			POLICY,
			"--network",
			"testnet",
			"--send",
			"yes",
			"--",
			"initialize",
			"--owner",
			buyer,
			"--transaction_cap",
			"10",
			"--daily_cap",
			"100",
			"--allowlist",
			JSON.stringify([provider, channel]),
		]);
		expect(deploy?.environment?.STELLAR_ACCOUNT === env.ORBIT_SECRET_KEY).toBe(
			true,
		);
		expect(init?.environment?.STELLAR_ACCOUNT === env.ORBIT_SECRET_KEY).toBe(
			true,
		);
	} finally {
		await h.cleanup();
	}
});

test("USDC CLI setup creates both trustlines and buys the buyer's USDC before channel deployment", async () => {
	const h = await harness();
	const log = vi.spyOn(console, "log").mockImplementation(() => {});
	try {
		expect(
			await main([...h.args, "--asset", "usdc", "--no-policy"], h.dependencies),
		).toBe(0);
		const env = parseEnvFile(h.writes.at(-1)?.text ?? "");
		expect(env.ORBIT_ASSET).toBe(TESTNET_USDC_CONTRACT);
		expect(
			new Asset("USDC", TESTNET_USDC_ISSUER).contractId(Networks.TESTNET),
		).toBe(TESTNET_USDC_CONTRACT);
		expect(env.ORBIT_SPEND_POLICY).toBeUndefined();
		const commands = h.calls.map((c) => c.args);
		expect(commands.flat()).not.toContain("spend-policy");
		expect(commands.flat()).not.toContain("initialize");
		// The payment channel and its probe; no SpendPolicy.
		expect(commands.filter((args) => args[1] === "deploy")).toHaveLength(2);
		const deploy = commands.find((args) => args.includes("--token")) ?? [];
		expect(deploy[deploy.indexOf("--token") + 1]).toBe(TESTNET_USDC_CONTRACT);
		const line = `USDC:${TESTNET_USDC_ISSUER}`;
		const trust = [
			"tx",
			"new",
			"change-trust",
			"--line",
			line,
			"--network",
			"testnet",
		];
		const tx = h.calls.filter((c) => c.args[0] === "tx");
		expect(tx.map((c) => c.args)).toEqual([
			trust,
			trust,
			[
				"tx",
				"new",
				"path-payment-strict-receive",
				"--send-asset",
				"native",
				"--send-max",
				"100000",
				"--destination",
				deploy[deploy.indexOf("--from") + 1],
				"--dest-asset",
				line,
				"--dest-amount",
				"10000",
				"--network",
				"testnet",
			],
		]);
		expect(h.calls.indexOf(tx[2])).toBeLessThan(
			commands.findIndex((args) => args.includes("--token")),
		);
		expect(tx[0].environment?.STELLAR_ACCOUNT === env.ORBIT_SECRET_KEY).toBe(
			true,
		);
		expect(
			tx[1].environment?.STELLAR_ACCOUNT === env.ORBIT_PROVIDER_SECRET,
		).toBe(true);
		expect(tx[2].environment?.STELLAR_ACCOUNT === env.ORBIT_SECRET_KEY).toBe(
			true,
		);
		expect(
			commands
				.flat()
				.some(
					(arg) =>
						arg === env.ORBIT_SECRET_KEY || arg === env.ORBIT_PROVIDER_SECRET,
				),
		).toBe(false);
	} finally {
		log.mockRestore();
		await h.cleanup();
	}
});

test.each([
	{ step: "buyer trustline", position: 1 },
	{ step: "provider trustline", position: 2 },
	{ step: "buyer path payment", position: 3 },
])("USDC setup aborts on failed $step", async ({ step, position }) => {
	const h = await harness();
	const execute = h.dependencies.execute as RunCommand;
	const error = vi.spyOn(console, "error").mockImplementation(() => {});
	let count = 0;
	try {
		const code = await main([...h.args, "--asset", "usdc"], {
			...h.dependencies,
			execute: async (command, args, cwd, env) => {
				if (args[0] === "tx" && ++count === position)
					throw Error("mock failure");
				return execute(command, args, cwd, env);
			},
		});
		expect(code).toBe(1);
		expect(error).toHaveBeenCalledWith(
			expect.stringContaining(`USDC ${step} failed`),
		);
		expect(h.calls.some((c) => c.args.includes("deploy"))).toBe(false);
		expect(h.writes.some((w) => w.path === h.output)).toBe(false);
	} finally {
		error.mockRestore();
		await h.cleanup();
	}
});

test("invalid asset fails before funding or writing configuration", async () => {
	const h = await harness();
	const error = vi.spyOn(console, "error").mockImplementation(() => {});
	try {
		expect(await main([...h.args, "--asset", "other"], h.dependencies)).toBe(1);
		expect(error).toHaveBeenCalledWith(
			expect.stringContaining("--asset must be xlm or usdc"),
		);
		expect(h.events).toEqual([]);
		expect(h.writes).toHaveLength(0);
	} finally {
		error.mockRestore();
		await h.cleanup();
	}
});

test("without a channel the policy allows only the provider and initialization must succeed", async () => {
	const h = await harness();
	const execute = h.dependencies.execute as RunCommand;
	const error = vi.spyOn(console, "error").mockImplementation(() => {});
	try {
		const code = await main([...h.args, "--no-channel"], {
			...h.dependencies,
			execute: async (command, args, cwd, env) => {
				if (args.includes("initialize")) {
					const config = parseEnvFile(h.writes[0].text);
					expect(args.at(-1)).toBe(JSON.stringify([config.ORBIT_PAY_TO]));
					throw Error("mock initialization failure");
				}
				return execute(command, args, cwd, env);
			},
		});
		expect(code).toBe(1);
		expect(error).toHaveBeenCalledWith(
			expect.stringContaining("mock initialization failure"),
		);
		expect(h.writes.some((w) => w.path === h.output)).toBe(false);
	} finally {
		error.mockRestore();
		await h.cleanup();
	}
});
