import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
	Account,
	Address,
	Contract,
	Keypair,
	Networks,
	nativeToScVal,
	StrKey,
	TransactionBuilder,
	xdr,
} from "@stellar/stellar-sdk";
import { afterEach, expect, test, vi } from "vitest";
import { cli } from "../apps/cli/index.ts";
import { voucher } from "../packages/channel/index.ts";
import { Ledger } from "../packages/core/index.ts";
import * as rails from "../packages/rails/index.ts";
import { XLM } from "../packages/schemas/index.ts";
import { config, Orbit } from "../packages/sdk/index.ts";

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});
const buyer = Keypair.random(),
	provider = Keypair.random().publicKey();
const settings = {
	ORBIT_DB: ":memory:",
	ORBIT_ASSET: XLM,
	ORBIT_PROVIDERS: provider,
	ORBIT_SECRET_KEY: buyer.secret(),
};
const ref = "a".repeat(64);
function transfer(amount = 1) {
	return {
		status: "SUCCESS",
		events: {
			contractEventsXdr: [
				[
					{
						contractId: { value: StrKey.decodeContract(XLM) },
						body: {
							type: "v0",
							v0: {
								topics: [
									nativeToScVal("transfer"),
									new Address(buyer.publicKey()).toScVal(),
									new Address(provider).toScVal(),
								],
								data: nativeToScVal(BigInt(amount), { type: "i128" }),
							},
						},
					},
				],
			],
		},
	};
}
const challenge = {
	scheme: "exact",
	network: "stellar:testnet",
	payTo: provider,
	amount: "1",
	asset: XLM,
	extra: { areFeesSponsored: true },
	maxTimeoutSeconds: 60,
};

// Synthetic authorization and envelopes for the fake facilitator.
function envelope(sequence: string, nonce = 1n) {
	const op = new Contract(XLM).call("transfer");
	if (op.body.type !== "invokeHostFunction") throw Error();
	const host = op.body.invokeHostFunctionOp;
	if (host.hostFunction.type !== "hostFunctionTypeInvokeContract")
		throw Error();
	host.auth.push(
		new xdr.SorobanAuthorizationEntry({
			credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
				new xdr.SorobanAddressCredentials({
					address: new Address(buyer.publicKey()).toScAddress(),
					nonce,
					signatureExpirationLedger: 20,
					signature: nativeToScVal("fake"),
				}),
			),
			rootInvocation: new xdr.SorobanAuthorizedInvocation({
				function:
					xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
						host.hostFunction.invokeContract,
					),
				subInvocations: [],
			}),
		}),
	);
	return new TransactionBuilder(new Account(buyer.publicKey(), sequence), {
		fee: "100",
		networkPassphrase: Networks.TESTNET,
	})
		.addOperation(op)
		.setTimeout(0)
		.build();
}
const encoded = envelope("1").toXDR(),
	submitted = envelope("2").toEnvelope();
