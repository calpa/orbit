import { randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import {
	chmod,
	lstat,
	mkdir,
	readFile,
	realpath,
	rename,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export {
	USDC as TESTNET_USDC_CONTRACT,
	XLM as TESTNET_XLM_CONTRACT,
} from "../schemas/index.ts";
export const TESTNET_USDC_ISSUER =
	"GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const TESTNET_ESCROW_CONTRACT =
	"CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF";
export const CHANNEL_SOURCE_COMMIT = "25dea1b303495a7a4184af7605bbb7671ff08da6";

export const ENV_KEYS = [
	"ORBIT_SECRET_KEY",
	"ORBIT_PROVIDER_SECRET",
	"ORBIT_PROVIDERS",
	"ORBIT_ASSET",
	"ORBIT_ESCROW",
	"ORBIT_SPEND_POLICY",
	"ORBIT_PAY_TO",
	"ORBIT_TX_CAP",
	"ORBIT_DAY_CAP",
	"ORBIT_HIRE_PRICE",
	"ORBIT_MODEL",
	"ORBIT_PER_1K",
	"ORBIT_DB",
	"ORBIT_RPC_URL",
	"ORBIT_CHANNEL",
	"ORBIT_CHUNK_PRICE",
	"ORBIT_COMMITMENT_SECRET",
	"ORBIT_COMMITMENT_PUBLIC",
	"ORBIT_MPP_SECRET",
	"ORBIT_CHANNEL_MAX_FEE_STROOPS",
] as const;

export type EnvValues = Partial<Record<(typeof ENV_KEYS)[number], string>>;

function validKey(key: string) {
	return /^[A-Z][A-Z0-9_]*$/.test(key);
}

function validValue(value: string) {
	return !/[\r\n\0]/.test(value);
}

function shellValue(value: string) {
	if (/^[A-Za-z0-9_@%+=:,./-]+$/.test(value)) return value;
	if (value.includes("!"))
		throw Error(
			"Values with ! cannot be written safely for interactive shells",
		);
	return `"${value.replace(/["\\$`]/g, "\\$&")}"`;
}

