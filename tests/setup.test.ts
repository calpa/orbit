import {
	chmod,
	mkdir,
	readFile,
	stat,
	symlink,
	writeFile,
} from "node:fs/promises";
import { expect, test } from "vitest";
import {
	applyEnv,
	assertSecretOutputOutside,
	defaultDbPath,
	defaultEnvPath,
	expandHome,
	parseEnvFile,
	readEnvFile,
	redactSecrets,
	renderEnv,
	shellQuote,
	writeSecretFile,
} from "../packages/setup/index.ts";

test("Testnet environment rendering is deterministic and comments carry no secrets", () => {
	const text = renderEnv({
		ORBIT_SECRET_KEY: "SBUYER",
		ORBIT_PROVIDER_SECRET: "SPROVIDER",
		ORBIT_ASSET: "CASSET",
		ORBIT_DB: "/tmp/orbit.sqlite",
	});
	expect(text).toBe(
		"# Orbit Testnet configuration. Keep this file mode 0600.\n" +
			"# Generated for Stellar Testnet only; never use Mainnet keys.\n" +
			"export ORBIT_SECRET_KEY=SBUYER\n" +
			"export ORBIT_PROVIDER_SECRET=SPROVIDER\n" +
			"export ORBIT_ASSET=CASSET\n" +
			"export ORBIT_DB=/tmp/orbit.sqlite\n",
	);
	expect(text.split("\n")[0]).not.toContain("SBUYER");
	expect(renderEnv({ ORBIT_DB: "/path with space/orbit.sqlite" })).toContain(
		'export ORBIT_DB="/path with space/orbit.sqlite"',
	);
	expect(() => renderEnv({ ORBIT_SECRET_KEY: "one\nORBIT_STOP=1" })).toThrow(
		/newline/,
	);
	expect(() => renderEnv({ ORBIT_DB: "/tmp/bang!/orbit.sqlite" })).toThrow(/!/);
});

test("environment files parse comments, export prefixes and reject duplicate keys", () => {
	expect(
		parseEnvFile(
			"# comment\n\nexport ORBIT_ASSET=CASSET\nexport ORBIT_DB=/tmp/orbit.sqlite\n",
		),
	).toEqual({
		ORBIT_ASSET: "CASSET",
		ORBIT_DB: "/tmp/orbit.sqlite",
	});
	expect(() => parseEnvFile("ORBIT_ASSET=one\nORBIT_ASSET=two\n")).toThrow(
		/Duplicate/,
	);
	expect(() => parseEnvFile("not assignment\n")).toThrow(/KEY=value/);
	expect(() => parseEnvFile("ORBIT_DB= spaced \n")).toThrow(/Invalid value/);
	expect(
		parseEnvFile('export ORBIT_DB="/path with space/orbit.sqlite"\n'),
	).toEqual({ ORBIT_DB: "/path with space/orbit.sqlite" });
});

test("loading an environment file only applies Orbit keys without overwriting explicit environment", () => {
	const target: NodeJS.ProcessEnv = { ORBIT_ASSET: "explicit" };
	applyEnv(
		{
			ORBIT_ASSET: "file",
			ORBIT_DB: "/tmp/orbit.sqlite",
			PATH: "must-not-change",
		},
		target,
	);
	expect(target).toEqual({
		ORBIT_ASSET: "explicit",
		ORBIT_DB: "/tmp/orbit.sqlite",
	});
	applyEnv({ ORBIT_ASSET: "file", PORT: "4020" }, target, {
		overwrite: true,
	});
	expect(target.ORBIT_ASSET).toBe("file");
	expect(target.PORT).toBe("4020");
	expect(target.PATH).toBeUndefined();
});

test("default setup paths live outside the repository", () => {
	const env = {
		XDG_CONFIG_HOME: "/config",
		XDG_STATE_HOME: "/state",
	} as NodeJS.ProcessEnv;
	expect(defaultEnvPath(env, "/home/test")).toBe("/config/orbit/testnet.env");
	expect(defaultDbPath(env, "/home/test")).toBe("/state/orbit/orbit.sqlite");
	expect(defaultEnvPath({}, "/home/test")).toBe(
		"/home/test/.config/orbit/testnet.env",
	);
});

test("setup diagnostics redact every generated secret", () => {
	expect(
		redactSecrets("first SBUYER then SPROVIDER and SBUYER", [
			"SBUYER",
			"SPROVIDER",
		]),
	).toBe("first [redacted] then [redacted] and [redacted]");
});

