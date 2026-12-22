import { createEd25519Signer } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";
import type { z } from "zod";
import { hash, quote } from "../schemas/index.ts";
import { settleBuyerFee } from "./fees.ts";
export type Quote = z.infer<typeof quote>;
export const encode = (value: unknown) =>
	Buffer.from(JSON.stringify(value)).toString("base64");
export const decode = (encoded: string | null) =>
	JSON.parse(Buffer.from(encoded ?? "", "base64").toString());
export async function sign(terms: Quote, key: string) {
	terms = quote.parse(terms);
	const client = new ExactStellarScheme(
		createEd25519Signer(key, terms.network),
	);
	return { ...(await client.createPaymentPayload(2, terms)), accepted: terms };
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
