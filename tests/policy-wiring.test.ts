import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { afterEach, expect, test, vi } from "vitest";
import * as mpp from "../packages/channel/index.ts";
import * as escrow from "../packages/rails/escrow.ts";
import * as rails from "../packages/rails/index.ts";
import * as policy from "../packages/rails/policy.ts";
import { USDC } from "../packages/schemas/index.ts";
import { config, Orbit } from "../packages/sdk/index.ts";
import { printJob } from "../scripts/demo-testnet.ts";

const buyer = Keypair.random();
const provider = Keypair.random();
const payTo = provider.publicKey();
const channel = StrKey.encodeContract(Buffer.alloc(32, 1));
const contract = StrKey.encodeContract(Buffer.alloc(32, 2));
const settings = {
	ORBIT_ASSET: USDC,
	ORBIT_DB: ":memory:",
	ORBIT_SECRET_KEY: buyer.secret(),
	ORBIT_PROVIDER_SECRET: provider.secret(),
	ORBIT_SPEND_POLICY: contract,
	ORBIT_PROVIDERS: [payTo, channel].join(","),
	ORBIT_CHANNEL: channel,
	ORBIT_CHUNK_PRICE: "0.0000002",
	ORBIT_COMMITMENT_SECRET: Keypair.random().secret(),
	ORBIT_ESCROW: StrKey.encodeContract(Buffer.alloc(32, 3)),
};
const terms: rails.Quote = {
	scheme: "exact",
	network: "stellar:testnet",
	payTo,
	amount: "2",
	asset: USDC,
	maxTimeoutSeconds: 60,
	extra: { areFeesSponsored: true },
};
afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

test.each(["api", "inference", "specialist"])(
	"a denied %s authorization releases the reservation without signing",
	async (kind) => {
		const orbit = new Orbit(config(settings));
		const { ledger } = orbit.options;
		const job = ledger.job("task", 2);
		const authorize = vi
			.spyOn(policy, "authorizePayment")
			.mockImplementation(async (input) => {
				expect(ledger.stats().pending).toBe(2);
				expect(input.ownerKey === buyer.secret()).toBe(true);
				expect(input.provider).toBe(payTo);
				expect(input.amount).toBe(2);
				expect(input.contract).toBe(contract);
				expect(input.day).toBe(policy.policyDay());
				throw Error("mock denial");
			});
		vi.spyOn(rails, "inspect").mockResolvedValue(terms);
		const sign = vi
			.spyOn(rails, "sign")
			.mockRejectedValue(Error("unexpected signing"));
		await expect(
			orbit.pay(job, "https://example.org", {}, kind),
		).rejects.toThrow("mock denial");
		expect(authorize).toHaveBeenCalledTimes(1);
		expect(sign).not.toHaveBeenCalled();
		const [line] = ledger.show(job).lines;
		expect(line).toMatchObject({ kind, actual: 0, refs: [] });
		expect(ledger.policyCheck(line.id)).toBeNull();
		expect(ledger.stats()).toMatchObject({
			pending: 0,
			spend: 0,
			transactions: 0,
		});
		ledger.db.close();
	},
);

test("local denial runs first and simulation never calls SpendPolicy", async () => {
	const orbit = new Orbit(config({ ...settings, ORBIT_STOP: "1" }));
	const { ledger } = orbit.options;
	const authorize = vi
		.spyOn(policy, "authorizePayment")
		.mockRejectedValue(Error("unexpected call"));
	vi.spyOn(rails, "inspect").mockResolvedValue(terms);
	await expect(
		orbit.pay(ledger.job("task", 2), "https://example.org"),
	).rejects.toThrow("denied by policy");
	const simulated = new Orbit(config({ ...settings, ORBIT_SIMULATE: "1" }));
	vi.stubGlobal(
		"fetch",
		vi.fn(async () =>
			Response.json(
				{},
				{
					headers: {
						"payment-response": rails.encode({
							success: true,
							network: terms.network,
							transaction: "mock",
						}),
					},
				},
			),
		),
	);
	const sim = simulated.options.ledger;
	const job = sim.job("task", 2);
	await simulated.pay(job, "https://example.org");
	expect(sim.stats().spend).toBe(2);
	expect(sim.policyCheck(sim.show(job).lines[0].id)).toBeNull();
	expect(authorize).not.toHaveBeenCalled();
	sim.db.close();
	ledger.db.close();
});

