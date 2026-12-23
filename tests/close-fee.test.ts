import {
	Account,
	Asset,
	Keypair,
	Networks,
	Operation,
	type rpc,
	TransactionBuilder,
} from "@stellar/stellar-sdk";
import { afterEach, expect, test, vi } from "vitest";
import {
	channelClose,
	channelMaxFee,
	DEFAULT_CHANNEL_MAX_FEE_STROOPS,
	type SettleOptions,
	settle,
} from "../packages/channel/index.ts";
import { monitorChannel } from "../packages/channel/monitor.ts";
import { Ledger } from "../packages/core/index.ts";
import { XLM } from "../packages/schemas/index.ts";
import { config } from "../packages/sdk/index.ts";
import { applyEnv, parseEnvFile, renderEnv } from "../packages/setup/index.ts";
import { chargedText, closeLines, printJob } from "../scripts/demo-testnet.ts";
import { TESTNET_CHANNEL_MAX_FEE_STROOPS } from "../scripts/setup-testnet.ts";

afterEach(() => {
	vi.restoreAllMocks();
});
const ledger = () =>
	new Ledger(
		":memory:",
		{ transaction: 5, daily: 8, providers: ["p"], stop: false },
		XLM,
	);
const settings = {
	ORBIT_DB: ":memory:",
	ORBIT_ASSET: XLM,
	ORBIT_PROVIDERS: "p",
	ORBIT_SECRET_KEY: Keypair.random().secret(),
};
const ref = (seed: string) => seed.repeat(64);

test("the close ceiling comes from its setting and is otherwise the pinned MPP default", () => {
	expect(DEFAULT_CHANNEL_MAX_FEE_STROOPS).toBe(10_000_000);
	expect(channelMaxFee(undefined)).toBe(10_000_000);
	expect(channelMaxFee("0")).toBe(10_000_000);
	expect(channelMaxFee("50000000")).toBe(50_000_000);
	for (const bad of ["-1", "1.5", "abc", "1e3", " 5", "0x10"])
		expect(() => channelMaxFee(bad)).toThrow(/whole number of stroops/);
	// Through Orbit's configuration.
	expect(config(settings).channelMaxFeeStroops).toBe(10_000_000);
	expect(
		config({ ...settings, ORBIT_CHANNEL_MAX_FEE_STROOPS: "0" })
			.channelMaxFeeStroops,
	).toBe(10_000_000);
	expect(
		config({ ...settings, ORBIT_CHANNEL_MAX_FEE_STROOPS: "75000000" })
			.channelMaxFeeStroops,
	).toBe(75_000_000);
	expect(() =>
		config({ ...settings, ORBIT_CHANNEL_MAX_FEE_STROOPS: "-5" }),
	).toThrow(/ORBIT_CHANNEL_MAX_FEE_STROOPS/);
	// The setting survives a configuration file.
	const text = renderEnv({
		...settings,
		ORBIT_CHANNEL_MAX_FEE_STROOPS: "50000000",
	});
	expect(text).toContain("export ORBIT_CHANNEL_MAX_FEE_STROOPS=50000000\n");
	const target: NodeJS.ProcessEnv = {};
	applyEnv(parseEnvFile(text), target);
	expect(target.ORBIT_CHANNEL_MAX_FEE_STROOPS).toBe("50000000");
});

test("the close and the monitor hand the ceiling to the pinned MPP build", async () => {
	// The pinned build's close, which `settle` calls with one parameters object.
	const build = vi.fn(
		async (..._args: Parameters<NonNullable<SettleOptions["close"]>>) =>
			ref("a"),
	);
	// A ledger that owes four stroops on the channel.
	const owing = ledger();
	owing.db.exec("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)");
	owing.db
		.prepare("INSERT INTO kv VALUES(?,?)")
		.run(
			"stellar:channel:cumulative:channel",
			JSON.stringify({ amount: "4", signature: "ab".repeat(64) }),
		);
	await settle(owing, "channel", {
		envelopeSigner: "secret",
		close: build,
		maxFeeStroops: 75_000_000,
	});
	expect(build).toHaveBeenLastCalledWith(
		expect.objectContaining({ maxFeeBumpStroops: 75_000_000 }),
	);
	owing.db
		.prepare("INSERT OR REPLACE INTO kv VALUES(?,?)")
		.run(
			"stellar:channel:cumulative:channel",
			JSON.stringify({ amount: "4", signature: "ab".repeat(64) }),
		);
	await settle(owing, "channel", { envelopeSigner: "secret", close: build });
	expect(build).toHaveBeenLastCalledWith(
		expect.objectContaining({ maxFeeBumpStroops: 10_000_000 }),
	);
	// The monitor calls `settle` with its own arguments.
	const close = vi.fn(async (..._args: Parameters<typeof settle>) => null);
	// A channel whose close has started is closed by the monitor at once.
	const state = async () => ({
		balance: 100n,
		withdrawn: 0n,
		deposited: 100n,
		refundWaitingPeriod: 20,
		token: XLM,
		from: Keypair.random().publicKey(),
		to: Keypair.random().publicKey(),
		closeEffectiveAtLedger: 7,
		closeStatusLedger: 100,
		currentLedger: 100,
	});
	owing.db
		.prepare("INSERT OR REPLACE INTO kv VALUES(?,?)")
		.run(
			"stellar:channel:cumulative:channel",
			JSON.stringify({ amount: "4", signature: "ab".repeat(64) }),
		);
	await monitorChannel(owing, "channel", "secret", undefined, () => {}, {
		state: state as never,
		watch: (() => () => {}) as never,
		close,
		maxFeeStroops: 75_000_000,
	});
	await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));
	// (ledger, channel, options)
	expect(close.mock.calls[0]?.[2]?.maxFeeStroops).toBe(75_000_000);
	// The first two closes, through `settle`, were recorded against the channel.
	expect(await channelClose(owing, "channel")).toBe(ref("a"));
});

