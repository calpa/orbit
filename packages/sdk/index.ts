import { createHash, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { Keypair, type rpc } from "@stellar/stellar-sdk";
import { z } from "zod";
import { channelClose, channelMaxFee, voucher } from "../channel/index.ts";
import { events } from "../channel/stream.ts";
import { Ledger, type Submission } from "../core/index.ts";
import {
	checkTransfer,
	FailedPayment,
	hire,
	server,
	verify,
} from "../rails/escrow.ts";
import {
	FACILITATOR_FEE_CEILING_STROOPS,
	feeCeiling,
	rejectionText,
	signBuyerFee,
	sponsoredFee,
} from "../rails/fees.ts";
import {
	decode,
	encode,
	inspect,
	PROVIDER_BUDGET_MS,
	type Quote,
	sign,
} from "../rails/index.ts";
import { authorizePayment, policyDay } from "../rails/policy.ts";
import { draft, type FeeRoute, locate } from "../rails/recovery.ts";
import { asset, hash, parse, USDC, units } from "../schemas/index.ts";

// A paid fetch must outlast the provider: twice the budget the quote declares
// plus the facilitator and backend deadlines, with headroom for the transport.
function paidDeadline(maxTimeoutSeconds: number) {
	return 2 * maxTimeoutSeconds * 1000 + PROVIDER_BUDGET_MS + 60000;
}
export type OrbitOptions = {
	ledger: Ledger;
	token: string;
	sim: boolean;
	required: (name: string) => string;
	client: rpc.Server;
	rpcUrl?: string;
	channel?: string;
	channelMaxFeeStroops: number;
	port: number;
	specialistPort: number;
	backendKey?: string;
	model: string;
	hirePrice: string;
	payee?: string;
	escrow?: string;
	spendPolicy?: string;
	specialistUrl?: string;
	buyer: () => string | undefined;
	base: string;
	warn: (message: string) => void;
	database: string;
};
export function config(source: NodeJS.ProcessEnv = process.env): OrbitOptions {
	const environment = { ...source };
	function required(name: string) {
		const value = environment[name];
		if (!value) throw Error(`Set ${name}`);
		return value;
	}
	const sim = environment.ORBIT_SIMULATE === "1",
		token = asset.parse(environment.ORBIT_ASSET ?? USDC);
	const policy = {
		transaction: parse(environment.ORBIT_TX_CAP ?? "0.1"),
		daily: parse(environment.ORBIT_DAY_CAP ?? "1"),
		providers: environment.ORBIT_PROVIDERS?.split(",") ?? [],
		stop: environment.ORBIT_STOP === "1",
	};
	const database =
		environment.ORBIT_DB ?? (sim ? "demo.sqlite" : "orbit.sqlite");
	const ledger = new Ledger(
		database,
		policy,
		(sim ? "simulated:" : "testnet:") + token,
	);
	return {
		ledger,
		database,
		token,
		sim,
		required,
		client: server(environment.ORBIT_RPC_URL || undefined),
		rpcUrl: environment.ORBIT_RPC_URL || undefined,
		channel: environment.ORBIT_CHANNEL,
		// The ceiling the pinned MPP build applies to a channel close, in stroops.
		channelMaxFeeStroops: channelMaxFee(
			environment.ORBIT_CHANNEL_MAX_FEE_STROOPS,
		),
		port: Number(environment.PORT ?? 4020),
		specialistPort: Number(environment.ORBIT_SPECIALIST_PORT ?? 4021),
		backendKey: environment.ORBIT_BACKEND_KEY,
		model: environment.ORBIT_MODEL ?? "local",
		hirePrice: environment.ORBIT_HIRE_PRICE ?? "0.0000001",
		payee: environment.ORBIT_PAY_TO,
		escrow: environment.ORBIT_ESCROW,
		spendPolicy: environment.ORBIT_SPEND_POLICY || undefined,
		specialistUrl: environment.ORBIT_SPECIALIST_URL,
		buyer: () =>
			environment.ORBIT_BUYER ??
			(environment.ORBIT_SECRET_KEY
				? Keypair.fromSecret(environment.ORBIT_SECRET_KEY).publicKey()
				: undefined),
		base: environment.ORBIT_URL ?? "http://127.0.0.1:4020",
		warn: (message: string) => console.error(message),
	};
}
// JSON from a fully read body; null when the body is not JSON.
function parseJson(text: string) {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}
export class Orbit {
	constructor(readonly options = config()) {}
	// Authorize the reservation once, before any payment signature. Retries
	// replace or resend a draft on the same line without consuming more cap.
	private async reserve(
		job: string,
		kind: string,
		provider: string,
		amount: number,
	) {
		const { ledger, sim, spendPolicy, required, client } = this.options;
		const id = ledger.reserve(job, kind, provider, amount);
		if (sim || !spendPolicy) return id;
		try {
			if (ledger.policyCheck(id)) return id;
			const day = policyDay();
			const result = await authorizePayment({
				client,
				contract: spendPolicy,
				ownerKey: required("ORBIT_SECRET_KEY"),
				provider,
				amount,
				day,
			});
			ledger.recordPolicyCheck(id, { day, provider, amount, ...result });
			return id;
		} catch (error) {
			ledger.abandon(id, undefined);
			throw error;
		}
	}
	async pay(
		job: string,
		url: string,
		init: RequestInit = {},
		kind = "api",
		remaining = Infinity,
	) {
		const { ledger, token, sim } = this.options;
		ledger.assertNoPendingDraft(job);
		const terms = await inspect(url, init);
		if (terms.asset !== token) throw Error("Asset mismatch");
		const amount = units.parse(Number(terms.amount));
		if (amount > remaining) return;
		// A signature can be redeemed even when the HTTP response is lost.
		const id = await this.reserve(job, kind, terms.payTo, amount);
		let payload: unknown,
			// Set while a sponsored draft is out and its fee has not been retried.
			retry: (() => Promise<void>) | undefined,
			buyerFee = false;
		try {
			if (sim) payload = { accepted: terms, simulated: randomUUID() };
			else {
				const key = this.options.required("ORBIT_SECRET_KEY");
				const payer = Keypair.fromSecret(key).publicKey();
				const first = (await this.options.client.getLatestLedger()).sequence;
				// The signer hands the envelope to this hook after signing it and before its own verifying
				// simulation, so the sponsored draft is on disk before any signed bytes leave (audit P1-2, W1).
				const started = Date.now();
				const draftOf = (encoded: string): Submission => ({
					encoded,
					first,
					signed: draft(encoded).signed,
					started,
					hint: null,
				});
				// Inside the signer: saved before its verifying simulation sends the envelope anywhere.
				const signed = await sign(terms, key, (encoded) =>
					ledger.saveDraft(id, payer, draftOf(encoded)),
				);
				const encoded = z.string().parse(signed.payload.transaction);
				const payment = draftOf(encoded);
				// On its return: the signer saved it, so this replaces that draft with itself; when the signer
				// is a double that never calls the hook, nothing was saved and this is the save. saveDraft
				// refuses a second draft for the same job, so the already-saved case has to go through swap.
				if (ledger.submission(id)) ledger.swapDraft(id, payment);
				else ledger.saveDraft(id, payer, payment);
				const fee = await sponsoredFee(encoded, this.options.client);
				if (fee !== null && fee > FACILITATOR_FEE_CEILING_STROOPS) {
					// The facilitator would refuse it.
					this.options.warn(
						`Line ${id}: the simulated settlement fee is ${fee} stroops, above the facilitator ceiling of ${FACILITATOR_FEE_CEILING_STROOPS}. The sponsored payment was not sent; the buyer pays the fee.`,
					);
					payload = await this.buyerFee(id, terms, key, payment, true);
					buyerFee = true;
				} else {
					payload = signed;
					retry = async () => {
						payload = await this.buyerFee(id, terms, key, payment, true);
					};
				}
			}
		} catch (error) {
			// A signature may have left the process: every simulation from here on sends one. If a draft is on
			// disk the reservation stays open and the draft is what recovers it; only a failure that happened
			// before any signature existed releases the reservation. (The old code always abandoned, with the
			// comment that no signature had left; audit P1-2.)
			if (ledger.submission(id)) {
				this.options.warn(
					`Line ${id}: the payment did not complete and a signed draft is kept. Run orbit settle ${id} or orbit release ${id} after it expires.`,
				);
			} else {
				ledger.abandon(id, undefined);
			}
			throw error;
		}
		let response: Response | undefined,
			ref: string | undefined,
			sends = 0;
		while (!response) {
			let candidate: Response | undefined,
				rejection: unknown = null;
			try {
				candidate = await fetch(url, {
					...init,
					redirect: "error",
					signal:
						init.signal ??
						AbortSignal.timeout(paidDeadline(terms.maxTimeoutSeconds)),
					headers: { ...init.headers, "payment-signature": encode(payload) },
				});
				const header = candidate.headers.get("payment-rejection");
				rejection = header && candidate.status === 402 ? decode(header) : null;
			} catch {
				if (sim) break;
			}
			if (!sim && candidate?.status === 402) {
				const ceiling = feeCeiling(rejection);
				if (ceiling && retry) {
					this.options.warn(
						`Line ${id}: the facilitator refused the sponsored payment (${rejectionText(ceiling)}). Retrying once with the buyer paying the fee.`,
					);
					try {
						await retry();
					} catch (error) {
						throw Error(
							`The sponsored payment for line ${id} was refused (${rejectionText(ceiling)}) and the retry could not be signed: ${error instanceof Error ? error.message : "unknown error"}. Run orbit settle ${id} or orbit release ${id} after expiry.`,
						);
					}
					retry = undefined;
					buyerFee = true;
					sends = 0;
					continue;
				}
				// Nothing is retried past the buyer-fee payment. Its draft stays
				// for the recovery commands, and settle also finds a payment that
				// was broadcast before the refusal.
				if (buyerFee)
					throw Error(
						`The buyer-fee payment for line ${id} was not accepted (${rejectionText(rejection)}). Run orbit settle ${id} to confirm it, or orbit release ${id} after expiry.`,
					);
			}
			if (!candidate) {
				if (++sends >= 2) break;
				continue;
			}
			try {
				const header = candidate.headers.get("payment-response");
				if (!header) throw Error("Missing payment-response");
				const receipt = decode(header);
				if (receipt.success !== true || receipt.network !== terms.network)
					throw Error("Unconfirmed payment-response");
				ref = sim
					? `simulated:${z.string().parse(receipt.transaction)}`
					: hash.parse(receipt.transaction);
				response = candidate;
			} catch {
				if (sim) break;
			}
			if (++sends >= 2) break;
		}
		if (!response || !ref) {
			if (sim) {
				ledger.abandon(id, undefined);
				throw Error(`Invalid simulated payment-response for ${id}`);
			}
			throw Error(
				`Missing or invalid payment-response or lost connection. Run orbit settle ${id} or orbit release ${id} after expiry.`,
			);
		}
		if (!sim)
			ledger.db
				.prepare("UPDATE submissions SET hint=? WHERE line=?")
				.run(ref, id);
		// The receipt is accepted, so the purchase is paid and is not retried. A
		// body that cannot be read is a charge without its output: an error, never
		// a finished job with a null output. The reservation stays recoverable.
		let text: string;
		try {
			text = await response.text();
		} catch {
			if (sim) {
				// Simulated receipts cannot be settled, so release the line.
				ledger.abandon(id, undefined);
				throw Error(`Simulated paid response for ${id} could not be read.`);
			}
			throw Error(
				`Paid response for ${id} could not be read, so its output is unavailable. Run orbit settle ${id} to confirm the payment.`,
			);
		}
		const output = parseJson(text);
		const tokens = z
			.int()
			.nonnegative()
			.catch(0)
			.parse(output?.usage?.completion_tokens);
		if (sim) ledger.finish(id, amount, [ref], tokens, output);
		else {
			ledger.stagePayment(
				id,
				Keypair.fromSecret(
					this.options.required("ORBIT_SECRET_KEY"),
				).publicKey(),
				tokens,
				output,
			);
			try {
				const result = await this.settle(id, 30000);
				if (result.status === "pending")
					throw Error("Transfer not yet visible on chain");
			} catch (error) {
				throw Error(
					`${error instanceof Error ? error.message : "Unconfirmed payment"}. Check with orbit settle ${id}`,
				);
			}
		}
		if (!response.ok) throw Error("Paid but provider failed");
		return { output, amount };
	}
	// The one retry of a payment whose sponsored fee does not fit. The same
	// authorization travels in an envelope the buyer signed and pays for.
	private async buyerFee(
		id: string,
		terms: Quote,
		key: string,
		payment: Submission,
		swap: boolean,
	) {
		const payer = Keypair.fromSecret(key).publicKey();
		const keep = (encoded: string) => {
			const next = {
				...payment,
				encoded,
				signed: draft(encoded).signed,
				hint: null,
			};
			if (swap) this.options.ledger.swapDraft(id, next);
			else this.options.ledger.saveDraft(id, payer, next, "buyer");
		};
		// First inside the signer, before its simulation sends the envelope anywhere: from that moment the
		// signature can be redeemed, so the draft has to be on disk. Then again on its return, which is the
		// only save when the signer is replaced by a double that does not call the hook.
		const signed = await signBuyerFee(
			terms,
			key,
			payment.encoded,
			this.options.client,
			keep,
		);
		keep(z.string().parse(signed.payload.transaction));
		return signed;
	}
	async settle(id: string, waitMs = 0) {
		return this.resolvePayment(id, waitMs, false, false);
	}
	async release(id: string, force = false) {
		return this.resolvePayment(id, 0, true, force);
	}
	private async resolvePayment(
		id: string,
		waitMs: number,
		release: boolean,
		force: boolean,
	) {
		const { ledger, token, sim, client, buyer } = this.options;
		const line = ledger.line(id);
		if (!line) throw Error("Unknown receipt");
		if (sim || !["api", "inference", "specialist"].includes(String(line.kind)))
			throw Error("Requires a Testnet x402 receipt");
		if (line.actual !== null)
			return { id, status: line.actual === 0 ? "released" : "settled" };
		const refs = ledger.refs(id);
		const payment = ledger.submission(id);
		if (!refs.length && !payment && release) {
			const risk = "The signature could still be redeemed.";
			if (!force)
				throw Error(
					`${risk} Use orbit release ${id} --force for this legacy reservation.`,
				);
			console.error(risk);
			ledger.abandon(id, undefined);
			return { id, status: "released" };
		}
		if (refs.length !== 1) throw Error("Requires one x402 proof");
		const payer = line.payer ?? buyer();
		if (!payer) throw Error("Set ORBIT_BUYER for legacy receipts");
		const amount = units.parse(line.reserved);
		const deadline = Date.now() + waitMs;
		let delay = 500;
		const failed = new Set<string>();
		for (;;) {
			const result = payment
				? await locate(client, payment, failed)
				: { ref: refs[0] };
			if (result.ref) {
				let route: FeeRoute | false;
				try {
					route = await checkTransfer(
						result.ref,
						token,
						String(payer),
						String(line.provider),
						amount,
						client,
						Math.max(0, deadline - Date.now()),
					);
				} catch (error) {
					if (!payment || !(error instanceof FailedPayment)) throw error;
					failed.add(result.ref);
					continue;
				}
				if (route) {
					// The submitted envelope says which route paid the fee, not
					// the draft that was signed first.
					ledger.finish(
						id,
						amount,
						[result.ref],
						Number(line.tokens),
						JSON.parse(String(line.output)),
						{
							payer: route.source === payer ? "buyer" : "facilitator",
							stroops: route.charged === null ? null : Number(route.charged),
						},
					);
					return { id, status: "settled" };
				}
			}
			if (payment && result.absent) {
				const reason = result.failed
					? `Payment failed on chain (${result.failed}).`
					: null;
				if (!release)
					return {
						id,
						status: "pending",
						reason: `${reason ?? "No confirmed transfer."} Run orbit release ${id}.`,
					};
				ledger.abandon(id, payment.signed, reason);
				return { id, status: "released" };
			}
			const remaining = deadline - Date.now();
			if (remaining <= 0)
				return {
					id,
					status: "pending",
					reason:
						"No confirmed transfer. Release requires complete RPC history, expired authorization and a 30-second retry window.",
				};
			await sleep(Math.min(remaining, delay));
			delay = Math.min(delay * 2, 4000);
		}
	}
	chat(task: string, answer = "", max_tokens = 1) {
		return {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				model: this.options.model,
				messages: [
					{ role: "user", content: task },
					...(answer ? [{ role: "assistant", content: answer }] : []),
				],
				max_tokens,
			}),
		};
	}
	async infer(task: string, budget: number, emit: (s: string) => void) {
		const { ledger, base, sim } = this.options,
			job = ledger.job(task, budget);
		if (!sim) {
			const price = parse(this.options.required("ORBIT_CHUNK_PRICE"));
			const limit = Math.min(4096, Math.floor(budget / price));
			if (!limit) return ledger.show(job);
			const channel = this.options.required("ORBIT_CHANNEL");
			const buy = async (path: string, init: RequestInit) => {
				const id = await this.reserve(job, "voucher", channel, price);
				const paid = await voucher(
					ledger,
					channel,
					this.options.required("ORBIT_COMMITMENT_SECRET"),
					price,
					base + path,
					init,
				);
				ledger.record(id, paid.ref);
				return { id, ...paid };
			};
			let current = await buy("/channel", this.chat(task, "", limit));
			const stream = current.response;
			// One paid claim permits one delta. A second claim cannot replace an unused one.
			let pending = true;
			let count = 0;
			let completionTokens: number | undefined;
			for await (const event of events(stream)) {
				if (event.claim) {
					if (pending || count >= limit) throw Error("Unexpected claim");
					current = await buy(`/claim/${z.uuid().parse(event.claim)}`, {
						method: "POST",
					});
					await current.response.body?.cancel();
					pending = true;
				} else if (event.usage) {
					completionTokens = z
						.int()
						.min(0)
						.max(limit)
						.parse(event.usage.completion_tokens);
				} else {
					if (!pending) throw Error("Unexpected delta");
					const text = z.string().min(1).parse(event.text);
					ledger.finish(current.id, price, [current.ref], 1, { text });
					pending = false;
					count++;
					emit(text);
				}
			}
			if (pending) ledger.finish(current.id, price, [current.ref], 0);
			return {
				...ledger.show(job),
				chunks: count,
				completionTokens: completionTokens ?? null,
			};
		}
		let answer = "",
			left = budget;
		while (left > 0) {
			const init = this.chat(task, answer);
			const paid = await this.pay(
				job,
				`${base}/v1/chat/completions`,
				init,
				"inference",
				left,
			);
			if (!paid) break;
			const output = paid.output;
			left -= paid.amount;
			const choice = z
				.object({
					choices: z
						.array(
							z.object({
								message: z.object({ content: z.string() }),
								finish_reason: z.string().nullable(),
							}),
						)
						.min(1),
				})
				.parse(output).choices[0];
			const text = z.string().parse(choice.message.content);
			answer += text;
			emit(text);
			if (!text || choice.finish_reason !== "length") break;
		}
		return ledger.show(job);
	}
	async run(task: string, budget: number) {
		const { ledger, base, token, sim } = this.options;
		const job = ledger.job(task, budget);
		await this.pay(
			job,
			`${base}/v1/chat/completions`,
			this.chat(task),
			"inference",
		);
		await this.pay(job, `${base}/api?task=${encodeURIComponent(task)}`);
		if (this.options.specialistUrl) {
			const separator = this.options.specialistUrl.includes("?") ? "&" : "?";
			await this.pay(
				job,
				`${this.options.specialistUrl}${separator}task=${encodeURIComponent(task)}`,
				{},
				"specialist",
			);
			return ledger.show(job);
		}
		const amount = parse(this.options.hirePrice);
		const provider = sim
			? null
			: Keypair.fromSecret(this.options.required("ORBIT_PROVIDER_SECRET"));
		const id = await this.reserve(
			job,
			"hire",
			provider?.publicKey() ?? "scripted",
			amount,
		);
		const key = createHash("sha256").update(id).digest();
		const result = provider
			? await hire(
					task,
					amount,
					token,
					Keypair.fromSecret(this.options.required("ORBIT_SECRET_KEY")),
					provider,
					this.options.required("ORBIT_ESCROW"),
					(ref) => ledger.record(id, ref),
					key,
					"accept",
					this.options.client,
				)
			: {
					output: "Simulated specialist review",
					refs: ["fund", "deliver", "accept"].map(
						(op) => `simulated:${op}:${id}`,
					),
				};
		ledger.finish(id, amount, result.refs, 0, result.output);
		return ledger.show(job);
	}
	async receipt(id: string) {
		const ledger = this.options.ledger;
		const line = ledger.line(id);
		if (!line) throw Error("Unknown receipt");
		const close =
			line.kind === "voucher"
				? await channelClose(ledger, String(line.provider))
				: null;
		const settled = ledger.line(id);
		return {
			line: settled,
			policy: ledger.policyCheck(id),
			// Which route paid an x402 fee, and what it was charged once settled.
			fee: settled?.fee_payer
				? { payer: settled.fee_payer, stroops: settled.fee }
				: null,
			proofs: await Promise.all(
				[...ledger.refs(id), ...(close ? [close] : [])].map((ref) =>
					ref.includes(":")
						? {
								ref,
								status: ref.startsWith("voucher:") ? "off-chain" : "simulated",
							}
						: verify(ref, this.options.client),
				),
			),
		};
	}
}