test("each USDC voucher waits for a separate channel authorization and prints its explorer link", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger } = orbit.options;
	const authorize = vi
		.spyOn(policy, "authorizePayment")
		.mockResolvedValueOnce({ ref: "a".repeat(64), spent: 2n })
		.mockResolvedValueOnce({ ref: "b".repeat(64), spent: 4n });
	const voucher = vi.spyOn(mpp, "voucher").mockImplementation(async () => {
		const row = ledger.db
			.prepare("SELECT id FROM lines WHERE actual IS NULL")
			.get();
		const check = ledger.policyCheck(String(row?.id));
		expect(check).toMatchObject({ provider: channel, amount: 2 });
		const stream =
			'data: {"text":"one"}\n\ndata: {"claim":"' +
			crypto.randomUUID() +
			'"}\n\ndata: {"text":"two"}\n\ndata: [DONE]\n\n';
		return {
			response: new Response(stream),
			ref: `voucher:${channel}:${check?.spent}`,
		};
	});
	const result = await orbit.infer("task", 4, vi.fn());
	expect(voucher).toHaveBeenCalledTimes(2);
	expect(
		authorize.mock.calls.map(([input]) => [input.provider, input.amount]),
	).toEqual([
		[channel, 2],
		[channel, 2],
	]);
	expect(result.lines.map((line) => line.refs)).toEqual([
		[`voucher:${channel}:2`],
		[`voucher:${channel}:4`],
	]);
	const logs: string[] = [];
	await printJob(
		result,
		async () => "unused",
		(text) => logs.push(text),
		orbit.options,
	);
	expect(logs).toEqual(
		["a", "b"].flatMap((c) => [
			"  voucher: 0.0000002 USDC",
			`    policy: https://stellar.expert/explorer/testnet/tx/${c.repeat(64)}`,
		]),
	);
	ledger.db.close();
});

test("escrow uses the provider address and records authorization before funding", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger } = orbit.options;
	vi.spyOn(orbit, "pay").mockResolvedValue(undefined);
	const authorize = vi
		.spyOn(policy, "authorizePayment")
		.mockResolvedValue({ ref: "mock-policy" });
	const hire = vi.spyOn(escrow, "hire").mockImplementation(async () => {
		const row = ledger.db
			.prepare("SELECT id FROM lines WHERE kind='hire'")
			.get();
		expect(ledger.policyCheck(String(row?.id))).toMatchObject({
			provider: payTo,
			amount: 1,
			ref: "mock-policy",
		});
		return {
			output: "mock",
			refs: ["mock-fund", "mock-deliver", "mock-accept"],
		};
	});
	const job = await orbit.run("task", 3);
	expect(authorize).toHaveBeenCalledBefore(hire);
	expect(authorize).toHaveBeenCalledTimes(1);
	expect(authorize.mock.calls[0][0].provider).toBe(payTo);
	expect(job.lines[0]).toMatchObject({
		actual: 1,
		refs: ["mock-fund", "mock-deliver", "mock-accept"],
	});
	ledger.db.close();
});

test.each(["voucher", "hire"])(
	"an unconfirmed authorization abandons the %s line before payment",
	async (kind) => {
		const orbit = new Orbit(config(settings));
		const { ledger } = orbit.options;
		vi.spyOn(orbit, "pay").mockResolvedValue(undefined);
		vi.spyOn(policy, "authorizePayment").mockRejectedValue(
			Error("Check pending transaction mock"),
		);
		const voucher = vi
			.spyOn(mpp, "voucher")
			.mockRejectedValue(Error("unexpected voucher"));
		const hire = vi
			.spyOn(escrow, "hire")
			.mockRejectedValue(Error("unexpected hire"));
		await expect(
			kind === "voucher"
				? orbit.infer("task", 2, vi.fn())
				: orbit.run("task", 3),
		).rejects.toThrow("Check pending transaction mock");
		expect(voucher).not.toHaveBeenCalled();
		expect(hire).not.toHaveBeenCalled();
		expect(ledger.db.prepare("SELECT kind,actual FROM lines").get()).toEqual({
			kind,
			actual: 0,
		});
		expect(ledger.stats()).toMatchObject({
			pending: 0,
			spend: 0,
			transactions: 0,
		});
		ledger.db.close();
	},
);