test("every landed transaction of the demo prints what it was charged", async () => {
	const buyer = Keypair.random().publicKey();
	const provider = Keypair.random().publicKey();
	// A landed transaction: who sent it and what it was charged.
	const landed = (source: string, stroops: bigint, seed: string) => ({
		ref: ref(seed),
		stroops,
		tx: new TransactionBuilder(new Account(source, "7"), {
			fee: "100",
			networkPassphrase: Networks.TESTNET,
		})
			.addOperation(
				Operation.payment({
					destination: provider,
					asset: Asset.native(),
					amount: "1",
				}),
			)
			.setTimeout(60)
			.build(),
	});
	const fund = landed(buyer, 202522770n, "1");
	const deliver = landed(provider, 15275772n, "2");
	const accept = landed(buyer, 8645n, "3");
	const close = landed(provider, 61376n, "4");
	const client = {
		getTransaction: async (hash: string) => {
			const found = [fund, deliver, accept, close].find((t) => t.ref === hash);
			return (found
				? {
						status: "SUCCESS",
						envelopeXdr: found.tx.toEnvelope(),
						resultXdr: { feeCharged: found.stroops },
					}
				: { status: "NOT_FOUND" }) as unknown as rpc.Api.GetTransactionResponse;
		},
	};
	const parties: Record<string, string> = {
		[provider]: "provider",
		[buyer]: "buyer",
	};
	const charged = (hash: string) => chargedText(hash, client, parties);
	const lines: string[] = [];
	await printJob(
		{
			id: "job",
			lines: [
				{
					id: "x",
					kind: "inference",
					reserved: 1,
					actual: 1,
					tokens: 1,
					refs: [ref("5")],
					fee_payer: "buyer",
					fee: 95580,
				},
				{
					id: "h",
					kind: "hire",
					reserved: 1,
					actual: 1,
					tokens: 0,
					refs: [fund.ref, deliver.ref, accept.ref],
				},
				{
					id: "v",
					kind: "voucher",
					reserved: 1,
					actual: 1,
					tokens: 1,
					refs: ["voucher:c:4"],
				},
			],
		},
		charged,
		(text) => lines.push(text),
	);
	expect(lines).toEqual([
		"  inference: 0.0000001 XLM, fee 95580 stroops paid by buyer",
		`    https://stellar.expert/explorer/testnet/tx/${ref("5")}`,
		"  hire: 0.0000001 XLM",
		`    https://stellar.expert/explorer/testnet/tx/${ref("1")}`,
		"    fee 202522770 stroops paid by buyer",
		`    https://stellar.expert/explorer/testnet/tx/${ref("2")}`,
		"    fee 15275772 stroops paid by provider",
		`    https://stellar.expert/explorer/testnet/tx/${ref("3")}`,
		"    fee 8645 stroops paid by buyer",
		"  voucher: 0.0000001 XLM",
	]);
	expect(await closeLines(close.ref, charged)).toEqual([
		`  close: https://stellar.expert/explorer/testnet/tx/${ref("4")}`,
		"  close fee 61376 stroops paid by provider",
	]);
	// A transaction that did not land says so instead of a number.
	expect(await chargedText(ref("f"), client, parties)).toBe(
		"fee unknown, transaction NOT_FOUND",
	);
	// The guided Testnet configuration is the one place the ceiling is raised.
	expect(TESTNET_CHANNEL_MAX_FEE_STROOPS).toBe(50_000_000);
});
