import { z } from "zod";

// Independent witness read from the public stellar.expert Explorer API.
// Testnet endpoints are free and need no API key. This is deliberately kept
// outside `pnpm verify`: the authoritative check stays the Soroban RPC
// verifier, and stellar.expert is a second, independent index of the same
// chain that a judge or auditor can re-run at any time.

export type ExpertNetwork = "testnet" | "public";

export const expertContract = z.object({
	contract: z.string(),
	created: z.number(),
	creator: z.string(),
	wasm: z.string(),
	invocations: z.number(),
	subinvocation: z.number(),
	events: z.number(),
	errors: z.number(),
	storage_entries: z.number(),
});
export type ExpertContract = z.infer<typeof expertContract>;

export const expertBase = (network: ExpertNetwork = "testnet") =>
	`https://api.stellar.expert/explorer/${network}`;

export const expertContractUrl = (
	contract: string,
	network: ExpertNetwork = "testnet",
) => `${expertBase(network)}/contract/${contract}`;

export const explorerContractUrl = (
	contract: string,
	network: ExpertNetwork = "testnet",
) => `https://stellar.expert/explorer/${network}/contract/${contract}`;

export type WitnessContract = {
	contract: string;
	ok: boolean;
	url: string;
	explorer: string;
	created?: number;
	creator?: string;
	wasm?: string;
	invocations?: number;
	events?: number;
	errors?: number;
	storageEntries?: number;
	error?: string;
};

export async function witnessContract(
	contract: string,
	options: {
		network?: ExpertNetwork;
		fetcher?: typeof fetch;
		timeoutMs?: number;
	} = {},
): Promise<WitnessContract> {
	const network = options.network ?? "testnet";
	const fetcher = options.fetcher ?? fetch;
	const url = expertContractUrl(contract, network);
	const base = {
		contract,
		url,
		explorer: explorerContractUrl(contract, network),
	};
	try {
		const response = await fetcher(url, {
			headers: { accept: "application/json" },
			signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
		});
		if (!response.ok)
			return {
				...base,
				ok: false,
				error: `stellar.expert answered HTTP ${response.status}`,
			};
		const parsed = expertContract.safeParse(await response.json());
		if (!parsed.success)
			return { ...base, ok: false, error: "Unexpected stellar.expert payload" };
		const data = parsed.data;
		return {
			...base,
			ok: true,
			created: data.created,
			creator: data.creator,
			wasm: data.wasm,
			invocations: data.invocations,
			events: data.events,
			errors: data.errors,
			storageEntries: data.storage_entries,
		};
	} catch (error) {
		return {
			...base,
			ok: false,
			error: error instanceof Error ? error.message : "witness unavailable",
		};
	}
}

export async function witnessContracts(
	contracts: readonly string[],
	options: {
		network?: ExpertNetwork;
		fetcher?: typeof fetch;
		timeoutMs?: number;
	} = {},
): Promise<WitnessContract[]> {
	const seen = new Set<string>();
	const result: WitnessContract[] = [];
	for (const contract of contracts) {
		if (!contract || seen.has(contract)) continue;
		seen.add(contract);
		result.push(await witnessContract(contract, options));
	}
	return result;
}
