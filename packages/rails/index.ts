import {
	contract,
	Keypair,
	Networks,
	nativeToScVal,
} from "@stellar/stellar-sdk";
import * as rpc from "@stellar/stellar-sdk/rpc";
import { DEFAULT_ESTIMATED_LEDGER_SECONDS } from "@x402/stellar";
import type { z } from "zod";
import { hash, quote } from "../schemas/index.ts";
import { server } from "./escrow.ts";
import { settleBuyerFee } from "./fees.ts";

const { AssembledTransaction, basicNodeSigner } = contract;
export type Quote = z.infer<typeof quote>;
export const encode = (value: unknown) =>
	Buffer.from(JSON.stringify(value)).toString("base64");
export const decode = (encoded: string | null) =>
	JSON.parse(Buffer.from(encoded ?? "", "base64").toString());
/**
 * Builds, signs and verifies the sponsored payment envelope.
 *
 * This is `ExactStellarScheme.createPaymentPayload` rebuilt on the SDK, for one reason: the library signs the
 * authorization entries and then runs a verifying simulation before it returns, so when that simulation fails
 * the buyer's signature is already at the RPC and the caller never saw the envelope to save it (audit P1-2,
 * window W1). Here the signed envelope is handed to `persist` first, then verified. Whatever the verification
 * says, the draft is on disk.
 *
 * The steps and their order are the library's own: build (which simulates once, unsigned, to size the
 * resource fee), sign the auth entries, simulate again, check that no one else has to sign. The library's
 * private helpers are not copied; the diagnostics it adds to a failed simulation are not reproduced, the
 * RPC's error is thrown as it is.
 *
 * `estimatedLedgerSeconds` is the library's default and is what `expiration` is computed from.
 */