function fakeSigner(orbit: Orbit) {
	vi.spyOn(orbit.options.client, "getLatestLedger").mockResolvedValue({
		sequence: 10,
	} as never);
	return vi
		.spyOn(rails, "sign")
		.mockResolvedValue({ payload: { transaction: encoded } } as never);
}
test("fake RPC retries NOT_FOUND and TRY_AGAIN_LATER without signing again", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger, client } = orbit.options;
	const sign = fakeSigner(orbit);
	const request = vi
		.fn()
		.mockResolvedValueOnce(
			new Response(null, {
				status: 402,
				headers: {
					"payment-required": rails.encode({
						x402Version: 2,
						accepts: [challenge],
					}),
				},
			}),
		)
		.mockResolvedValueOnce(
			Response.json(
				{ usage: { completion_tokens: 1 } },
				{
					headers: {
						"payment-response": rails.encode({
							success: true,
							network: challenge.network,
							transaction: ref,
						}),
					},
				},
			),
		);
	vi.stubGlobal("fetch", request);
	vi.spyOn(client, "getTransactions").mockResolvedValue({
		transactions: [],
		oldestLedger: 1,
	} as never);
	const rpc = vi
		.spyOn(client, "getTransaction")
		.mockResolvedValueOnce({ status: "NOT_FOUND" } as never)
		.mockResolvedValueOnce({ status: "TRY_AGAIN_LATER" } as never)
		.mockResolvedValue({
			...transfer(),
			txHash: ref,
			envelopeXdr: submitted,
		} as never);
	await orbit.pay(ledger.job("task", 1), "https://example.org");
	expect(rpc).toHaveBeenCalledTimes(4);
	expect(sign).toHaveBeenCalledTimes(1);
	expect(ledger.stats()).toMatchObject({ spend: 1, pending: 0, tokens: 1 });
});
test("the voucher fetch carries a timeout signal", async () => {
	const ledger = new Ledger(
		":memory:",
		{ transaction: 1, daily: 1, providers: [], stop: false },
		`testnet:${XLM}`,
	);
	// A bare 402 offers no challenge, so the MPP client stops after one request.
	const request = vi
		.fn()
		.mockResolvedValue(new Response(null, { status: 402 }));
	vi.stubGlobal("fetch", request);
	await expect(
		voucher(
			ledger,
			StrKey.encodeContract(Buffer.alloc(32, 1)),
			Keypair.random().secret(),
			1,
			"https://example.org",
			{},
		),
	).rejects.toThrow(/No method found/);
	expect(request).toHaveBeenCalledTimes(1);
	const init = request.mock.calls[0]?.[1] as RequestInit | undefined;
	expect(init?.signal).toBeInstanceOf(AbortSignal);
	expect(init?.signal?.aborted).toBe(false);
});
test("the payment-bearing fetch carries a timeout signal", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger, client } = orbit.options;
	fakeSigner(orbit);
	vi.spyOn(rails, "inspect").mockResolvedValue(challenge as rails.Quote);
	const inits: (RequestInit | undefined)[] = [];
	const request = vi
		.fn()
		.mockImplementation(async (_url: string, init?: RequestInit) => {
			inits.push(init);
			return Response.json(
				{ usage: { completion_tokens: 1 } },
				{
					headers: {
						"payment-response": rails.encode({
							success: true,
							network: challenge.network,
							transaction: ref,
						}),
					},
				},
			);
		});
	vi.stubGlobal("fetch", request);
	vi.spyOn(client, "getTransactions").mockResolvedValue({
		transactions: [],
		oldestLedger: 1,
	} as never);
	vi.spyOn(client, "getTransaction").mockResolvedValue({
		...transfer(),
		txHash: ref,
		envelopeXdr: submitted,
	} as never);
	await orbit.pay(ledger.job("task", 1), "https://example.org");
	const paid = inits.filter(
		(init) =>
			init?.headers &&
			"payment-signature" in (init.headers as Record<string, string>),
	);
	expect(paid).toHaveLength(1);
	expect(paid[0]?.signal).toBeInstanceOf(AbortSignal);
	expect(paid[0]?.signal?.aborted).toBe(false);
});
test("the payment-required probe carries a timeout signal", async () => {
	const request = vi.fn().mockResolvedValue(
		new Response(null, {
			status: 402,
			headers: {
				"payment-required": rails.encode({
					x402Version: 2,
					accepts: [challenge],
				}),
			},
		}),
	);
	vi.stubGlobal("fetch", request);
	await rails.inspect("https://example.org", {});
	expect(request).toHaveBeenCalledTimes(1);
	const init = request.mock.calls[0]?.[1] as RequestInit | undefined;
	expect(init?.signal).toBeInstanceOf(AbortSignal);
	expect(init?.signal?.aborted).toBe(false);
});
const receipt = {
	headers: {
		"payment-response": rails.encode({
			success: true,
			network: challenge.network,
			transaction: ref,
		}),
	},
};
// A live-mode buyer whose fake quote is answered by a confirming chain.
function liveBuyer(quote: unknown = challenge) {
	const orbit = new Orbit(config(settings));
	const { client } = orbit.options;
	fakeSigner(orbit);
	vi.spyOn(rails, "inspect").mockResolvedValue(quote as rails.Quote);
	vi.spyOn(client, "getTransactions").mockResolvedValue({
		transactions: [],
		oldestLedger: 1,
	} as never);
	vi.spyOn(client, "getTransaction").mockResolvedValue({
		...transfer(),
		txHash: ref,
		envelopeXdr: submitted,
	} as never);
	return orbit;
}
// Replaces fetch with a recorder; `answer` builds every response.
function fakeWire(answer: (init?: RequestInit) => Response) {
	const inits: (RequestInit | undefined)[] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (_url: string, init?: RequestInit) => {
			inits.push(init);
			return answer(init);
		}),
	);
	return inits;
}
test("the paid fetch deadline outlasts the provider's declared budget", async () => {
	// Maps every derived signal to the deadline it was created with.
	const timeouts = new Map<AbortSignal, number>();
	vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
		const signal = new AbortController().signal;
		timeouts.set(signal, ms);
		return signal;
	});
	let previous = 0;
	// The quote schema allows 1 to 120 seconds.
	for (const maxTimeoutSeconds of [1, 120]) {
		const orbit = liveBuyer({ ...challenge, maxTimeoutSeconds });
		const inits = fakeWire(() => Response.json({}, receipt));
		await orbit.pay(orbit.options.ledger.job("task", 1), "https://example.org");
		// The quote probe is mocked, so the only request is the paid fetch.
		const ms = timeouts.get(inits[0]?.signal as AbortSignal) ?? 0;
		// Longer than facilitator verify, settle and backend inference together.
		expect(ms).toBeGreaterThan(rails.PROVIDER_BUDGET_MS);
		// A larger declared budget buys a longer deadline.
		expect(ms).toBeGreaterThan(previous);
		previous = ms;
	}
});
test("a caller signal replaces the derived deadline", async () => {
	const orbit = liveBuyer();
	const timeout = vi.spyOn(AbortSignal, "timeout");
	const inits = fakeWire(() => Response.json({}, receipt));
	const signal = new AbortController().signal;
	await orbit.pay(orbit.options.ledger.job("task", 1), "https://example.org", {
		signal,
	});
	expect(inits[0]?.signal).toBe(signal);
	expect(timeout).not.toHaveBeenCalled();
});
test("an invalid paid response is retried with the same signed payload", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger, client } = orbit.options;
	const sign = fakeSigner(orbit);
	vi.spyOn(rails, "inspect").mockResolvedValue(challenge as rails.Quote);
	const request = vi
		.fn()
		.mockResolvedValueOnce(new Response(null, { status: 502 }))
		.mockResolvedValueOnce(
			Response.json(
				{ usage: { completion_tokens: 1 } },
				{
					headers: {
						"payment-response": rails.encode({
							success: true,
							network: challenge.network,
							transaction: ref,
						}),
					},
				},
			),
		);
	vi.stubGlobal("fetch", request);
	vi.spyOn(client, "getTransactions").mockResolvedValue({
		transactions: [],
		oldestLedger: 1,
	} as never);
	vi.spyOn(client, "getTransaction").mockResolvedValue({
		...transfer(),
		txHash: ref,
		envelopeXdr: submitted,
	} as never);
	await orbit.pay(ledger.job("task", 1), "https://example.org");
	expect(request).toHaveBeenCalledTimes(2);
	expect(sign).toHaveBeenCalledTimes(1);
	expect(ledger.stats()).toMatchObject({ spend: 1, pending: 0 });
});

