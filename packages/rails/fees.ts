import { Buffer } from "node:buffer";
import { setTimeout as sleep } from "node:timers/promises";
import {
	Address,
	Keypair,
	Networks,
	rpc,
	scValToNative,
	Transaction,
	TransactionBuilder,
} from "@stellar/stellar-sdk";
import { z } from "zod";
import { checkTransfer, hasTransfer, server } from "./escrow.ts";
import type { Quote } from "./index.ts";
import { authorization } from "./recovery.ts";

// The public facilitator settles only payments whose fee it sponsors, and it
// rejects one whose simulated fee is above a ceiling it does not publish. These
// are the defaults of the reference facilitator in @x402/stellar 2.34.0. If the
// live ceiling moves, the buyer at worst pays a fee it need not have paid, or
// spends one rejected request before the retry below.
export const FACILITATOR_FEE_CEILING_STROOPS = 50_000;
export const FACILITATOR_INCLUSION_FEE_STROOPS = 100;
export const FEE_EXCEEDS_MAXIMUM =
	"invalid_exact_stellar_payload_fee_exceeds_maximum";

const answer = z.object({
	invalidReason: z.string().optional(),
	invalidMessage: z.string().optional(),
	errorReason: z.string().optional(),
	errorMessage: z.string().optional(),
	transaction: z.string().optional(),
});
// The facilitator's answer is the fee-ceiling rejection, and nothing else:
// an invalid verification, or a settlement that stopped before broadcasting.
export function feeCeiling(rejection: unknown) {
	const parsed = answer.safeParse(rejection);
	if (!parsed.success) return null;
	const { invalidReason, errorReason, transaction } = parsed.data;
	if (
		invalidReason !== FEE_EXCEEDS_MAXIMUM &&
		!(errorReason === FEE_EXCEEDS_MAXIMUM && !transaction)
	)
		return null;
	return parsed.data;
}
// Why a settler refused a payment, in its own words.
export function rejectionText(rejection: unknown) {
	const parsed = answer.safeParse(rejection);
	if (!parsed.success) return "no reason given";
	const { invalidMessage, errorMessage, invalidReason, errorReason } =
		parsed.data;
	return String(
		invalidMessage ??
			errorMessage ??
			invalidReason ??
			errorReason ??
			"no reason given",
	);
}
// The fee the facilitator would pay for a sponsored draft, computed as it
// computes it. Null when the simulation fails and only the facilitator can say.
export async function sponsoredFee(encoded: string, client = server()) {
	const simulation = await client.simulateTransaction(
		TransactionBuilder.fromXDR(encoded, Networks.TESTNET),
	);
	if (!rpc.Api.isSimulationSuccess(simulation)) return null;
	return Number(simulation.minResourceFee) + FACILITATOR_INCLUSION_FEE_STROOPS;
}

// The one retry when the sponsored fee does not fit. It carries the sponsored
// authorization unchanged, so no second signature exists to redeem, and the
// buyer is the source who pays the fee.
export async function signBuyerFee(
	terms: Quote,
	key: string,
	sponsored: string,
	client = server(),
	// Called with the signed envelope before any simulation sees it. A simulation sends the envelope, signature
	// and all, to the RPC; from that moment the signature can be redeemed, so the draft has to be on disk first.
	// Without this hook the caller saved the draft only after a successful simulation, and a failed one left a
	// spendable signature at the RPC with the reservation released (audit P1-2).
	persist?: (encoded: string) => void,
) {
	const buyer = Keypair.fromSecret(key);
	const draft = TransactionBuilder.fromXDR(sponsored, Networks.TESTNET);
	const envelope = draft.toEnvelope();
	const [operation] =
		envelope.type === "envelopeTypeTx" ? envelope.v1.tx.operations : [];
	if (!operation) throw Error("Missing payment operation");
	const unsigned = new TransactionBuilder(
		await client.getAccount(buyer.publicKey()),
		{
			fee: String(FACILITATOR_INCLUSION_FEE_STROOPS),
			networkPassphrase: Networks.TESTNET,
		},
	)
		.addOperation(operation)
		.setTimeout(terms.maxTimeoutSeconds)
		.build();
	const prepared = await client.prepareTransaction(unsigned);
	prepared.sign(buyer);
	const encoded = prepared.toXDR();
	persist?.(encoded);
	// An authorization that no longer verifies fails here. The signature has left by now, which is why the
	// draft was saved above; what is lost on a failure here is nothing, because the draft is what recovers it.
	const check = await client.simulateTransaction(prepared);
	if (!rpc.Api.isSimulationSuccess(check))
		throw Error(
			`Buyer-paid simulation failed: ${"error" in check ? check.error : "unknown error"}`,
		);
	return {
		x402Version: 2,
		payload: { transaction: prepared.toXDR() },
		accepted: { ...terms, extra: { areFeesSponsored: false } },
	};
}

