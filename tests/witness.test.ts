import { expect, test } from "vitest";
import {
	expertContractUrl,
	explorerContractUrl,
	witnessContract,
	witnessContracts,
} from "../packages/sdk/witness.ts";
import { witnessTargets } from "../scripts/witness.ts";

const sample = {
	contract: "CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF",
	created: 1797658470,
	creator: "GAN7A7TQTENHW45T6LS7565OHNXQV24WVRV3OMFDM4NMN4Y5DLRADEI6",
	wasm: "ed8aaf1307fc8887a671a2e18465729efcda32aaafaa4fec9096fe093b6ca2e6",
	invocations: 39,
	subinvocation: 0,
	events: 38,
	errors: 0,
	storage_entries: 14,
};

test("witness parses an independent stellar.expert contract record", async () => {
	const requested: string[] = [];
	const fetcher = (async (input: string | URL | Request) => {
		requested.push(String(input));
		return Response.json(sample);
	}) as typeof fetch;
	const result = await witnessContract(sample.contract, { fetcher });
	expect(requested).toEqual([expertContractUrl(sample.contract, "testnet")]);
	expect(result).toMatchObject({
		ok: true,
		contract: sample.contract,
		wasm: sample.wasm,
		invocations: 39,
		events: 38,
		errors: 0,
		storageEntries: 14,
		explorer: explorerContractUrl(sample.contract, "testnet"),
	});
});

test("witness reports HTTP failures and malformed payloads without throwing", async () => {
	const missing = await witnessContract("missing", {
		fetcher: (async () =>
			new Response("not found", { status: 404 })) as typeof fetch,
	});
	expect(missing).toMatchObject({
		ok: false,
		error: "stellar.expert answered HTTP 404",
	});
	const malformed = await witnessContract("bad", {
		fetcher: (async () => Response.json({ contract: "bad" })) as typeof fetch,
	});
	expect(malformed).toMatchObject({
		ok: false,
		error: "Unexpected stellar.expert payload",
	});
	const offline = await witnessContract("down", {
		fetcher: (async () => {
			throw Error("offline");
		}) as typeof fetch,
	});
	expect(offline.ok).toBe(false);
	expect(offline.error).toContain("offline");
});

test("witness deduplicates contracts and honours network selection", async () => {
	const calls: string[] = [];
	const fetcher = (async (input: string | URL | Request) => {
		calls.push(String(input));
		return Response.json(sample);
	}) as typeof fetch;
	const results = await witnessContracts(["a", "a", "b"], {
		network: "public",
		fetcher,
	});
	expect(results.map((r) => r.contract)).toEqual(["a", "b"]);
	expect(calls).toEqual([
		expertContractUrl("a", "public"),
		expertContractUrl("b", "public"),
	]);
});

test("witness targets include configured contracts and fall back to the deployed escrow", () => {
	expect(witnessTargets({})).toHaveLength(1);
	expect(
		witnessTargets({
			ORBIT_ESCROW: "e",
			ORBIT_SPEND_POLICY: "p",
			ORBIT_POLICY_VAULT: "v",
			ORBIT_ZK_VERIFIER: "z",
		}),
	).toEqual(["e", "p", "v", "z"]);
});