test("a paid response stores the transaction hash as the recovery hint", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger, client } = orbit.options;
	fakeSigner(orbit);
	vi.spyOn(rails, "inspect").mockResolvedValue(challenge as rails.Quote);
	vi.stubGlobal(
		"fetch",
		vi.fn().mockResolvedValue(
			Response.json(
				{ usage: { completion_tokens: 1 } },
				{
					headers: {
						"payment-response": rails.encode({
							success: true,
							network: challenge.network,
							transaction: ref,
						}),
					},
				},
			),
		),
	);
	vi.spyOn(client, "getTransactions").mockResolvedValue({
		transactions: [],
		oldestLedger: 1,
	} as never);
	vi.spyOn(client, "getTransaction").mockResolvedValue({
		...transfer(),
		txHash: ref,
		envelopeXdr: submitted,
	} as never);
	await orbit.pay(ledger.job("task", 1), "https://example.org");
	const stored = ledger.db.prepare("SELECT hint FROM submissions").get() as
		| { hint: string | null }
		| undefined;
	expect(stored?.hint).toBe(ref);
});

// The message a promise rejects with, or RESOLVED when it does not.
async function rejection(promise: Promise<unknown>) {
	try {
		await promise;
		return "RESOLVED";
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
}
test("a paid body that cannot be read is an error, not a null output", async () => {
	// The receipt arrives at once; the body stops when the caller's signal fires.
	const inits = fakeWire(
		(init) =>
			new Response(
				new ReadableStream({
					start(controller) {
						init?.signal?.addEventListener("abort", () =>
							controller.error(Error("cut off")),
						);
					},
				}),
				receipt,
			),
	);
	const orbit = liveBuyer();
	const { ledger } = orbit.options;
	const url = "https://example.org";
	const job = ledger.job("task", 1);
	const message = await rejection(
		orbit.pay(job, url, { signal: AbortSignal.timeout(10) }),
	);
	// The quote probe is mocked, so the only request is the paid fetch.
	expect(inits).toHaveLength(1);
	const line = String(
		ledger.db.prepare("SELECT id FROM lines WHERE job=?").get(job)?.id,
	);
	expect(message).toBe(
		`Paid response for ${line} could not be read, so its output is unavailable. Run orbit settle ${line} to confirm the payment.`,
	);
	// Paid once, never bought again, and left pending for orbit settle.
	expect(ledger.stats()).toMatchObject({ spend: 0, pending: 1 });
	expect(ledger.submission(line)?.hint).toBe(ref);
	await expect(orbit.settle(line)).resolves.toEqual({
		id: line,
		status: "settled",
	});
	// The raw row stores the missing output as the JSON text null.
	expect(ledger.line(line)).toMatchObject({
		actual: 1,
		tokens: 0,
		output: "null",
	});
	expect(ledger.stats()).toMatchObject({ spend: 1, pending: 0 });
	// A simulated receipt cannot be settled, so the line is released instead.
	const simulated = new Orbit(config({ ...settings, ORBIT_SIMULATE: "1" }));
	const simulatedLedger = simulated.options.ledger;
	const simulatedJob = simulatedLedger.job("task", 1);
	const simulatedMessage = await rejection(
		simulated.pay(simulatedJob, url, { signal: AbortSignal.timeout(10) }),
	);
	const simulatedLine = String(
		simulatedLedger.db
			.prepare("SELECT id FROM lines WHERE job=?")
			.get(simulatedJob)?.id,
	);
	expect(simulatedMessage).toBe(
		`Simulated paid response for ${simulatedLine} could not be read.`,
	);
	expect(simulatedLedger.line(simulatedLine)).toMatchObject({
		actual: 0,
		output: null,
	});
	expect(simulatedLedger.stats()).toMatchObject({ spend: 0, pending: 0 });
});
test("a paid body that is not JSON still settles and reports the failure", async () => {
	// The provider's own 502 carries a valid receipt and plain text.
	fakeWire(
		() =>
			new Response("Backend failed", { status: 502, headers: receipt.headers }),
	);
	const orbit = liveBuyer();
	const { ledger } = orbit.options;
	await expect(
		orbit.pay(ledger.job("task", 1), "https://example.org"),
	).rejects.toThrow("Paid but provider failed");
	expect(ledger.stats()).toMatchObject({ spend: 1, pending: 0 });
});

test("settle preserves pending principal until a matching transfer and is idempotent", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger, client } = orbit.options;
	const id = ledger.reserve(ledger.job("task", 1), "api", provider, 1);
	ledger.record(id, ref);
	const before = ledger.line(id);
	const rpc = vi
		.spyOn(client, "getTransaction")
		.mockResolvedValueOnce({ status: "NOT_FOUND" } as never)
		.mockResolvedValueOnce(transfer(2) as never)
		.mockResolvedValue(transfer() as never);
	const settle = () => cli(["settle", id], orbit);
	expect(await settle()).toMatchObject({ status: "pending" });
	await expect(settle()).rejects.toThrow(/match/);
	expect(ledger.line(id)).toEqual(before);
	expect(await settle()).toEqual(await settle());
	expect(rpc).toHaveBeenCalledTimes(3);
	expect(ledger.stats()).toMatchObject({ spend: 1, pending: 0 });
});
test("version zero upgrade preserves reservations and refuses future versions", () => {
	const directory = mkdtempSync(join(tmpdir(), "orbit-"));
	try {
		const source = { ...settings, ORBIT_DB: join(directory, "ledger.sqlite") };
		const legacy = new DatabaseSync(source.ORBIT_DB);
		legacy.exec(
			"CREATE TABLE lines(id TEXT PRIMARY KEY,job TEXT,kind TEXT,provider TEXT,reserved INTEGER,actual INTEGER,day TEXT,tokens INTEGER DEFAULT 0,proof TEXT,output TEXT);INSERT INTO lines(id,reserved) VALUES('legacy',1)",
		);
		legacy.close();
		const { ledger } = config(source);
		expect(ledger.line("legacy")).toMatchObject({ reserved: 1, payer: null });
		expect(ledger.db.prepare("PRAGMA user_version").get()?.user_version).toBe(
			3,
		);
		ledger.db.exec("PRAGMA user_version=4");
		ledger.db.close();
		expect(() => config(source)).toThrow(/schema version 4/);
	} finally {
		rmSync(directory, { recursive: true });
	}
});