// Settles a payment whose fee the buyer pays. No public facilitator has that
// route, so the provider verifies the envelope itself and broadcasts it as
// signed. It answers with the facilitator's shapes.
export async function settleBuyerFee(
	op: string,
	paymentPayload: unknown,
	requirements: Quote,
	client = server(),
): Promise<Record<string, unknown>> {
	const { network } = requirements;
	const invalid = (
		invalidReason: string,
		payer?: string,
		invalidMessage?: string,
	) => ({ isValid: false, invalidReason, payer, invalidMessage });
	const failed = (
		errorReason: string,
		transaction = "",
		payer?: string,
		errorMessage?: string,
	) => ({
		success: false,
		network,
		transaction,
		errorReason,
		errorMessage,
		payer,
	});
	let transaction = "";
	try {
		const parsed = z
			.object({
				x402Version: z.literal(2),
				payload: z.object({ transaction: z.string() }),
			})
			.safeParse(paymentPayload);
		if (!parsed.success)
			return invalid("invalid_exact_stellar_payload_malformed");
		const tx = TransactionBuilder.fromXDR(
			parsed.data.payload.transaction,
			Networks.TESTNET,
		);
		if (!(tx instanceof Transaction))
			return invalid("invalid_exact_stellar_payload_malformed");
		const { source: payer } = tx;
		// The source pays the fee, so a payment is refused unless every part of
		// it is the one the buyer signed.
		const refuse = (invalidReason: string) => invalid(invalidReason, payer);
		const envelope = tx.toEnvelope();
		if (envelope.type !== "envelopeTypeTx")
			return refuse("invalid_exact_stellar_payload_malformed");
		const [operation] = envelope.v1.tx.operations;
		const host =
			operation?.body.type === "invokeHostFunction"
				? operation.body.invokeHostFunctionOp
				: undefined;
		const call = host?.hostFunction;
		if (
			envelope.v1.tx.operations.length !== 1 ||
			call?.type !== "hostFunctionTypeInvokeContract"
		)
			return refuse("invalid_exact_stellar_payload_wrong_operation");
		const invoke = call.invokeContract;
		const [from, to, amount] = invoke.args.map((arg) => scValToNative(arg));
		if (
			Address.fromScAddress(invoke.contractAddress).toString() !==
				requirements.asset ||
			Buffer.from(invoke.functionName.bytes).toString() !== "transfer" ||
			invoke.args.length !== 3
		)
			return refuse("invalid_exact_stellar_payload_wrong_operation");
		if (
			from !== payer ||
			to !== requirements.payTo ||
			amount !== BigInt(requirements.amount)
		)
			return refuse("invalid_exact_stellar_payload_wrong_amount");
		const authorized = host?.auth.some((entry) => {
			const credentials = authorization(entry);
			return (
				credentials !== undefined &&
				credentials.signature.type !== "scvVoid" &&
				Address.fromScAddress(credentials.address).toString() === payer
			);
		});
		const signedEnvelope = tx.signatures.some((signature) =>
			Keypair.fromPublicKey(payer).verify(
				tx.hash(),
				signature.signature.toBytes(),
			),
		);
		if (!authorized || !signedEnvelope)
			return refuse("invalid_exact_stellar_payload_missing_payer_signature");
		const simulation = await client.simulateTransaction(tx);
		if (!rpc.Api.isSimulationSuccess(simulation))
			return invalid("invalid_exact_stellar_payload_simulation_failed", payer);
		// A system event has no body; only contract events can carry a transfer.
		const transfers = simulation.events.flatMap(({ event }) =>
			"body" in event ? [event] : [],
		);
		if (
			!hasTransfer(
				transfers,
				requirements.asset,
				payer,
				requirements.payTo,
				Number(requirements.amount),
			)
		)
			return invalid("invalid_exact_stellar_payload_no_transfer_events", payer);
		if (op === "verify") return { isValid: true, payer };
		transaction = Buffer.from(tx.hash()).toString("hex");
		let sent = await client.sendTransaction(tx);
		if (sent.status === "TRY_AGAIN_LATER") {
			await sleep(1000);
			sent = await client.sendTransaction(tx);
		}
		// DUPLICATE: this exact envelope was already broadcast by an earlier attempt.
		if (sent.status !== "PENDING" && sent.status !== "DUPLICATE")
			return failed(
				"settle_exact_stellar_transaction_submission_failed",
				"",
				payer,
				`Soroban RPC sendTransaction returned status ${sent.status}`,
			);
		// Look first, then once per ledger until the authorization's time is up.
		for (let attempt = 0; ; attempt++) {
			const result = await client.getTransaction(transaction);
			if (result.status === "SUCCESS")
				return (await checkTransfer(
					transaction,
					requirements.asset,
					payer,
					requirements.payTo,
					Number(requirements.amount),
					client,
				))
					? { success: true, transaction, network, payer }
					: failed(
							"settle_exact_stellar_transfer_mismatch",
							transaction,
							payer,
						);
			if (result.status === "FAILED")
				return failed(
					"settle_exact_stellar_transaction_failed",
					transaction,
					payer,
				);
			if (attempt === 40)
				return failed(
					"settle_exact_stellar_transaction_unconfirmed",
					transaction,
					payer,
				);
			await sleep(1500);
		}
	} catch (error) {
		return failed(
			"unexpected_settle_error",
			transaction,
			undefined,
			error instanceof Error ? error.message : String(error),
		);
	}
}
