import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { entrypoint } from "../packages/setup/index.ts";

const skippedDirectories: Record<string, true> = {
	".git": true,
	node_modules: true,
	target: true,
	".worktrees": true,
	coverage: true,
	dist: true,
	build: true,
};
const skippedFiles: Record<string, true> = {
	"pnpm-lock.yaml": true,
	"Cargo.lock": true,
};
const textExtensions: Record<string, true> = {
	".ts": true,
	".tsx": true,
	".js": true,
	".mjs": true,
	".cjs": true,
	".json": true,
	".md": true,
	".toml": true,
	".yaml": true,
	".yml": true,
	".sh": true,
	".rs": true,
	".html": true,
	".css": true,
};
// Each pattern is paired with the kind of secret it matches, so a finding can say what was found
// without carrying the secret itself.
const secretPatterns: { kind: string; pattern: RegExp }[] = [
	{ kind: "ed25519 seed", pattern: /(?<![A-Z2-7])S[A-Z2-7]{55}(?![A-Z2-7])/g },
	{ kind: "provider token", pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
	{ kind: "github token", pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
	{ kind: "aws access key id", pattern: /\bAKIA[0-9A-Z]{16}\b/g },
	{
		kind: "private key",
		pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
	},
];

/** What the scanner reports for one match: the kind and the length, never the bytes. */
export interface SecretFinding {
	kind: string;
	/** `<kind>, N characters`, so two findings can be told apart without revealing either. */
	redacted: string;
}

/**
 * Finds secret-shaped values in `text` and describes them. It does not return the values: this scanner runs
 * inside `verify` and prints what it finds, so returning the match would put the secret in the log it was
 * looking for it in. Tests assert on `kind` and on the secret being absent from every field.
 */
export function findSecrets(text: string): SecretFinding[] {
	return secretPatterns.flatMap(({ kind, pattern }) =>
		[...text.matchAll(pattern)].map((match) => ({
			kind,
			redacted: `${kind}, ${match[0].length} characters`,
		})),
	);
}

export async function scanRepository(root = process.cwd()) {
	// `redacted`, not `match`: the entrypoint prints this list, and a finding must never carry the secret.
	const findings: { path: string; redacted: string }[] = [];
	let filesScanned = 0;
	const walk = async (directory: string) => {
		for (const entry of await readdir(directory, { withFileTypes: true })) {
			if (entry.isDirectory()) {
				if (!(entry.name in skippedDirectories)) {
					await walk(join(directory, entry.name));
				}
				continue;
			}
			if (!entry.isFile() || entry.name in skippedFiles) continue;
			const path = join(directory, entry.name);
			const relativePath = relative(root, path);
			if (
				entry.name === ".env" ||
				(entry.name.startsWith(".env.") && entry.name !== ".env.example")
			) {
				findings.push({ path: relativePath, redacted: "secret env file" });
				continue;
			}
			if (!(extname(entry.name) in textExtensions)) continue;
			const text = await readFile(path, "utf8");
			filesScanned++;
			for (const finding of findSecrets(text)) {
				findings.push({ path: relativePath, redacted: finding.redacted });
			}
		}
	};
	await walk(root);
	return { ok: findings.length === 0, filesScanned, findings };
}

if (entrypoint(import.meta.url)) {
	scanRepository()
		.then((result) => {
			console.log(JSON.stringify(result, null, 2));
			if (!result.ok) process.exitCode = 1;
		})
		.catch((error) => {
			console.error(error instanceof Error ? error.message : error);
			process.exitCode = 1;
		});
}
