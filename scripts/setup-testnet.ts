import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { lstat, mkdir, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { closingFee } from "../packages/channel/index.ts";
import { parse as parseAmount } from "../packages/schemas/index.ts";
import {
	assertSecretOutputOutside,
	CHANNEL_SOURCE_COMMIT,
	defaultDbPath,
	defaultEnvPath,
	entrypoint,
	expandHome,
	redactSecrets,
	renderEnv,
	shellQuote,
	TESTNET_ESCROW_CONTRACT,
	TESTNET_USDC_CONTRACT,
	TESTNET_USDC_ISSUER,
	TESTNET_XLM_CONTRACT,
	writeSecretFile,
} from "../packages/setup/index.ts";

const execFileAsync = promisify(execFile);
const CHANNEL_REPOSITORY =
	"https://github.com/stellar-experimental/one-way-channel.git";
// The close ceiling of the guided Testnet configuration, 5 XLM. On 2026-12-23
// Testnet's rent put one close at 4.74 XLM. Every other configuration keeps the
// pinned MPP build's own default, 1 XLM.
export const TESTNET_CHANNEL_MAX_FEE_STROOPS = 50_000_000;
// How long to wait before running setup again when Testnet's rent puts a close
// above the ceiling. Rent moved back within hours that night; it moves again.
export const CLOSE_RENT_RETRY_MINUTES = 15;
// What the probe channel holds, in stroops: one to pay out and one to refund
// in the simulated close, the path a close of the payment channel takes.
export const PROBE_DEPOSIT = 2;

export type CommandResult = { stdout: string; stderr: string };
export type RunCommand = (
	command: string,
	args: string[],
	cwd?: string,
	environment?: NodeJS.ProcessEnv,
) => Promise<CommandResult>;
export type Fetcher = typeof fetch;
export type SecretWriter = (path: string, text: string) => Promise<void>;

export type SetupOptions = {
	asset?: "xlm" | "usdc";
	policy?: boolean;
	output?: string;
	db?: string;
	deposit?: number;
	waitingPeriod?: number;
	includeChannel?: boolean;
	force?: boolean;
	channelMaxFee?: number;
};

export type SetupDependencies = {
	execute?: RunCommand;
	fetcher?: Fetcher;
	writeFile?: SecretWriter;
	cache?: string;
	environment?: NodeJS.ProcessEnv;
	log?: (message: string) => void;
	closingFee?: typeof closingFee;
};

export type SetupResult = {
	buyer: string;
	provider: string;
	channel?: string;
	spendPolicy?: string;
	database: string;
	output: string;
};

function usage() {
	return [
		"Usage: pnpm setup:testnet [--asset xlm|usdc] [--no-policy] [--output PATH] [--db PATH] [--no-channel] [--channel-max-fee STROOPS] [--force]",
		"Creates fresh throwaway Testnet keys, funds them with Friendbot,",
		"deploys SpendPolicy and a one-way MPP channel by default plus a two-stroop",
		"probe channel to price its close, and writes mode-0600 configuration outside",
		"this repository. Secrets are never printed.",
	].join("\n");
}

function positiveInteger(value: string, name: string) {
	const number = Number(value);
	if (!Number.isSafeInteger(number) || number <= 0)
		throw Error(`${name} must be a positive integer`);
	return number;
}

async function run(
	command: string,
	args: string[],
	cwd?: string,
	secrets: readonly string[] = [],
	environment: NodeJS.ProcessEnv = {},
): Promise<CommandResult> {
	try {
		const result = await execFileAsync(command, args, {
			cwd,
			env: { ...process.env, ...environment },
			maxBuffer: 16 * 1024 * 1024,
		});
		return { stdout: result.stdout, stderr: result.stderr };
	} catch (error) {
		const failed = error as {
			message?: string;
			stdout?: string;
			stderr?: string;
		};
		const detail = [failed.message, failed.stdout, failed.stderr]
			.filter(Boolean)
			.join("\n");
		throw Error(redactSecrets(detail, secrets));
	}
}

async function waitForAccount(publicKey: string, fetcher: Fetcher) {
	const horizon = `https://horizon-testnet.stellar.org/accounts/${publicKey}`;
	for (let attempt = 0; attempt < 30; attempt++) {
		const response = await fetcher(horizon);
		if (response.ok) return;
		if (response.status !== 404)
			throw Error(`Horizon returned ${response.status}`);
		await new Promise((resolve) => setTimeout(resolve, 1000));
	}
	throw Error("Timed out waiting for the Friendbot-funded account");
}

async function fundWithFriendbot(publicKey: string, fetcher: Fetcher) {
	const response = await fetcher(
		`https://friendbot.stellar.org/?addr=${publicKey}`,
	);
	if (!response.ok)
		throw Error(`Friendbot returned ${response.status} for a fresh account`);
	await waitForAccount(publicKey, fetcher);
}

function cacheDirectory(environment: NodeJS.ProcessEnv = process.env) {
	const cache = environment.XDG_CACHE_HOME || join(homedir(), ".cache");
	return join(cache, "orbit", `one-way-channel-${CHANNEL_SOURCE_COMMIT}`);
}

async function ensureChannelSource(directory: string, execute: RunCommand) {
	const head = join(directory, ".git");
	if (existsSync(head)) {
		const current = await execute("git", [
			"-C",
			directory,
			"rev-parse",
			"HEAD",
		]);
		if (current.stdout.trim() === CHANNEL_SOURCE_COMMIT) return;
		throw Error(
			`Cached one-way-channel checkout is not ${CHANNEL_SOURCE_COMMIT}; move it aside and retry`,
		);
	}
	if (existsSync(directory))
		throw Error(`Channel cache exists but is not a git checkout: ${directory}`);
	await mkdir(directory, { recursive: true });
	await execute("git", ["init"], directory);
	await execute(
		"git",
		["remote", "add", "origin", CHANNEL_REPOSITORY],
		directory,
	);
	await execute(
		"git",
		["fetch", "--depth", "1", "origin", CHANNEL_SOURCE_COMMIT],
		directory,
	);
	await execute("git", ["checkout", "--detach", "FETCH_HEAD"], directory);
}

async function preflight(execute: RunCommand, buildsContract: boolean) {
	try {
		await execute("stellar", ["--version"]);
	} catch {
		throw Error("Install stellar-cli 30.1 for USDC or contract setup.");
	}
	if (!buildsContract) return;
	try {
		const targets = await execute("rustup", ["target", "list", "--installed"]);
		if (!targets.stdout.split(/\s+/).includes("wasm32v1-none"))
			throw Error("missing target");
	} catch {
		throw Error(
			"Rust with the wasm32v1-none target is required for contract setup. Run rustup target add wasm32v1-none. This check inspects the toolchain rustup selects; RUSTUP_TOOLCHAIN changes which toolchain that is.",
		);
	}
}

function contractIdFrom(output: string) {
	for (const candidate of output.match(/\bC[A-Z2-7]{55}\b/g) ?? [])
		if (StrKey.isValidContract(candidate)) return candidate;
	throw Error(`No valid contract id in stellar deploy output: ${output}`);
}

function stellarAccount(account: Keypair) {
	return { STELLAR_ACCOUNT: account.secret(), STELLAR_NO_CACHE: "true" };
}

async function fundUsdc(
	buyer: Keypair,
	provider: Keypair,
	execute: RunCommand,
) {
	const asset = `USDC:${TESTNET_USDC_ISSUER}`;
	const submit = async (account: Keypair, step: string, args: string[]) => {
		try {
			await execute(
				"stellar",
				["tx", "new", ...args, "--network", "testnet"],
				undefined,
				stellarAccount(account),
			);
		} catch (error) {
			throw Error(
				`USDC ${step} failed: ${error instanceof Error ? error.message : error}`,
			);
		}
	};
	await submit(buyer, "buyer trustline", ["change-trust", "--line", asset]);
	await submit(provider, "provider trustline", [
		"change-trust",
		"--line",
		asset,
	]);
	await submit(buyer, "buyer path payment", [
		"path-payment-strict-receive",
		"--send-asset",
		"native",
		"--send-max",
		"100000",
		"--destination",
		buyer.publicKey(),
		"--dest-asset",
		asset,
		"--dest-amount",
		"10000",
	]);
}

async function deployPolicy(
	buyer: Keypair,
	config: {
		ORBIT_TX_CAP: string;
		ORBIT_DAY_CAP: string;
		ORBIT_PROVIDERS: string;
	},
	repository: string,
	execute: RunCommand,
) {
	await execute(
		"stellar",
		["contract", "build", "--package", "spend-policy"],
		repository,
	);
	const wasm = join(
		repository,
		"target/wasm32v1-none/release/spend_policy.wasm",
	);
	const signer = stellarAccount(buyer);
	const deployed = await execute(
		"stellar",
		["contract", "deploy", "--quiet", "--wasm", wasm, "--network", "testnet"],
		repository,
		signer,
	);
	const id = contractIdFrom(deployed.stdout);
	await execute(
		"stellar",
		[
			"contract",
			"invoke",
			"--id",
			id,
			"--network",
			"testnet",
			"--send",
			"yes",
			"--",
			"initialize",
			"--owner",
			buyer.publicKey(),
			"--transaction_cap",
			String(parseAmount(config.ORBIT_TX_CAP)),
			"--daily_cap",
			String(parseAmount(config.ORBIT_DAY_CAP)),
			"--allowlist",
			JSON.stringify(config.ORBIT_PROVIDERS.split(",")),
		],
		repository,
		signer,
	);
	return id;
}

// Builds the pinned one-way channel contract once. Every channel this run
// deploys comes from that build.
async function buildChannel(execute: RunCommand, cache?: string) {
	const directory = cache ?? cacheDirectory();
	await ensureChannelSource(directory, execute);
	console.log("Building the pinned one-way channel contract");
	await execute(
		"stellar",
		["contract", "build", "--package", "channel"],
		directory,
	);
	return {
		directory,
		wasm: join(directory, "target/wasm32v1-none/release/channel.wasm"),
	};
}

async function deployChannel(
	build: { directory: string; wasm: string },
	buyer: Keypair,
	provider: Keypair,
	commitment: Keypair,
	token: string,
	deposit: number,
	waitingPeriod: number,
	execute: RunCommand,
) {
	const result = await execute(
		"stellar",
		[
			"contract",
			"deploy",
			"--quiet",
			"--wasm",
			build.wasm,
			"--network",
			"testnet",
			"--",
			"--token",
			token,
			"--from",
			buyer.publicKey(),
			"--commitment_key",
			Buffer.from(commitment.rawPublicKey()).toString("hex"),
			"--to",
			provider.publicKey(),
			"--amount",
			String(deposit),
			"--refund_waiting_period",
			String(waitingPeriod),
		],
		build.directory,
		stellarAccount(buyer),
	);
	return contractIdFrom(result.stdout);
}

async function fileIsDirectory(path: string) {
	const info = await lstat(path).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT") return undefined;
		throw error;
	});
	return info?.isDirectory() ?? false;
}