async function interrupted(mode: string, cap = 1) {
	const orbit = new Orbit(config(settings));
	const { ledger, client } = orbit.options;
	const job = ledger.job("lost", cap);
	fakeSigner(orbit);
	vi.spyOn(rails, "inspect").mockResolvedValue(challenge as rails.Quote);
	let saved = false;
	vi.stubGlobal("fetch", async () => {
		const payment = ledger.db.prepare("SELECT line FROM submissions").get();
		const id = String(payment?.line);
		saved =
			ledger.submission(id)?.encoded === encoded &&
			ledger.refs(id).length === 1 &&
			ledger.line(id)?.payer === buyer.publicKey();
		if (mode === "lost") throw Error("connection reset");
		return mode === "missing"
			? new Response(null, { status: 402 })
			: new Response(null, { headers: { "payment-response": "!" } });
	});
	const error = await orbit.pay(job, "https://example.org").catch((e) => e);
	expect(saved).toBe(true);
	const id = String(ledger.db.prepare("SELECT id FROM lines").get()?.id);
	expect(error.message).toContain(`orbit settle ${id}`);
	expect(() => ledger.reserve(job, "api", provider, cap)).toThrow(
		"Budget exceeded",
	);
	const rpc = vi
		.spyOn(client, "getTransaction")
		.mockImplementation(
			async (h) =>
				(h === ref
					? { ...transfer(), txHash: ref, envelopeXdr: submitted }
					: { status: "NOT_FOUND", latestLedger: 21 }) as never,
		);
	const scan = vi.spyOn(client, "getTransactions").mockResolvedValue({
		oldestLedger: 1,
		latestLedger: 21,
		transactions: [{ ledger: 12, envelopeXdr: submitted, txHash: ref }],
	} as never);
	return { orbit, id, ledger, job, rpc, scan };
}
test.each(["missing", "malformed", "lost"])(
	"recover %s response from fake sponsored envelope",
	async (mode) => {
		const { orbit, id, ledger, rpc } = await interrupted(mode);
		expect(
			await cli([mode === "missing" ? "release" : "settle", id], orbit),
		).toEqual({ id, status: "settled" });
		expect(rpc).toHaveBeenCalledWith(ref);
		expect(ledger.refs(id)).toEqual([ref]);
		expect(ledger.stats()).toMatchObject({ spend: 1, pending: 0 });
	},
);
test("lost response blocks another purchase on the job until settlement", async () => {
	const { orbit, id, job, ledger, rpc } = await interrupted("lost", 2);
	const pay = () => orbit.pay(job, "https://example.org");
	const next = envelope("4", 2n);
	const transaction = "b".repeat(64);
	vi.mocked(rails.sign).mockResolvedValue({
		payload: { transaction: next.toXDR() },
	} as never);
	vi.stubGlobal("fetch", async () =>
		Response.json(
			{ ok: true },
			{
				headers: {
					"payment-response": rails.encode({
						success: true,
						network: challenge.network,
						transaction,
					}),
				},
			},
		),
	);

	await expect(pay()).rejects.toThrow(
		`orbit settle ${id} or orbit release ${id}`,
	);
	expect(rails.inspect).toHaveBeenCalledTimes(1);
	expect(rails.sign).toHaveBeenCalledTimes(1);
	expect(ledger.show(job).lines).toHaveLength(1);
	expect(await orbit.settle(id)).toEqual({ id, status: "settled" });
	expect(ledger.stats()).toMatchObject({ spend: 1, pending: 0 });

	rpc.mockResolvedValue({
		...transfer(),
		txHash: transaction,
		envelopeXdr: next.toEnvelope(),
	} as never);
	await expect(pay()).resolves.toMatchObject({ amount: 1 });
	expect(ledger.stats()).toMatchObject({ spend: 2, pending: 0 });
});

