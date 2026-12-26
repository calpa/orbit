import { open, readFile } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";
import { server } from "../packages/rails/escrow.ts";
import {
	type AuditBundle,
	anchorAudit,
	canonicalJson,
	exportAudit,
	verifyAudit,
	verifyAuditAnchor,
} from "../packages/sdk/audit-export.ts";
import { config } from "../packages/sdk/index.ts";

async function main() {
	const { values } = parseArgs({
		options: {
			out: { type: "string" },
			verify: { type: "string" },
			anchor: { type: "boolean" },
			json: { type: "boolean" },
			env: { type: "string" },
		},
	});
	if (values.env !== undefined) loadEnvFile(values.env);
	if (values.verify !== undefined) {
		if (values.out !== undefined)
			throw Error("--out cannot be used with --verify");
		let bundle: AuditBundle;
		try {
			bundle = JSON.parse(await readFile(values.verify, "utf8"));
		} catch {
			console.log(
				JSON.stringify({ ok: false, errors: ["Cannot read bundle JSON"] }),
			);
			process.exitCode = 1;
			return;
		}
		const chain = verifyAudit(bundle);
		const anchor =
			values.anchor && chain.ok
				? await verifyAuditAnchor(
						bundle,
						server(process.env.ORBIT_RPC_URL || undefined),
					)
				: undefined;
		const ok = chain.ok && (anchor?.ok ?? true);
		console.log(JSON.stringify({ ...chain, anchor, ok }));
		if (!ok) process.exitCode = 1;
		return;
	}

	const options = config();
	try {
		const bundle = exportAudit(options.ledger);
		if (values.anchor && options.sim)
			throw Error("Cannot anchor a simulated ledger");
		const sourceKey = values.anchor
			? options.required("ORBIT_SECRET_KEY")
			: undefined;
		// Reserve the destination before broadcasting. Never truncate an existing ledger.
		const file =
			values.out === undefined
				? undefined
				: await open(values.out, "wx", 0o600);
		try {
			if (sourceKey) {
				const anchor = await anchorAudit(bundle, {
					client: options.client,
					sourceKey,
				});
				bundle.anchor = {
					...anchor,
					network: "testnet",
					recordedAt: new Date().toISOString(),
				};
			}
			const json = canonicalJson(bundle);
			if (file) await file.writeFile(`${json}\n`);
			else console.log(json);
			if (!values.json)
				console.error(
					`Exported ${bundle.entries.length} entries, head ${bundle.head}`,
				);
		} finally {
			await file?.close();
		}
	} finally {
		options.ledger.db.close();
	}
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : "Audit export failed");
	process.exitCode = 1;
});
