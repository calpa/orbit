import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import {
	Address,
	Contract,
	type Keypair,
	Networks,
	rpc,
	StrKey,
	scValToNative,
	TransactionBuilder,
	nativeToScVal as val,
	type xdr,
} from "@stellar/stellar-sdk";
import { hash } from "../schemas/index.ts";
import { feeRoute } from "./recovery.ts";
export const server = (url?: string) =>
	new rpc.Server(url ?? "https://soroban-testnet.stellar.org");
export async function verify(ref: string, client = server()) {
	const result = await client.getTransaction(hash.parse(ref));
	return { ref, status: result.status };
}
const digest = (s: string) => createHash("sha256").update(s).digest();
export async function hire(
	task: string,
	amount: number,
	asset: string,
	buyer: Keypair,
	provider: Keypair,
	contract: string,
	record: (ref: string) => void,
	id: Buffer,
	mode: "accept" | "review-timeout" | "missed-delivery" = "accept",
	client = server(),
) {
	const address = (s: string) => new Address(s).toScVal();
	const invoke = async (
		key: Keypair,
		method: string,
		...args: ReturnType<typeof val>[]
	) => {
		const tx = new TransactionBuilder(
			await client.getAccount(key.publicKey()),
			{ fee: "10000", networkPassphrase: Networks.TESTNET },
		)
			.addOperation(new Contract(contract).call(method, val(id), ...args))
			.setTimeout(90)
			.build();
		const prepared = await client.prepareTransaction(tx);
		prepared.sign(key);
		const ref = Buffer.from(prepared.hash()).toString("hex");
		// A network timeout after broadcast must leave a traceable proof.
		record(ref);
		const sent = await client.sendTransaction(prepared);
		if (sent.status !== "PENDING") throw Error(`Submission ${sent.status}`);
		for (let attempt = 0; attempt < 40; attempt++) {
			await sleep(1500);
			const result = await client.getTransaction(ref);
			if (result.status === "SUCCESS") return ref;
			if (result.status === "FAILED") throw Error("Escrow transaction failed");
		}
		throw Error(`Check pending transaction ${ref}`);
	};
	const now = Math.floor(Date.now() / 1000);
	const due = mode === "accept" ? 600 : 60;
	const review = mode === "accept" ? 1200 : 75;
	const deadline = (n: number) => val(BigInt(now + n), { type: "u64" });
	const fund = await invoke(
		buyer,
		"fund",
		address(buyer.publicKey()),
		address(provider.publicKey()),
		address(asset),
		val(BigInt(amount), { type: "i128" }),
		val(digest(task)),
		deadline(due),
		deadline(review),
	);
	const refundAfter = async (ref: string, seconds: number) => {
		for (let attempt = 0; attempt < 60; attempt++) {
			const tx = await client.getTransaction(ref);
			if (Number(tx.latestLedgerCloseTime) >= now + seconds) {
				const refund = await invoke(
					buyer,
					"refund",
					address(buyer.publicKey()),
				);
				if (
					!(await checkTransfer(
						refund,
						asset,
						contract,
						buyer.publicKey(),
						amount,
						client,
						30000,
					))
				)
					throw Error("Unconfirmed refund");
				return refund;
			}
			await sleep(2000);
		}
		throw Error("Refund deadline not observed");
	};
	if (mode === "missed-delivery") {
		return {
			output: "No delivery",
			refs: [fund, await refundAfter(fund, due)],
		};
	}
	const output = `Scripted review: ${task.trim().split(/\s+/).length} words in brief`;
	const deliver = await invoke(
		provider,
		"deliver",
		val(digest(output)),
		address(provider.publicKey()),
	);
	if (mode === "review-timeout") {
		return {
			output,
			refs: [fund, deliver, await refundAfter(deliver, review)],
		};
	}
	const accept = await invoke(buyer, "accept", address(buyer.publicKey()));
	return { output, refs: [fund, deliver, accept] };
}
export class FailedPayment extends Error {}
// One transfer event of `amount` from `from` to `to` of `token`.
export const hasTransfer = (
	events: xdr.ContractEvent[],
	token: string,
	from: string,
	to: string,
	amount: number,
) =>
	events.some((e) => {
		if (
			!e.contractId ||
			StrKey.encodeContract(e.contractId.value) !== token ||
			e.body.type !== "v0"
		)
			return false;
		const [action, payer, recipient] = e.body.v0.topics.map((t) =>
			scValToNative(t),
		);
		return (
			action === "transfer" &&
			payer === from &&
			recipient === to &&
			scValToNative(e.body.v0.data) === BigInt(amount)
		);
	});
export async function checkTransfer(
	ref: string,
	token: string,
	from: string,
	to: string,
	amount: number,
	client = server(),
	waitMs = 0,
) {
	const deadline = Date.now() + waitMs;
	let delay = 500;
	let tx = await client.getTransaction(hash.parse(ref));
	// @stellar/stellar-sdk/lib/esm/rpc/api.d.ts:63-67,413 lists NOT_FOUND for
	// lookups and TRY_AGAIN_LATER for submissions. Tolerate either on lookup.
	while (["NOT_FOUND", "TRY_AGAIN_LATER"].includes(tx.status)) {
		const remaining = deadline - Date.now();
		if (remaining <= 0) return false;
		await sleep(Math.min(delay, remaining));
		delay = Math.min(4000, delay * 2);
		tx = await client.getTransaction(ref);
	}
	if (tx.status === "FAILED") throw new FailedPayment("Failed payment");
	if (tx.status !== "SUCCESS") throw Error("Unknown payment status");
	if (!hasTransfer(tx.events.contractEventsXdr.flat(), token, from, to, amount))
		throw Error("Receipt does not match transfer");
	return feeRoute(tx);
}
