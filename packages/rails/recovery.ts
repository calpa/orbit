import {
	FeeBumpTransaction,
	Networks,
	type rpc,
	TransactionBuilder,
	type xdr,
} from "@stellar/stellar-sdk";
import type { Submission } from "../core/index.ts";
import { hash } from "../schemas/index.ts";

function entries(envelope: xdr.TransactionEnvelope) {
	const operations =
		envelope.type === "envelopeTypeTxFeeBump"
			? envelope.feeBump.tx.innerTx.v1.tx.operations
			: envelope.type === "envelopeTypeTx"
				? envelope.v1.tx.operations
				: [];
	return operations.flatMap(({ body }) =>
		body.type === "invokeHostFunction" ? body.invokeHostFunctionOp.auth : [],
	);
}

// The signed address credentials of an authorization entry, if it has any.
export function authorization(
	entry: xdr.SorobanAuthorizationEntry | undefined,
) {
	const credentials = entry?.credentials;
	return credentials?.type === "sorobanCredentialsAddressV2"
		? credentials.addressV2
		: credentials?.type === "sorobanCredentialsAddress"
			? credentials.address
			: undefined;
}
export function draft(encoded: string) {
	const tx = TransactionBuilder.fromXDR(encoded, Networks.TESTNET);
	const [entry] = entries(tx.toEnvelope());
	const address = authorization(entry);
	if (!address) throw Error("Missing payment authorization");
	return {
		signed: Buffer.from(tx.hash()).toString("hex"),
		expires: address.signatureExpirationLedger,
		auth: entry.toXDR("base64"),
	};
}

// Who paid a successful transaction's fee and how much it was charged, read
// from the envelope. A fee bump charges its fee source, not the inner source.
export type FeeRoute = { source: string; charged: bigint | null };
export function feeRoute(
	tx: Pick<rpc.Api.GetSuccessfulTransactionResponse, "envelopeXdr"> & {
		resultXdr?: rpc.Api.GetSuccessfulTransactionResponse["resultXdr"];
	},
): FeeRoute {
	const submitted = TransactionBuilder.fromXDR(
		tx.envelopeXdr,
		Networks.TESTNET,
	);
	return {
		source:
			submitted instanceof FeeBumpTransaction
				? submitted.feeSource
				: submitted.source,
		charged: tx.resultXdr?.feeCharged ?? null,
	};
}

// The facilitator rebuilds the transaction, preserving the signed
// authorization. A fee the buyer paid is submitted as signed, under its own hash.
export async function locate(
	client: rpc.Server,
	payment: Submission,
	failed = new Set<string>(),
) {
	const { signed, auth, expires } = draft(payment.encoded);
	if (signed !== payment.signed) throw Error("Corrupt payment record");
	const matches = (env: xdr.TransactionEnvelope) =>
		entries(env).some((e) => e.toXDR("base64") === auth);
	const lookup = await client.getTransaction(payment.hint ?? signed);
	if (
		lookup.status === "SUCCESS" &&
		matches(lookup.envelopeXdr) &&
		!failed.has(lookup.txHash)
	)
		return { ref: lookup.txHash };
	if (lookup.status === "FAILED" && matches(lookup.envelopeXdr))
		failed.add(hash.parse(lookup.txHash));
	if (
		lookup.status !== "NOT_FOUND" &&
		lookup.status !== "SUCCESS" &&
		lookup.status !== "FAILED"
	)
		return {};
	let cursor: string | undefined;
	for (;;) {
		const page: rpc.Api.GetTransactionsResponse = await client.getTransactions(
			cursor
				? { pagination: { cursor, limit: 200 } }
				: { startLedger: payment.first, pagination: { limit: 200 } },
		);
		// oldestLedger is the node's retention floor, not the page start.
		// Check coverage at entry. Later pages continue from the cursor.
		if (cursor === undefined && !(page.oldestLedger <= payment.first))
			throw Error("RPC history incomplete");
		for (const tx of page.transactions) {
			if (tx.ledger > expires) break;
			if (!matches(tx.envelopeXdr)) continue;
			// A failed invocation leaves the authorization redeemable.
			const ref = hash.parse(tx.txHash);
			if (tx.status === "FAILED") failed.add(ref);
			else if (!failed.has(ref)) return { ref };
		}
		if (
			page.transactions.length === 0 ||
			(page.transactions.at(-1)?.ledger ?? 0) > expires
		) {
			return {
				failed: failed.values().next().value,
				absent:
					(lookup.status === "NOT_FOUND" ||
						(lookup.status === "FAILED" && failed.has(lookup.txHash))) &&
					lookup.latestLedger > expires &&
					page.latestLedger > expires &&
					Date.now() - payment.started >= 30000,
			};
		}
		if (!page.cursor || page.cursor === cursor)
			throw Error("Incomplete RPC pagination");
		cursor = page.cursor;
	}
}