test("overlapping payments retry one signed payload per job", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger } = orbit.options;
	const job = ledger.job("overlap", 2);
	fakeSigner(orbit).mockResolvedValueOnce({
		payload: { transaction: envelope("4", 2n).toXDR() },
	} as never);
	vi.spyOn(rails, "inspect").mockResolvedValue(challenge as rails.Quote);
	const send = vi.fn().mockRejectedValue(Error("connection reset"));
	vi.stubGlobal("fetch", send);
	const pay = () => orbit.pay(job, "https://example.org");
	await Promise.allSettled([pay(), pay()]);
	expect(rails.sign).toHaveBeenCalledTimes(2);
	const signatures = new Set(
		send.mock.calls
			.map(
				([, init]) => (init as RequestInit).headers as Record<string, string>,
			)
			.map((headers) => headers["payment-signature"]),
	);
	expect(send).toHaveBeenCalledTimes(2);
	expect(signatures.size).toBe(1);
	expect(ledger.stats()).toMatchObject({ spend: 0, pending: 1 });
});

test.each(["constant", "advancing"])(
	"settle follows two RPC cursors with %s oldestLedger",
	async (history) => {
		const { orbit, id, scan, ledger } = await interrupted("lost");
		const other = envelope("3", 2n).toEnvelope();
		for (const [ledgerNumber, cursor] of [
			[10, "a"],
			[14, "b"],
		] as const) {
			scan.mockResolvedValueOnce({
				oldestLedger: history === "constant" ? 1 : ledgerNumber,
				cursor,
				transactions: [{ ledger: ledgerNumber, envelopeXdr: other }],
			} as never);
		}
		scan.mockResolvedValueOnce({
			oldestLedger: history === "constant" ? 1 : 19,
			transactions: [{ ledger: 20, envelopeXdr: submitted, txHash: ref }],
		} as never);
		expect(await orbit.settle(id)).toEqual({ id, status: "settled" });
		expect(
			scan.mock.calls.map(([request]) => request.pagination?.cursor),
		).toEqual([undefined, "a", "b"]);
		expect(ledger.stats()).toMatchObject({ spend: 1, pending: 0 });
	},
);