export async function sign(
	terms: Quote,
	key: string,
	persist: (encoded: string) => void = () => undefined,
	client = server(),
) {
	terms = quote.parse(terms);
	const buyer = Keypair.fromSecret(key);
	const { signAuthEntry } = basicNodeSigner(buyer, Networks.TESTNET);
	const maxLedger =
		(await client.getLatestLedger()).sequence +
		Math.ceil(terms.maxTimeoutSeconds / DEFAULT_ESTIMATED_LEDGER_SECONDS);
	const tx = await AssembledTransaction.build({
		contractId: terms.asset,
		method: "transfer",
		// SEP-41: from, to, amount (i128 in the asset's smallest unit)
		args: [
			nativeToScVal(buyer.publicKey(), { type: "address" }),
			nativeToScVal(terms.payTo, { type: "address" }),
			nativeToScVal(terms.amount, { type: "i128" }),
		],
		networkPassphrase: Networks.TESTNET,
		rpcUrl: "https://soroban-testnet.stellar.org",
		parseResultXdr: (result: unknown) => result,
	});
	const missing = tx.needsNonInvokerSigningBy();
	if (!missing.includes(buyer.publicKey()) || missing.length > 1) {
		throw new Error(
			`Expected to sign with [${buyer.publicKey()}], but got [${missing.join(", ")}]`,
		);
	}
	await tx.signAuthEntries({
		address: buyer.publicKey(),
		signAuthEntry,
		expiration: maxLedger,
	});
	// Signed from here on. On disk before the envelope goes anywhere else.
	if (!tx.built) throw new Error("signing produced no envelope");
	persist(tx.built.toXDR());
	await tx.simulate();
	const check = tx.simulation;
	if (!check) throw new Error("Sponsored payment simulation returned nothing");
	if (!rpc.Api.isSimulationSuccess(check)) {
		throw new Error(
			`Sponsored payment failed simulation: ${"error" in check ? check.error : "no result"}`,
		);
	}
	// A successful simulation rewrites `built` with the simulated resource fee and Soroban data
	// (AssembledTransaction.simulate: `this.built = assembleTransaction(...)`), keeping the signatures.
	// The envelope saved before the simulation proves the signature existed; this one is what the
	// facilitator will accept, so it replaces it on disk and is what gets returned.
	if (!tx.built) throw new Error("simulation left no envelope");
	const encoded = tx.built.toXDR();
	persist(encoded);
	const still = tx.needsNonInvokerSigningBy();
	if (still.length > 0) {
		throw new Error(`unexpected signer(s) required: [${still.join(", ")}]`);
	}
	return { x402Version: 2, payload: { transaction: encoded }, accepted: terms };
}
export const RELAY_TIMEOUT_MS = 90000;
export const BACKEND_TIMEOUT_MS = 60000;
// What a provider may spend in sequence before the buyer sees a paid response.
export const PROVIDER_BUDGET_MS = 2 * RELAY_TIMEOUT_MS + BACKEND_TIMEOUT_MS;
export async function facilitate(
	op: string,
	paymentPayload: unknown,
	paymentRequirements: Quote,
) {
	const response = await fetch(`https://www.x402.org/facilitator/${op}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			x402Version: 2,
			paymentRequirements,
			paymentPayload,
		}),
		signal: AbortSignal.timeout(RELAY_TIMEOUT_MS),
	});
	if (!response.ok) throw Error("Facilitator unavailable");
	return (await response.json()) as Record<string, unknown>;
}
export type Relay = typeof facilitate;
export async function paywall(
	req: Request,
	terms: Quote,
	credit: (ref: string, amount: number) => boolean,
	run: () => Promise<Response>,
	relay?: Relay,
	verifyReceipt: (value: unknown) => string = (value) => hash.parse(value),
) {
	// The same payment is offered twice: with the fee sponsored, and with the
	// buyer paying it.
	const offers = [terms, { ...terms, extra: { areFeesSponsored: false } }].map(
		(offer) => quote.parse(offer),
	);
	const challenge = {
		x402Version: 2,
		resource: {
			url: req.url,
			description: "Orbit Testnet",
			mimeType: "application/json",
		},
		accepts: offers,
	};
	// A refused payment returns the settler's own answer, so the buyer can tell
	// a fee ceiling from any other rejection.
	const denied = (rejection?: Record<string, unknown>) =>
		Response.json(challenge, {
			status: 402,
			headers: {
				"payment-required": encode(challenge),
				...(rejection ? { "payment-rejection": encode(rejection) } : {}),
			},
		});
	const signature = req.headers.get("payment-signature");
	if (!signature) return denied();
	const payload = decode(signature);
	const accepted = quote.safeParse(payload.accepted);
	const offer = accepted.success
		? offers.find(
				(candidate) =>
					JSON.stringify(candidate) === JSON.stringify(accepted.data),
			)
		: undefined;
	if (!offer) return denied();
	// The public facilitator sponsors every payment it settles. One whose fee
	// the buyer pays is settled without it.
	const settle = offer.extra.areFeesSponsored
		? (relay ?? facilitate)
		: (relay ?? settleBuyerFee);
	const verification = await settle("verify", payload, offer);
	if (!verification.isValid) return denied(verification);
	// Settlement can charge the buyer. Reject changed terms and invalid signatures first.
	const result = await settle("settle", payload, offer);
	if (
		result.success !== true ||
		result.network !== terms.network ||
		!credit(verifyReceipt(result.transaction), Number(terms.amount))
	)
		return denied(result.success === true ? undefined : result);
	const response = await run().catch(
		() => new Response("Backend failed", { status: 502 }),
	);
	response.headers.set("payment-response", encode(result));
	return response;
}
export async function inspect(url: string, init: RequestInit) {
	const response = await fetch(url, {
		...init,
		redirect: "error",
		signal: init.signal ?? AbortSignal.timeout(30000),
	});
	if (response.status !== 402) throw Error("Expected a payment challenge");
	const challenge = decode(response.headers.get("payment-required"));
	if (challenge.x402Version !== 2) throw Error("Expected x402 v2");
	return quote.parse(challenge.accepts[0]);
}