test("environment loading expands home and refuses permissive secret files", async () => {
	const { mkdtemp, rm } = await import("node:fs/promises");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const directory = await mkdtemp(join(tmpdir(), "orbit-env-"));
	try {
		const file = join(directory, "testnet.env");
		await writeFile(file, "ORBIT_DB=/tmp/orbit.sqlite\n", { mode: 0o600 });
		await chmod(file, 0o600);
		const target: NodeJS.ProcessEnv = {};
		expect(await readEnvFile(file, target)).toEqual({
			ORBIT_DB: "/tmp/orbit.sqlite",
		});
		expect(target.ORBIT_DB).toBe("/tmp/orbit.sqlite");
		await chmod(file, 0o644);
		await expect(readEnvFile(file, target)).rejects.toThrow(/mode 0600/);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
	expect(expandHome("~/orbit/testnet.env", "/home/test")).toBe(
		"/home/test/orbit/testnet.env",
	);
	expect(defaultDbPath({}, "/home/test", "GBUYER")).toBe(
		"/home/test/.local/state/orbit/GBUYER.sqlite",
	);
});

test("a missing environment file explains how to create one", async () => {
	await expect(
		readEnvFile("/tmp/definitely-missing-orbit-env-file.env", {}),
	).rejects.toThrow(/pnpm setup:testnet/);
	await expect(
		readEnvFile("/tmp/definitely-missing-orbit-env-file.env", {}),
	).rejects.toThrow(/definitely-missing-orbit-env-file/);
});

test("shell quoting keeps spaced copyable paths as one argument", () => {
	expect(shellQuote("/tmp/orbit.env")).toBe("/tmp/orbit.env");
	expect(shellQuote("/tmp/orbit demo.env")).toBe("'/tmp/orbit demo.env'");
	expect(shellQuote("/tmp/orbit's demo.env")).toBe(
		"'/tmp/orbit'\\''s demo.env'",
	);
});

test("replacing environment treats the selected file as one configuration unit", async () => {
	const { mkdtemp, rm } = await import("node:fs/promises");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const directory = await mkdtemp(join(tmpdir(), "orbit-env-replace-"));
	try {
		const file = join(directory, "testnet.env");
		await writeFile(
			file,
			"export ORBIT_SECRET_KEY=new\nexport ORBIT_DB=/tmp/new.sqlite\n",
			{ mode: 0o600 },
		);
		const target: NodeJS.ProcessEnv = {
			ORBIT_SECRET_KEY: "old",
			ORBIT_CHANNEL: "stale-channel",
			ORBIT_BUYER: "stale-buyer",
			ORBIT_RPC_URL: "https://stale.example",
			ORBIT_DB: "/tmp/old.sqlite",
			ORBIT_STOP: "1",
		};
		await readEnvFile(file, target, { replace: true });
		expect(target.ORBIT_SECRET_KEY).toBe("new");
		expect(target.ORBIT_DB).toBe("/tmp/new.sqlite");
		expect(target.ORBIT_CHANNEL).toBeUndefined();
		expect(target.ORBIT_BUYER).toBeUndefined();
		expect(target.ORBIT_RPC_URL).toBeUndefined();
		expect(target.ORBIT_STOP).toBe("1");
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test("atomic secret writes replace readable files with mode 0600", async () => {
	const { mkdtemp, rm } = await import("node:fs/promises");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const directory = await mkdtemp(join(tmpdir(), "orbit-secret-write-"));
	try {
		const file = join(directory, "testnet.env");
		await writeFile(file, "old", { mode: 0o644 });
		await chmod(file, 0o644);
		await writeSecretFile(file, "new");
		expect(await readFile(file, "utf8")).toBe("new");
		expect((await stat(file)).mode & 0o777).toBe(0o600);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test("replacing environment honors a custom RPC endpoint from the file", async () => {
	const { mkdtemp, rm } = await import("node:fs/promises");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const directory = await mkdtemp(join(tmpdir(), "orbit-env-rpc-"));
	try {
		const file = join(directory, "testnet.env");
		await writeFile(file, "export ORBIT_RPC_URL=https://custom-rpc.example\n", {
			mode: 0o600,
		});
		const target: NodeJS.ProcessEnv = {
			ORBIT_RPC_URL: "https://stale.example",
		};
		await readEnvFile(file, target, { replace: true });
		expect(target.ORBIT_RPC_URL).toBe("https://custom-rpc.example");
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test("secret output validation rejects directories and repository symlinks", async () => {
	const { mkdtemp, rm } = await import("node:fs/promises");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const root = await mkdtemp(join(tmpdir(), "orbit-output-root-"));
	try {
		const repository = join(root, "repo");
		const outside = join(root, "outside");
		await mkdir(repository);
		await mkdir(outside);
		await expect(
			assertSecretOutputOutside(outside, repository),
		).rejects.toThrow(/directory/);
		const link = join(root, "link-into-repo");
		await symlink(repository, link);
		await expect(
			assertSecretOutputOutside(join(link, "testnet.env"), repository),
		).rejects.toThrow(/inside this repository/);
		const target = join(outside, "target.env");
		await writeFile(target, "existing");
		const outputLink = join(outside, "linked.env");
		await symlink(target, outputLink);
		await expect(
			assertSecretOutputOutside(outputLink, repository),
		).rejects.toThrow(/symbolic link/);
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});