test("release refuses a first page that starts after submission", async () => {
	const { orbit, id, scan, ledger } = await interrupted("lost");
	vi.spyOn(Date, "now").mockReturnValue(Date.now() + 31000);
	scan.mockResolvedValueOnce({
		oldestLedger: 11,
		latestLedger: 21,
		transactions: [],
	} as never);
	await expect(orbit.release(id)).rejects.toThrow("RPC history incomplete");
	expect(ledger.stats()).toMatchObject({ spend: 0, pending: 1 });
});

test("release requires expiry, complete history and NOT_FOUND after retry window", async () => {
	const { orbit, id, ledger, job, rpc, scan } = await interrupted("lost");
	const release = () => cli(["release", id, "--force"], orbit);
	scan.mockResolvedValue({
		transactions: [],
		latestLedger: 21,
		oldestLedger: 1,
	} as never);
	expect(await release()).toMatchObject({ status: "pending" });
	vi.spyOn(Date, "now").mockReturnValue(Date.now() + 31000);
	rpc
		.mockResolvedValueOnce({ status: "NOT_FOUND", latestLedger: 20 } as never)
		.mockResolvedValueOnce({ status: "TRY_AGAIN_LATER" } as never);
	expect(await release()).toMatchObject({ status: "pending" });
	expect(await release()).toMatchObject({ status: "pending" });
	expect(await release()).toEqual({ id, status: "released" });
	expect(await release()).toEqual({ id, status: "released" });
	expect(ledger.stats()).toMatchObject({ pending: 0, spend: 0 });
	ledger.reserve(job, "api", provider, 1);
});
test("legacy release warns and requires explicit force", async () => {
	const orbit = new Orbit(config(settings));
	const { ledger } = orbit.options;
	const id = ledger.reserve(ledger.job("old", 1), "api", provider, 1);
	await expect(cli(["release", id], orbit)).rejects.toThrow("--force");
	const warning = vi.spyOn(console, "error").mockImplementation(() => {});
	expect(await cli(["release", id, "--force"], orbit)).toEqual({
		id,
		status: "released",
	});
	expect(warning).toHaveBeenCalledWith(expect.stringContaining("redeemed"));
});

