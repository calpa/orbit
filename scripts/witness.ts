import { parseArgs } from "node:util";
import {
	type ExpertNetwork,
	witnessContracts,
} from "../packages/sdk/witness.ts";
import {
	entrypoint,
	TESTNET_ESCROW_CONTRACT,
} from "../packages/setup/index.ts";

// Independent read-only witness: asks the public stellar.expert Explorer API
// about each deployed Testnet contract (creator, wasm hash, invocations,
// events, errors). No key, no transaction, no state change.

export function witnessTargets(
	environment: NodeJS.ProcessEnv = process.env,
): string[] {
	return [
		environment.ORBIT_ESCROW ?? TESTNET_ESCROW_CONTRACT,
		environment.ORBIT_SPEND_POLICY,
		environment.ORBIT_POLICY_VAULT,
		environment.ORBIT_ZK_VERIFIER,
	].filter((value): value is string => Boolean(value));
}

export async function cli(args: string[]) {
	const { values } = parseArgs({
		args,
		options: {
			network: { type: "string", default: "testnet" },
			contract: { type: "string", multiple: true },
			json: { type: "boolean", default: false },
		},
	});
	const network = values.network as ExpertNetwork;
	if (network !== "testnet" && network !== "public")
		throw Error("Use --network testnet or public");
	const contracts = values.contract?.length
		? values.contract
		: witnessTargets();
	if (!contracts.length) throw Error("No contract IDs to witness");
	const results = await witnessContracts(contracts, { network });
	if (values.json) return results;
	for (const result of results) {
		if (!result.ok) {
			console.log(`${result.contract} unavailable: ${result.error}`);
			continue;
		}
		console.log(
			`${result.contract} wasm ${result.wasm} invocations ${result.invocations} events ${result.events} errors ${result.errors} storage ${result.storageEntries}`,
		);
		console.log(`  ${result.explorer}`);
	}
	return undefined;
}

if (entrypoint(import.meta.url))
	cli(process.argv.slice(2))
		.then((value) => {
			if (value) console.log(JSON.stringify(value, null, 2));
			process.exitCode = 0;
		})
		.catch((error) => {
			console.error(error instanceof Error ? error.message : error);
			process.exitCode = 1;
		});
