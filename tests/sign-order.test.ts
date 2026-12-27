import type * as Sdk from "@stellar/stellar-sdk";
import { Keypair } from "@stellar/stellar-sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { XLM } from "../packages/schemas/index.ts";

/**
 * sign() was rebuilt on the SDK so that the signed envelope is saved before the verifying simulation sends
 * it (audit P1-2, W1). Every other test replaces sign() with a double, so none of them run those lines. This
 * one runs them against a double of AssembledTransaction that records the order things happen in.
 *
 * The fact the double stands in for is read from the SDK: `tx.simulate()` sends the transaction as it stands,
 * signatures included, to the RPC. build() also simulates, but before signAuthEntries() there is no signature
 * on it.
 */
const log: string[] = [];
let failVerification = false;
let signerAddress = "";

vi.mock("@stellar/stellar-sdk", async (original) => {
	const sdk = await original<typeof Sdk>();
	return {
		...sdk,
		contract: {
			...sdk.contract,
			basicNodeSigner: (kp: Sdk.Keypair) => {
				signerAddress = kp.publicKey();
				return {
					// the real one derives the address from the keypair; the double keeps it so the
					// transaction double can name the one signer sign() expects
					address: kp.publicKey(),
					signAuthEntry: () => {
						log.push("sign");
						return Promise.resolve("signed-entry" as never);
					},
					signTransaction: () => Promise.resolve("signed-tx" as never),
				};
			},
			AssembledTransaction: {
				build: async () => {
					// sign() reads tx.simulation after tx.simulate(); the SDK's simulate() mutates that
					// field, so the double does the same.
					let signed = false;
					const tx = {
						simulation: {
							transactionData: {},
							minResourceFee: "100",
							events: [],
						} as Record<string, unknown>,
						// before signing the buyer has to sign; after signAuthEntries() nobody does, which is
						// what the SDK reports and what sign() checks after its verifying simulation
						needsNonInvokerSigningBy: () => {
							log.push("needs");
							return signed ? [] : [signerAddress];
						},
						signAuthEntries: async (options: {
							signAuthEntry?: () => Promise<string>;
						}) => {
							log.push("signAuthEntries");
							// the SDK's calls the entry signer it is given; so does the double
							await options.signAuthEntry?.();
							signed = true;
						},
						built: { toXDR: () => "ENVELOPE" },
						simulate: async () => {
							log.push("simulate");
							tx.simulation = failVerification
								? { error: "nope" }
								: { transactionData: {}, minResourceFee: "100", events: [] };
							// A successful simulation rewrites `built` with the simulated fee: the SDK does
							// `this.built = assembleTransaction(this.built, this.simulation).build()`. The
							// double gives the rewritten one a different XDR, so returning the pre-simulation
							// envelope is a failure the test can see.
							if (!failVerification)
								tx.built = { toXDR: () => "ENVELOPE-FINAL" };
						},
					};
					return tx;
				},
			},
		},
	};
});

afterEach(() => {
	log.length = 0;
	failVerification = false;
	signerAddress = "";
});

const terms = {
	scheme: "exact",
	network: "stellar:testnet",
	payTo: Keypair.random().publicKey(),
	amount: "1",
	asset: XLM,
	extra: { areFeesSponsored: true },
	maxTimeoutSeconds: 60,
} as never;
const client = { getLatestLedger: async () => ({ sequence: 10 }) } as never;
// A real-shaped secret: sign() reads the public key from it before anything is mocked away.
const secret = Keypair.random().secret();

describe("sign: the envelope is saved before the verifying simulation", () => {
	it("saves the signature before the simulation sends it, then saves and returns the rewritten envelope", async () => {
		const { sign } = await import("../packages/rails/index.ts");
		const saved: string[] = [];
		const result = await sign(
			terms,
			secret,
			(encoded) => {
				log.push("persist");
				saved.push(encoded);
			},
			client,
		);
		// The signature is on disk before the simulation sends it; after the simulation the rewritten
		// envelope, the one the facilitator accepts, replaces it.
		expect(log).toEqual([
			"needs",
			"signAuthEntries",
			"sign",
			"persist",
			"simulate",
			"persist",
			"needs",
		]);
		expect(saved).toEqual(["ENVELOPE", "ENVELOPE-FINAL"]);
		expect(result.payload.transaction).toBe("ENVELOPE-FINAL");
		expect(result.x402Version).toBe(2);
	});

	it("a failing verification still leaves the envelope with persist", async () => {
		failVerification = true;
		const { sign } = await import("../packages/rails/index.ts");
		const saved: string[] = [];
		await expect(
			sign(
				terms,
				secret,
				(encoded) => {
					log.push("persist");
					saved.push(encoded);
				},
				client,
			),
		).rejects.toThrow(/failed simulation: nope/);
		expect(saved).toEqual(["ENVELOPE"]);
		expect(log).toEqual([
			"needs",
			"signAuthEntries",
			"sign",
			"persist",
			"simulate",
		]);
	});

	it("does not sign when someone else has to sign too", async () => {
		const { sign } = await import("../packages/rails/index.ts");
		const saved: string[] = [];
		// the double above reports no one else; this case needs one that reports two, so re-mock for it
		vi.doMock("@stellar/stellar-sdk", async (original) => {
			const sdk = await original<typeof Sdk>();
			return {
				...sdk,
				contract: {
					...sdk.contract,
					basicNodeSigner: () => ({
						signAuthEntry: () => "x",
						signTransaction: () => "y",
					}),
					AssembledTransaction: {
						build: async () => ({
							simulation: {},
							needsNonInvokerSigningBy: () => ["SOMEONEELSE"],
							signAuthEntries: async () => {},
							built: { toXDR: () => "ENVELOPE" },
							simulate: async () => ({}),
						}),
					},
				},
			};
		});
		vi.resetModules();
		const fresh = await import("../packages/rails/index.ts");
		await expect(
			fresh.sign(terms, secret, (encoded) => saved.push(encoded), client),
		).rejects.toThrow(/Expected to sign with/);
		expect(saved).toEqual([]);
	});
});