function parseAsset(value = "xlm") {
	if (value !== "xlm" && value !== "usdc")
		throw Error("--asset must be xlm or usdc");
	return value;
}

export async function setupTestnet(
	options: SetupOptions = {},
	dependencies: SetupDependencies = {},
): Promise<SetupResult> {
	const usdc = parseAsset(options.asset) === "usdc";
	const token = usdc ? TESTNET_USDC_CONTRACT : TESTNET_XLM_CONTRACT;
	const includePolicy = options.policy ?? true;
	const environment = dependencies.environment ?? process.env;
	const log = dependencies.log ?? ((message: string) => console.log(message));
	const fetcher = dependencies.fetcher ?? fetch;
	const writer = dependencies.writeFile ?? writeSecretFile;
	const output = resolve(
		expandHome(options.output ?? defaultEnvPath(environment)),
	);
	const dbPath = options.db ? resolve(expandHome(options.db)) : undefined;
	await mkdir(dirname(output), { recursive: true, mode: 0o700 });
	const repository = fileURLToPath(new URL("..", import.meta.url));
	await assertSecretOutputOutside(output, repository);
	if (existsSync(output) && !options.force)
		throw Error(
			`Configuration already exists: ${output}. Use --force to replace it.`,
		);
	const deposit = options.deposit ?? 100;
	const waitingPeriod = options.waitingPeriod ?? 20;
	const channelMaxFee =
		options.channelMaxFee ?? TESTNET_CHANNEL_MAX_FEE_STROOPS;
	const buyer = Keypair.random();
	const provider = Keypair.random();
	const commitment = Keypair.random();
	// The probe channel's key. It is thrown away with the run, and it is the
	// only key that signs a commitment the RPC reads to price the close.
	const probeCommitment = Keypair.random();
	const database =
		dbPath ?? defaultDbPath(environment, undefined, buyer.publicKey());
	if (await fileIsDirectory(database))
		throw Error(`Ledger output is a directory: ${database}`);
	await mkdir(dirname(database), { recursive: true });
	const mppSecret = randomBytes(32).toString("hex");
	let spendPolicy: string | undefined;
	const configuration = (channel?: string) => ({
		ORBIT_SECRET_KEY: buyer.secret(),
		ORBIT_PROVIDER_SECRET: provider.secret(),
		ORBIT_PROVIDERS: [provider.publicKey(), channel].filter(Boolean).join(","),
		ORBIT_ASSET: token,
		ORBIT_SPEND_POLICY: spendPolicy,
		ORBIT_ESCROW: TESTNET_ESCROW_CONTRACT,
		ORBIT_PAY_TO: provider.publicKey(),
		ORBIT_TX_CAP: "0.000001",
		ORBIT_DAY_CAP: "0.00001",
		ORBIT_HIRE_PRICE: "0.0000001",
		ORBIT_MODEL: "local",
		ORBIT_PER_1K: "0.0001",
		ORBIT_DB: database,
		ORBIT_CHANNEL_MAX_FEE_STROOPS: String(channelMaxFee),
		...(channel
			? {
					ORBIT_CHANNEL: channel,
					ORBIT_CHUNK_PRICE: "0.0000001",
					ORBIT_COMMITMENT_SECRET: commitment.secret(),
					ORBIT_COMMITMENT_PUBLIC: commitment.publicKey(),
					ORBIT_MPP_SECRET: mppSecret,
				}
			: {}),
	});
	const secrets = [
		buyer.secret(),
		provider.secret(),
		commitment.secret(),
		probeCommitment.secret(),
	];
	const execute: RunCommand =
		dependencies.execute ??
		((command, args, cwd, childEnvironment) =>
			run(command, args, cwd, secrets, childEnvironment));
	const includeChannel = options.includeChannel ?? true;
	if (includeChannel || includePolicy || usdc)
		await preflight(execute, includeChannel || includePolicy);
	const recovery = join(
		dirname(output),
		`.${basename(output)}.recovery-${randomBytes(8).toString("hex")}`,
	);
	await writer(
		recovery,
		renderEnv({
			...configuration(),
			ORBIT_COMMITMENT_SECRET: commitment.secret(),
			ORBIT_COMMITMENT_PUBLIC: commitment.publicKey(),
		}),
	);
	let channel: string | undefined;
	let probe: string | undefined;
	try {
		log("Creating and funding two throwaway Testnet accounts");
		await Promise.all([
			fundWithFriendbot(buyer.publicKey(), fetcher),
			fundWithFriendbot(provider.publicKey(), fetcher),
		]);
		if (usdc) await fundUsdc(buyer, provider, execute);
		if (includeChannel) {
			const build = await buildChannel(execute, dependencies.cache);
			console.log("Deploying a fresh Testnet channel");
			channel = await deployChannel(
				build,
				buyer,
				provider,
				commitment,
				token,
				deposit,
				waitingPeriod,
				execute,
			);
			// The RPC that simulates a close reads the commitment signature, and
			// the chain takes only the channel's own key. So the close is priced
			// on a second channel from the same contract with a throwaway key,
			// and the payment channel's key signs nothing until a voucher is
			// paid. The probe is left open; its two stroops are not worth a close.
			console.log(
				`Deploying a ${PROBE_DEPOSIT}-stroop probe channel to price the close`,
			);
			probe = await deployChannel(
				build,
				buyer,
				provider,
				probeCommitment,
				token,
				PROBE_DEPOSIT,
				waitingPeriod,
				execute,
			);
		}
		if (channel && probe) {
			// Before anything is paid through it: a close the ceiling would
			// refuse ends the run here, with nothing left to recover by hand.
			const fee = await (dependencies.closingFee ?? closingFee)(
				probe,
				provider,
				probeCommitment,
				PROBE_DEPOSIT,
			);
			if (fee > channelMaxFee)
				throw Error(
					`Closing this channel would now cost about ${fee} stroops at Testnet's current rent, above the close ceiling of ${channelMaxFee} stroops. Nothing has been paid through the channel. Wait ${CLOSE_RENT_RETRY_MINUTES} minutes and run setup again, or raise the ceiling with --channel-max-fee.`,
				);
			log(
				`Closing the channel would now cost about ${fee} stroops, within the close ceiling of ${channelMaxFee}`,
			);
		}
		if (includePolicy) {
			log("Building and initializing a fresh Testnet SpendPolicy");
			spendPolicy = await deployPolicy(
				buyer,
				configuration(channel),
				repository,
				execute,
			);
		}
		await writer(output, renderEnv(configuration(channel)));
	} catch (error) {
		if (channel || spendPolicy)
			await writer(recovery, renderEnv(configuration(channel))).catch(() => {});
		const message = error instanceof Error ? error.message : String(error);
		throw Error(
			`${redactSecrets(message, [...secrets, mppSecret])}\nRecovery configuration retained: ${recovery}`,
		);
	}
	await rm(recovery, { force: true });
	return {
		buyer: buyer.publicKey(),
		provider: provider.publicKey(),
		channel,
		spendPolicy,
		database,
		output,
	};
}