const failedHash = "f".repeat(64);
async function failedAttempt(latestLedger = 21) {
	const context = await interrupted("lost");
	const { rpc, scan } = context;
	vi.spyOn(Date, "now").mockReturnValue(Date.now() + 31000);
	const failed = {
		status: "FAILED",
		ledger: 12,
		txHash: failedHash,
		envelopeXdr: submitted,
		latestLedger,
	};
	rpc.mockResolvedValue({ ...failed } as never);
	const page = {
		oldestLedger: 1,
		latestLedger,
		transactions: [failed],
		cursor: "next",
	};
	const end = { oldestLedger: 1, latestLedger, transactions: [] };
	scan.mockImplementation(
		async (request) => (request.pagination?.cursor ? end : page) as never,
	);
	return { ...context, page, failed };
}

test("expired failed authorization releases once with a reason and no spend", async () => {
	const { orbit, ledger, id, job } = await failedAttempt();
	ledger.db
		.prepare("UPDATE submissions SET hint=? WHERE line=?")
		.run(failedHash, id);
	expect(await orbit.settle(id)).toMatchObject({
		status: "pending",
		reason: `Payment failed on chain (${failedHash}). Run orbit release ${id}.`,
	});
	expect(ledger.stats()).toMatchObject({ pending: 1 });
	expect(await orbit.release(id)).toEqual({ id, status: "released" });
	expect(await orbit.release(id)).toEqual({ id, status: "released" });
	expect(ledger.line(id)).toMatchObject({
		actual: 0,
		reason: expect.stringContaining(failedHash),
	});
	expect(ledger.stats()).toMatchObject({
		pending: 0,
		spend: 0,
		transactions: 0,
	});
	ledger.reserve(job, "api", provider, 1);
});

test("both commands wait while a failed authorization is still valid", async () => {
	const { orbit, ledger, id } = await failedAttempt(20);
	expect(await orbit.settle(id)).toMatchObject({ status: "pending" });
	expect(await orbit.release(id)).toMatchObject({ status: "pending" });
	expect(ledger.stats()).toMatchObject({ pending: 1, spend: 0 });
});

test.each([true, false])(
	"settle finds success after failure with scan status %s",
	async (hasStatus) => {
		const { orbit, ledger, id, rpc, scan, failed, page } =
			await failedAttempt();
		rpc.mockImplementation(
			async (h) =>
				(h === failedHash
					? failed
					: h === ref
						? { ...transfer(), txHash: ref, envelopeXdr: submitted }
						: { status: "NOT_FOUND", latestLedger: 21 }) as never,
		);
		scan.mockImplementation(
			async (request) =>
				(request.pagination?.cursor
					? {
							...page,
							transactions: [
								{
									status: "SUCCESS",
									ledger: 20,
									envelopeXdr: submitted,
									txHash: ref,
								},
							],
						}
					: {
							...page,
							transactions: [
								{ ...failed, status: hasStatus ? "FAILED" : undefined },
							],
						}) as never,
		);
		expect(await orbit.settle(id)).toEqual({ id, status: "settled" });
		expect(ledger.refs(id)).toEqual([ref]);
		expect(ledger.stats()).toMatchObject({ pending: 0, spend: 1 });
	},
);

test("reconcile reports an unlocated draft without querying its hash", async () => {
	const { orbit, id, rpc, scan } = await interrupted("lost");
	expect(await cli(["reconcile"], orbit)).toEqual({
		checked: 1,
		mismatches: [{ id, reason: "draft not yet located" }],
	});
	expect(rpc).not.toHaveBeenCalled();
	expect(scan).not.toHaveBeenCalled();
});
