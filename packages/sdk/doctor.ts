import { LEDGER_VERSION } from "../core/index.ts";
import type { OrbitOptions } from "./index.ts";

export type DoctorCheck = { name: string; ok: boolean; detail: string };

const ledgerIntegrity = (options: OrbitOptions) => {
	try {
		const row = options.ledger.db.prepare("PRAGMA quick_check").get() as
			| Record<string, unknown>
			| undefined;
		return String(row ? Object.values(row)[0] : "unavailable");
	} catch (error) {
		return error instanceof Error ? error.message : "error";
	}
};

const schemaVersion = (options: OrbitOptions) => {
	try {
		const row = options.ledger.db.prepare("PRAGMA user_version").get() as
			| { user_version?: number }
			| undefined;
		return Number(row?.user_version ?? -1);
	} catch {
		return -1;
	}
};

export function doctor(
	options: OrbitOptions,
	nodeVersion = process.versions.node,
) {
	const checks: DoctorCheck[] = [];
	const major = Number(nodeVersion.split(".")[0]);
	checks.push({
		name: "node",
		ok: major >= 24,
		detail: `${nodeVersion} (tested on 24.x; requires >=24)`,
	});
	const integrity = ledgerIntegrity(options);
	checks.push({
		name: "ledger",
		ok: integrity === "ok",
		detail: integrity,
	});
	const schema = schemaVersion(options);
	checks.push({
		name: "schema",
		ok: schema === LEDGER_VERSION,
		detail: `version ${schema}`,
	});
	const policy = options.ledger.policy;
	checks.push({
		name: "policy",
		ok: policy.transaction > 0 && policy.daily >= policy.transaction,
		detail: `transaction_cap=${policy.transaction}, daily_cap=${policy.daily}, providers=${policy.providers.length}, emergency_stop=${policy.stop}`,
	});
	return {
		ok: checks.every((check) => check.ok),
		checks,
		environment: {
			simulation: options.sim,
			asset: options.token,
			database: options.database,
			rpc_url: options.rpcUrl ?? "default Testnet",
			channel: options.channel ?? null,
			escrow: options.escrow ?? null,
			providers: policy.providers.length,
			emergency_stop: policy.stop,
		},
		stats: options.ledger.stats(),
	};
}