// Returns the process exit code: 0, or 1 when setup stopped with a reason.
export async function main(
	args: string[],
	dependencies: SetupDependencies = {},
) {
	const { values } = parseArgs({
		args,
		options: {
			asset: { type: "string" },
			"no-policy": { type: "boolean" },
			output: { type: "string" },
			db: { type: "string" },
			channel: { type: "boolean", default: true },
			"no-channel": { type: "boolean" },
			deposit: { type: "string", default: "100" },
			"waiting-period": { type: "string", default: "20" },
			"channel-max-fee": { type: "string" },
			force: { type: "boolean" },
			help: { type: "boolean" },
		},
	});
	if (values.help) {
		console.log(usage());
		return 0;
	}
	try {
		const deposit = positiveInteger(values.deposit, "deposit");
		const waitingPeriod = positiveInteger(
			values["waiting-period"],
			"waiting-period",
		);
		const channelMaxFee = values["channel-max-fee"]
			? positiveInteger(values["channel-max-fee"], "channel-max-fee")
			: undefined;
		const result = await setupTestnet(
			{
				asset: parseAsset(values.asset),
				policy: !values["no-policy"],
				output: values.output,
				db: values.db,
				deposit,
				waitingPeriod,
				includeChannel: values.channel && !values["no-channel"],
				force: values.force,
				channelMaxFee,
			},
			dependencies,
		);
		console.log(`Buyer: ${result.buyer}`);
		console.log(`Provider: ${result.provider}`);
		if (result.channel) console.log(`Channel: ${result.channel}`);
		if (result.spendPolicy) console.log(`SpendPolicy: ${result.spendPolicy}`);
		console.log(`Ledger: ${result.database}`);
		console.log(`Configuration written with mode 0600: ${result.output}`);
		console.log(`Next: pnpm demo:testnet --env ${shellQuote(result.output)}`);
		console.log(
			"No secret was printed. The file above contains throwaway Testnet keys.",
		);
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		return 1;
	}
	return 0;
}

if (entrypoint(import.meta.url))
	main(process.argv.slice(2)).then((code) => {
		process.exitCode = code;
	});