function parseValue(raw: string) {
	if (!raw.startsWith('"')) return raw;
	if (raw.length < 2 || !raw.endsWith('"'))
		throw Error("Unterminated quoted environment value");
	return raw.slice(1, -1).replace(/\\(["\\$`])/g, "$1");
}

export function renderEnv(values: EnvValues) {
	const lines = [
		"# Orbit Testnet configuration. Keep this file mode 0600.",
		"# Generated for Stellar Testnet only; never use Mainnet keys.",
	];
	for (const key of ENV_KEYS) {
		const value = values[key];
		if (value === undefined) continue;
		if (!validValue(value)) throw Error(`Invalid newline in ${key}`);
		lines.push(`export ${key}=${shellValue(value)}`);
	}
	return `${lines.join("\n")}\n`;
}

export function parseEnvFile(text: string) {
	const values: Record<string, string> = {};
	for (const [index, original] of text.split(/\r?\n/).entries()) {
		const line = original.trim();
		if (!line || line.startsWith("#")) continue;
		const body = line.startsWith("export ") ? line.slice(7) : line;
		const equal = body.indexOf("=");
		const key = equal === -1 ? "" : body.slice(0, equal);
		if (!validKey(key))
			throw Error(`Invalid environment line ${index + 1}: expected KEY=value`);
		if (key in values) throw Error(`Duplicate environment key ${key}`);
		const value = body.slice(equal + 1);
		if (!validValue(value) || value !== value.trim())
			throw Error(`Invalid value for ${key}`);
		values[key] = parseValue(value);
	}
	return values;
}

export function shellQuote(value: string) {
	if (/^[A-Za-z0-9_@%+=:,./-]+$/.test(value)) return value;
	return `'${value.replaceAll("'", "'\\''")}'`;
}

export function applyEnv(
	values: Record<string, string>,
	target: NodeJS.ProcessEnv = process.env,
	options: { overwrite?: boolean; keys?: readonly string[] } = {},
) {
	const allowed = new Set(options.keys ?? [...ENV_KEYS, "PORT"]);
	for (const [key, value] of Object.entries(values)) {
		if (!allowed.has(key)) continue;
		if (options.overwrite || target[key] === undefined) target[key] = value;
	}
	return target;
}

export function expandHome(path: string, home = homedir()) {
	if (path === "~") return home;
	if (path.startsWith("~/")) return join(home, path.slice(2));
	return path;
}

export function entrypoint(metaUrl: string, argv = process.argv) {
	const script = argv[1];
	if (!script) return false;
	try {
		return (
			realpathSync(resolve(script)) === realpathSync(fileURLToPath(metaUrl))
		);
	} catch {
		return false;
	}
}

function inside(path: string, root: string) {
	return path === root || path.startsWith(root + sep);
}

export async function assertSecretOutputOutside(
	path: string,
	repository: string,
) {
	const root = await realpath(repository);
	const parent = await realpath(dirname(path));
	if (inside(parent, root))
		throw Error(
			"Refusing to write secret configuration inside this repository",
		);
	const info = await lstat(path).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT") return undefined;
		throw error;
	});
	if (!info) return;
	if (info.isDirectory())
		throw Error(`Secret configuration output is a directory: ${path}`);
	if (info.isSymbolicLink())
		throw Error(
			"Refusing to write secret configuration through a symbolic link",
		);
	if (inside(await realpath(path), root))
		throw Error(
			"Refusing to write secret configuration inside this repository",
		);
}

export async function writeSecretFile(path: string, text: string) {
	const directory = dirname(path);
	await mkdir(directory, { recursive: true, mode: 0o700 });
	const temporary = join(directory, `.${basename(path)}.${randomUUID()}.tmp`);
	try {
		await writeFile(temporary, text, { mode: 0o600 });
		await chmod(temporary, 0o600);
		await rename(temporary, path);
	} catch (error) {
		await rm(temporary, { force: true }).catch(() => {});
		throw error;
	}
}

export async function readEnvFile(
	path: string,
	target: NodeJS.ProcessEnv = process.env,
	options: {
		overwrite?: boolean;
		replace?: boolean;
		requireMode600?: boolean;
	} = {},
) {
	const expanded = expandHome(path);
	let text: string;
	try {
		if (options.requireMode600 !== false && process.platform !== "win32") {
			const mode = (await stat(expanded)).mode & 0o777;
			if (mode !== 0o600)
				throw Error(
					`Environment file must have mode 0600, not ${mode.toString(8)}`,
				);
		}
		text = await readFile(expanded, "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT")
			throw Error(
				`Environment file not found: ${expanded}. Run pnpm setup:testnet first or pass --env PATH.`,
			);
		throw error;
	}
	const values = parseEnvFile(text);
	if (options.replace)
		for (const key of Object.keys(target))
			if (
				(key.startsWith("ORBIT_") &&
					!["ORBIT_SIMULATE", "ORBIT_STOP"].includes(key)) ||
				key === "PORT"
			)
				delete target[key];
	applyEnv(values, target, {
		...options,
		overwrite: options.replace ? true : options.overwrite,
	});
	return values;
}

export function redactSecrets(text: string, secrets: readonly string[]) {
	let redacted = text;
	for (const secret of secrets)
		if (secret) redacted = redacted.split(secret).join("[redacted]");
	return redacted;
}

export function defaultEnvPath(
	environment: NodeJS.ProcessEnv = process.env,
	home = homedir(),
) {
	const config = environment.XDG_CONFIG_HOME || join(home, ".config");
	return join(config, "orbit", "testnet.env");
}

export function defaultDbPath(
	environment: NodeJS.ProcessEnv = process.env,
	home = homedir(),
	buyer?: string,
) {
	const state = environment.XDG_STATE_HOME || join(home, ".local", "state");
	return join(state, "orbit", buyer ? `${buyer}.sqlite` : "orbit.sqlite");
}
