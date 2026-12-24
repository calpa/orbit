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
const secretPatterns = [
	/(?<![A-Z2-7])S[A-Z2-7]{55}(?![A-Z2-7])/g,
	/\bsk-[A-Za-z0-9_-]{20,}\b/g,
	/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
	/\bAKIA[0-9A-Z]{16}\b/g,
	/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
];

export function findSecrets(text: string) {
	return secretPatterns.flatMap((pattern) =>
		[...text.matchAll(pattern)].map((match) => match[0]),
	);
}

export async function scanRepository(root = process.cwd()) {
	const findings: { path: string; match: string }[] = [];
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
				findings.push({ path: relativePath, match: "secret env file" });
				continue;
			}
			if (!(extname(entry.name) in textExtensions)) continue;
			const text = await readFile(path, "utf8");
			filesScanned++;
			for (const match of findSecrets(text)) {
				findings.push({ path: relativePath, match });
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
