import { EventEmitter } from "node:events";
import { Account, Keypair, nativeToScVal, StrKey } from "@stellar/stellar-sdk";
import { expect, test, vi } from "vitest";
import { channelAdminCommand, cli } from "../apps/cli/index.ts";
import { serve } from "../apps/providers/start.ts";
import type { ChannelAdminMethod } from "../packages/channel/index.ts";
import {
	channelClose,
	closePayoutEvents,
	invokeChannelAdmin,
	recoverChannelClose,
	rememberChannelCall,
	scanChannelClosePayout,
	settle,
	transactionInvokesChannelClose,
} from "../packages/channel/index.ts";
import {
	MONITOR_ATTEMPTS,
	monitorChannel,
} from "../packages/channel/monitor.ts";
import { Ledger } from "../packages/core/index.ts";
import { XLM } from "../packages/schemas/index.ts";
import {
	administerChannel,
	channelAdminPlan,
	type channelState,
	channels,
} from "../packages/sdk/audit.ts";

type MonitorDependencies = NonNullable<Parameters<typeof monitorChannel>[5]>;
type MonitorEvent = Parameters<
	Parameters<MonitorDependencies["watch"]>[0]["onEvent"]
>[0];

const ledger = () =>
	new Ledger(
		":memory:",
		{ transaction: 5, daily: 8, providers: ["p"], stop: false },
		XLM,
	);

test("channel administration boundaries are exact", () => {
	const open = { balance: "10", deadline: null, latestLedger: 5 };
	expect(channelAdminPlan("close_start", open)).toBe("send");
	expect(() => channelAdminPlan("refund", open)).toThrow(/close-start/);
	expect(
		channelAdminPlan("close_start", {
			balance: "10",
			deadline: 8,
			latestLedger: 5,
		}),
	).toBe("already-closing");
	expect(
		channelAdminPlan("close_start", {
			balance: "10",
			deadline: 5,
			latestLedger: 5,
		}),
	).toBe("reclaim-ready");
	expect(() =>
		channelAdminPlan("refund", {
			balance: "10",
			deadline: 8,
			latestLedger: 5,
		}),
	).toThrow(/3 ledgers left/);
	expect(
		channelAdminPlan("refund", {
			balance: "10",
			deadline: 8,
			latestLedger: 8,
		}),
	).toBe("send");
	expect(
		channelAdminPlan("refund", {
			balance: "0",
			deadline: 8,
			latestLedger: 9,
		}),
	).toBe("already-empty");
});

test("a channel administration hash is stored before broadcast and replay does not duplicate it", async () => {
	const l = ledger();
	const method: ChannelAdminMethod = "close_start";
	const funder = Keypair.random();
	const read = (async () => ({
		balance: "10",
		deadline: null,
		latestLedger: 5,
		from: funder.publicKey(),
	})) as unknown as typeof channelState;
	const invoke: typeof invokeChannelAdmin = async (
		_channel,
		_method,
		_signer,
		_client,
		record,
	) => {
		await record("a".repeat(64));
		return "a".repeat(64);
	};
	const result = await administerChannel(
		l,
		undefined as never,
		"channel",
		method,
		funder.secret(),
		read,
		invoke,
	);
	expect(result).toMatchObject({
		status: "confirmed",
		transaction: "a".repeat(64),
	});
	const keys = () =>
		l.db
			.prepare(
				"SELECT k FROM kv WHERE k LIKE 'channelcall:close_start:channel:%'",
			)
			.all();
	expect(keys()).toHaveLength(1);
	await rememberChannelCall(l, "channel", method, "a".repeat(64));
	expect(keys()).toHaveLength(1);
});

test("an already closing channel does not invoke a duplicate close-start", async () => {
	const funder = Keypair.random();
	const read = (async () => ({
		balance: "10",
		deadline: 8,
		latestLedger: 5,
		from: funder.publicKey(),
	})) as unknown as typeof channelState;
	const invoke = vi.fn() as unknown as typeof invokeChannelAdmin;
	const result = await administerChannel(
		ledger(),
		undefined as never,
		"channel",
		"close_start",
		funder.secret(),
		read,
		invoke,
	);
	expect(result).toMatchObject({
		status: "already-closing",
		transaction: null,
	});
	expect(invoke).not.toHaveBeenCalled();
});

test("a non-funder key is rejected before channel administration is signed", async () => {
	const read = (async () => ({
		balance: "10",
		deadline: null,
		latestLedger: 5,
		from: Keypair.random().publicKey(),
	})) as unknown as typeof channelState;
	const invoke = vi.fn() as unknown as typeof invokeChannelAdmin;
	await expect(
		administerChannel(
			ledger(),
			undefined as never,
			"channel",
			"close_start",
			Keypair.random().secret(),
			read,
			invoke,
		),
	).rejects.toThrow(/not the channel funder/);
	expect(invoke).not.toHaveBeenCalled();
});

test("channel monitor closes an already disputed channel and deduplicates concurrent events", async () => {
	const l = ledger();
	let release = () => {};
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	const close = vi.fn(async () => {
		await gate;
		return "b".repeat(64);
	}) as unknown as MonitorDependencies["close"];
	let eventHandler: ((event: MonitorEvent) => void) | undefined;
	const watch = vi.fn((parameters: { onEvent: typeof eventHandler }) => {
		eventHandler = parameters.onEvent;
		return () => {};
	}) as unknown as MonitorDependencies["watch"];
	const state = (async () => ({
		balance: 5n,
		withdrawn: 0n,
		deposited: 5n,
		refundWaitingPeriod: 3,
		token: XLM,
		from: "buyer",
		to: "provider",
		closeEffectiveAtLedger: 8,
		closeStatusLedger: 7,
		currentLedger: 7,
	})) as unknown as MonitorDependencies["state"];
	const messages: string[] = [];
	const stop = await monitorChannel(
		l,
		"channel",
		"secret",
		undefined,
		(message) => messages.push(message),
		{ state, watch, close },
	);
	expect(typeof stop).toBe("function");
	expect(close).toHaveBeenCalledTimes(1);
	eventHandler?.({
		type: "close",
		effectiveAtLedger: 8,
		txHash: "c".repeat(64),
		ledger: 8,
		ledgerClosedAt: "2026-12-21T00:00:00Z",
	});
	expect(close).toHaveBeenCalledTimes(1);
	release();
	await new Promise((resolve) => setTimeout(resolve, 0));
	await new Promise((resolve) => setTimeout(resolve, 0));
	expect(messages[0]).toContain("Channel close confirmed");
});

test("channel monitor does not close an open channel before a dispute event", async () => {
	const close = vi.fn(
		async () => null,
	) as unknown as MonitorDependencies["close"];
	let eventHandler: ((event: MonitorEvent) => void) | undefined;
	const watch = vi.fn((parameters: { onEvent: typeof eventHandler }) => {
		eventHandler = parameters.onEvent;
		return () => {};
	}) as unknown as MonitorDependencies["watch"];
	const state = (async () => ({
		balance: 5n,
		withdrawn: 0n,
		deposited: 5n,
		refundWaitingPeriod: 3,
		token: XLM,
		from: "buyer",
		to: "provider",
		closeEffectiveAtLedger: null,
		closeStatusLedger: 7,
		currentLedger: 7,
	})) as unknown as MonitorDependencies["state"];
	await monitorChannel(ledger(), "channel", "secret", undefined, () => {}, {
		state,
		watch,
		close,
	});
	expect(close).not.toHaveBeenCalled();
	eventHandler?.({
		type: "close",
		effectiveAtLedger: 10,
		txHash: "d".repeat(64),
		ledger: 8,
		ledgerClosedAt: "2026-12-21T00:00:00Z",
	});
	expect(close).toHaveBeenCalledTimes(1);
});

test("channel monitor retries a transient close failure", async () => {
	let release = () => {};
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	let calls = 0;
	const close = (async () => {
		calls++;
		if (calls === 1) throw Error("RPC unavailable");
		await gate;
		return "e".repeat(64);
	}) as unknown as MonitorDependencies["close"];
	const watch = vi.fn(
		() => () => {},
	) as unknown as MonitorDependencies["watch"];
	const state = (async () => ({
		balance: 5n,
		withdrawn: 0n,
		deposited: 5n,
		refundWaitingPeriod: 3,
		token: XLM,
		from: "buyer",
		to: "provider",
		closeEffectiveAtLedger: 8,
		closeStatusLedger: 7,
		currentLedger: 7,
	})) as unknown as MonitorDependencies["state"];
	const messages: string[] = [];
	await monitorChannel(
		ledger(),
		"channel",
		"secret",
		undefined,
		(message) => messages.push(message),
		{
			state,
			watch,
			close,
			attempts: 2,
			retryMs: 1,
			sleep: async () => {},
		},
	);
	await new Promise((resolve) => setTimeout(resolve, 0));
	expect(calls).toBe(2);
	release();
	await new Promise((resolve) => setTimeout(resolve, 0));
	await new Promise((resolve) => setTimeout(resolve, 0));
	expect(messages.join("\n")).toContain("retrying");
	expect(messages.join("\n")).toContain("Channel close confirmed");
});

test("close payout recovery requires withdraw and immediate close in one transaction", () => {
	const closeRef = "f".repeat(64);
	const settleRef = "1".repeat(64);
	const event = (
		topic: string,
		fields: Record<string, unknown>,
		ref: string,
		ledger: number,
	) =>
		({
			id: `${ref}:${topic}`,
			type: "contract",
			ledger,
			ledgerClosedAt: "2026-12-21T00:00:00Z",
			transactionIndex: 0,
			operationIndex: 0,
			txHash: ref,
			topic: [nativeToScVal(topic, { type: "symbol" })],
			value: nativeToScVal(fields),
		}) as unknown as Parameters<typeof closePayoutEvents>[0][number];
	expect(
		closePayoutEvents([
			event(
				"withdraw",
				{ amount: 2n, to: Keypair.random().publicKey() },
				closeRef,
				20,
			),
			event("close", { effective_at_ledger: 20 }, closeRef, 20),
			event(
				"withdraw",
				{ amount: 3n, to: Keypair.random().publicKey() },
				settleRef,
				21,
			),
		]),
	).toEqual([{ ref: closeRef, amount: 2n, ledger: 20 }]);
});

test("settle recovers income and the close receipt after an unknown close outcome", async () => {
	const l = ledger();
	const ref = "f".repeat(64);
	const close = vi.fn(async () => null) as unknown as NonNullable<
		Parameters<typeof settle>[4]
	>;
	const recover = vi.fn(async () => ({
		ref,
		amount: 2n,
		ledger: 20,
	})) as unknown as NonNullable<Parameters<typeof settle>[5]>;
	await expect(
		settle(l, "channel", "secret", undefined, close, recover),
	).resolves.toBe(ref);
	expect(await channelClose(l, "channel")).toBe(ref);
	expect(
		(
			l.db.prepare("SELECT sum(amount) amount FROM income").get() as {
				amount: number;
			}
		).amount,
	).toBe(2);
	await settle(l, "channel", "secret", undefined, close, recover);
	expect(l.db.prepare("SELECT * FROM income").all()).toHaveLength(1);
	expect(
		(
			l.db.prepare("SELECT sum(amount) amount FROM income").get() as {
				amount: number;
			}
		).amount,
	).toBe(2);
});

test("channel administration records appear in channel listings without a configured default", async () => {
	const l = ledger();
	const channel = StrKey.encodeContract(Buffer.alloc(32, 3));
	await rememberChannelCall(l, channel, "close_start", "a".repeat(64));
	const read = vi.fn(async (id: string) => ({
		id,
		from: "buyer",
		to: "provider",
		token: XLM,
		balance: "10",
		withdrawn: "0",
		latestLedger: 5,
		waitingLedgers: 3,
		deadline: 8,
		warning: null,
	})) as unknown as typeof channelState;
	const result = (await channels(
		{
			ledger: l,
			sim: false,
			channel: undefined,
			client: undefined,
		} as never,
		read,
	)) as Record<string, unknown>[];
	expect(read).toHaveBeenCalledWith(channel, undefined);
	expect(result).toHaveLength(1);
	expect(result[0]).toMatchObject({ id: channel, balance: "10" });
});

test("serve initializes the channel monitor before opening the listener", async () => {
	const order: string[] = [];
	const emitter = new EventEmitter();
	const monitor = (async () => {
		order.push("monitor");
		return () => {};
	}) as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["monitor"]
	>;
	const listen = vi.fn(() => {
		order.push("listen");
		queueMicrotask(() => emitter.emit("listening"));
		return emitter;
	}) as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["listen"]
	>;
	const channel = StrKey.encodeContract(Buffer.alloc(32, 4));
	const values = Object.fromEntries([
		["ORBIT_CHANNEL", channel],
		["ORBIT_PAY_TO", Keypair.random().publicKey()],
		["ORBIT_PER_1K", "0.0001"],
		["ORBIT_COMMITMENT_PUBLIC", Keypair.random().publicKey()],
		["ORBIT_MPP_SECRET", Keypair.random().secret()],
		["ORBIT_PROVIDER_SECRET", Keypair.random().secret()],
	]);
	const options = {
		ledger: ledger(),
		token: XLM,
		sim: false,
		required(name: string) {
			const value = values[name];
			if (!value) throw Error(`Set ${name}`);
			return value;
		},
		channel,
		port: 0,
		backendKey: undefined,
		rpcUrl: undefined,
	} as unknown as Parameters<typeof serve>[1];
	await serve("http://localhost/v1", options, { monitor, listen });
	expect(order).toEqual(["monitor", "listen"]);
	expect(listen).toHaveBeenCalledTimes(1);
});

test("serve does not open paid channel routes when monitor initialization fails", async () => {
	const monitor = (async () => {
		throw Error("RPC unavailable");
	}) as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["monitor"]
	>;
	const listen = vi.fn() as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["listen"]
	>;
	const channel = StrKey.encodeContract(Buffer.alloc(32, 5));
	const values = Object.fromEntries([
		["ORBIT_CHANNEL", channel],
		["ORBIT_PAY_TO", Keypair.random().publicKey()],
		["ORBIT_PER_1K", "0.0001"],
		["ORBIT_COMMITMENT_PUBLIC", Keypair.random().publicKey()],
		["ORBIT_MPP_SECRET", Keypair.random().secret()],
		["ORBIT_PROVIDER_SECRET", Keypair.random().secret()],
	]);
	const options = {
		ledger: ledger(),
		token: XLM,
		sim: false,
		required(name: string) {
			const value = values[name];
			if (!value) throw Error(`Set ${name}`);
			return value;
		},
		channel,
		port: 0,
		backendKey: undefined,
		rpcUrl: undefined,
	} as unknown as Parameters<typeof serve>[1];
	await expect(
		serve("http://localhost/v1", options, { monitor, listen }),
	).rejects.toThrow(/RPC unavailable/);
	expect(listen).not.toHaveBeenCalled();
});

test("close recovery verifies an uncorrelated withdrawal transaction as a close call", async () => {
	const channel = StrKey.encodeContract(Buffer.alloc(32, 6));
	const ref = "2".repeat(64);
	const tx = (method: string) =>
		({
			status: "SUCCESS",
			envelopeXdr: {
				type: "envelopeTypeTx",
				v1: {
					tx: {
						operations: [
							{
								body: {
									type: "invokeHostFunction",
									invokeHostFunctionOp: {
										hostFunction: {
											type: "hostFunctionTypeInvokeContract",
											invokeContract: {
												contractAddress: {
													type: "scAddressTypeContract",
													contractId: { value: StrKey.decodeContract(channel) },
												},
												functionName: { bytes: Buffer.from(method) },
											},
										},
									},
								},
							},
						],
					},
				},
			},
		}) as unknown as Parameters<typeof transactionInvokesChannelClose>[0];
	expect(transactionInvokesChannelClose(tx("close"), channel)).toBe(true);
	expect(transactionInvokesChannelClose(tx("settle"), channel)).toBe(false);
	const withdraw = {
		id: `${ref}:withdraw`,
		type: "contract",
		ledger: 20,
		ledgerClosedAt: "2026-12-21T00:00:00Z",
		transactionIndex: 0,
		operationIndex: 0,
		txHash: ref,
		topic: [nativeToScVal("withdraw", { type: "symbol" })],
		value: nativeToScVal({ amount: 2n, to: Keypair.random().publicKey() }),
	};
	const client = {
		getLatestLedger: async () => ({ sequence: 30 }),
		getTransaction: async () => tx("close"),
		getEvents: async () => ({
			latestLedger: 30,
			oldestLedger: 1,
			latestLedgerCloseTime: "2026-12-21T00:00:00Z",
			oldestLedgerCloseTime: "2026-12-20T00:00:00Z",
			cursor: "end",
			events: [withdraw],
		}),
	} as unknown as Parameters<typeof scanChannelClosePayout>[3];
	await expect(
		scanChannelClosePayout(channel, 20, 30, client),
	).resolves.toEqual({
		ref,
		amount: 2n,
		ledger: 20,
	});
});

test("close recovery requires local commitment state and uses a confirmed close marker", async () => {
	const putKv = (l: Ledger, key: string, value: unknown) => {
		l.db.exec("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)");
		l.db
			.prepare("INSERT OR REPLACE INTO kv VALUES(?,?)")
			.run(key, JSON.stringify(value));
	};
	const channel = StrKey.encodeContract(Buffer.alloc(32, 7));
	const ref = "3".repeat(64);
	const readState = (async () => ({
		closeEffectiveAtLedger: 20,
		withdrawn: 2n,
	})) as unknown as NonNullable<Parameters<typeof recoverChannelClose>[4]>;
	const client = {
		getLatestLedger: vi.fn(async () => ({ sequence: 30 })),
		getTransaction: vi.fn(),
		getEvents: vi.fn(async () => ({ events: [], cursor: "end" })),
	} as unknown as Parameters<typeof scanChannelClosePayout>[3];
	await expect(
		recoverChannelClose(ledger(), channel, undefined, client, readState),
	).resolves.toBeNull();
	expect(
		(client.getLatestLedger as ReturnType<typeof vi.fn>).mock.calls,
	).toHaveLength(0);
	const l = ledger();
	putKv(l, `stellar:channel:cumulative:${channel}`, {
		amount: "2",
		signature: "00",
	});
	putKv(l, `stellar:channel:closed:${channel}`, { amount: "2", txHash: ref });
	await expect(
		recoverChannelClose(l, channel, undefined, client, readState),
	).resolves.toEqual({ ref, amount: 2n, ledger: 20 });
	expect(
		(client.getLatestLedger as ReturnType<typeof vi.fn>).mock.calls,
	).toHaveLength(0);
	putKv(l, `close:${channel}`, ref);
	await expect(
		recoverChannelClose(l, channel, undefined, client, readState),
	).resolves.toBeNull();
});

test("channel administration CLI mapping and simulation guard are pinned", async () => {
	expect(channelAdminCommand("close-start")).toBe("close_start");
	expect(channelAdminCommand("reclaim")).toBe("refund");
	const orbit = {
		options: { sim: true, ledger: ledger() },
	} as never;
	await expect(cli(["close-start", "channel"], orbit)).rejects.toThrow(
		/Requires a live Testnet channel/,
	);
});

test("channel administration records its hash before broadcast", async () => {
	const l = ledger();
	const signer = Keypair.random();
	const channel = StrKey.encodeContract(Buffer.alloc(32, 8));
	let recordedWhenSent = false;
	const client = {
		getAccount: async () => new Account(signer.publicKey(), "1"),
		prepareTransaction: async (tx: unknown) => tx,
		sendTransaction: async () => {
			recordedWhenSent =
				l.db
					.prepare(
						"SELECT v FROM kv WHERE k LIKE 'channelcall:close_start:' || ? || ':%'",
					)
					.get(channel) !== undefined;
			return { status: "PENDING" };
		},
		getTransaction: async () => ({ status: "SUCCESS" }),
	} as unknown as Parameters<typeof invokeChannelAdmin>[3];
	const ref = await invokeChannelAdmin(
		channel,
		"close_start",
		signer.secret(),
		client,
		(transaction) =>
			rememberChannelCall(l, channel, "close_start", transaction),
	);
	expect(ref).toMatch(/^[0-9a-f]{64}$/);
	expect(recordedWhenSent).toBe(true);
});

test("reclaim is rejected one ledger before its deadline", () => {
	expect(() =>
		channelAdminPlan("refund", {
			balance: "10",
			deadline: 8,
			latestLedger: 7,
		}),
	).toThrow(/1 ledgers left/);
	expect(
		channelAdminPlan("refund", {
			balance: "10",
			deadline: 8,
			latestLedger: 8,
		}),
	).toBe("send");
});

test("close income and receipt rollback together if either write fails", async () => {
	const l = ledger();
	const channel = "channel";
	const ref = "4".repeat(64);
	l.db.exec("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)");
	l.db
		.prepare("INSERT INTO kv VALUES(?,?)")
		.run(
			`stellar:channel:cumulative:${channel}`,
			JSON.stringify({ amount: "2", signature: "00" }),
		);
	const prepare = l.db.prepare.bind(l.db);
	l.db.prepare = ((sql: string) => {
		const statement = prepare(sql) as {
			run: (...args: unknown[]) => unknown;
		};
		if (sql.startsWith("INSERT OR REPLACE INTO kv"))
			return {
				...statement,
				run: () => {
					throw Error("kv write failed");
				},
			};
		return statement;
	}) as typeof l.db.prepare;
	const close = vi.fn(async () => ref) as unknown as NonNullable<
		Parameters<typeof settle>[4]
	>;
	try {
		await expect(
			settle(l, channel, "secret", undefined, close),
		).rejects.toThrow(/kv write failed/);
	} finally {
		l.db.prepare = prepare;
	}
	expect(l.db.prepare("SELECT * FROM income").all()).toHaveLength(0);
	expect(await channelClose(l, channel)).toBeNull();
});

test("channel monitor retries initial state reads and handles a close after recovery", async () => {
	let reads = 0;
	const state = (async () => {
		reads++;
		if (reads === 1) throw Error("RPC unavailable");
		return {
			balance: 5n,
			withdrawn: 0n,
			deposited: 5n,
			refundWaitingPeriod: 3,
			token: XLM,
			from: "buyer",
			to: "provider",
			closeEffectiveAtLedger: null,
			closeStatusLedger: 7,
			currentLedger: 7,
		};
	}) as unknown as MonitorDependencies["state"];
	let eventHandler: ((event: MonitorEvent) => void) | undefined;
	const watch = vi.fn((parameters: { onEvent: typeof eventHandler }) => {
		eventHandler = parameters.onEvent;
		return () => {};
	}) as unknown as MonitorDependencies["watch"];
	const close = vi.fn(
		async () => null,
	) as unknown as MonitorDependencies["close"];
	const messages: string[] = [];
	await monitorChannel(
		ledger(),
		"channel",
		"secret",
		undefined,
		(message) => messages.push(message),
		{ state, watch, close, attempts: 2, retryMs: 1, sleep: async () => {} },
	);
	expect(reads).toBe(2);
	expect(watch).toHaveBeenCalledTimes(1);
	expect(messages.join("\n")).toContain("retrying monitor initialization");
	eventHandler?.({
		type: "close",
		effectiveAtLedger: 10,
		txHash: "5".repeat(64),
		ledger: 8,
		ledgerClosedAt: "2026-12-21T00:00:00Z",
	});
	expect(close).toHaveBeenCalledTimes(1);
});

test("channel monitor rejects when every initial state read fails", async () => {
	let reads = 0;
	const state = (async () => {
		reads++;
		throw Error("RPC unavailable");
	}) as unknown as MonitorDependencies["state"];
	const watch = vi.fn() as unknown as MonitorDependencies["watch"];
	const close = vi.fn(
		async () => null,
	) as unknown as MonitorDependencies["close"];
	await expect(
		monitorChannel(ledger(), "channel", "secret", undefined, () => {}, {
			state,
			watch,
			close,
			retryMs: 1,
			sleep: async () => {},
		}),
	).rejects.toThrow(/RPC unavailable/);
	expect(reads).toBe(MONITOR_ATTEMPTS);
	expect(watch).not.toHaveBeenCalled();
	expect(close).not.toHaveBeenCalled();
});

test("channel administration rejects a non-pending broadcast status", async () => {
	const signer = Keypair.random();
	const channel = StrKey.encodeContract(Buffer.alloc(32, 9));
	const getTransaction = vi.fn(async () => ({ status: "SUCCESS" }));
	const client = {
		getAccount: async () => new Account(signer.publicKey(), "1"),
		prepareTransaction: async (tx: unknown) => tx,
		sendTransaction: async () => ({ status: "ERROR" }),
		getTransaction,
	} as unknown as Parameters<typeof invokeChannelAdmin>[3];
	await expect(
		invokeChannelAdmin(
			channel,
			"close_start",
			signer.secret(),
			client,
			() => {},
		),
	).rejects.toThrow(/Channel submission ERROR/);
	expect(getTransaction).not.toHaveBeenCalled();
});

test("channel monitor uses ten close attempts by default", async () => {
	let calls = 0;
	const close = (async () => {
		calls++;
		throw Error("RPC unavailable");
	}) as unknown as MonitorDependencies["close"];
	const state = (async () => ({
		balance: 5n,
		withdrawn: 0n,
		deposited: 5n,
		refundWaitingPeriod: 3,
		token: XLM,
		from: "buyer",
		to: "provider",
		closeEffectiveAtLedger: 8,
		closeStatusLedger: 7,
		currentLedger: 7,
	})) as unknown as MonitorDependencies["state"];
	await monitorChannel(ledger(), "channel", "secret", undefined, () => {}, {
		state,
		watch: vi.fn(() => () => {}) as unknown as MonitorDependencies["watch"],
		close,
		retryMs: 1,
		sleep: async () => {},
	});
	for (let tick = 0; tick < 50 && calls < MONITOR_ATTEMPTS; tick++)
		await new Promise((resolve) => setTimeout(resolve, 0));
	expect(calls).toBe(MONITOR_ATTEMPTS);
	await new Promise((resolve) => setTimeout(resolve, 0));
	expect(calls).toBe(MONITOR_ATTEMPTS);
});

test("channel monitor settles a zero-balance closed channel to recover its receipt", async () => {
	const close = vi.fn(
		async () => null,
	) as unknown as MonitorDependencies["close"];
	const state = (async () => ({
		balance: 0n,
		withdrawn: 2n,
		deposited: 5n,
		refundWaitingPeriod: 3,
		token: XLM,
		from: "buyer",
		to: "provider",
		closeEffectiveAtLedger: 8,
		closeStatusLedger: 7,
		currentLedger: 7,
	})) as unknown as MonitorDependencies["state"];
	await monitorChannel(ledger(), "channel", "secret", undefined, () => {}, {
		state,
		watch: vi.fn(() => () => {}) as unknown as MonitorDependencies["watch"],
		close,
	});
	expect(close).toHaveBeenCalledTimes(1);
});

test("close recovery scans chain events when the upstream close marker has no hash", async () => {
	const l = ledger();
	const channel = StrKey.encodeContract(Buffer.alloc(32, 10));
	const ref = "6".repeat(64);
	l.db.exec("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)");
	const put = (key: string, value: unknown) =>
		l.db
			.prepare("INSERT OR REPLACE INTO kv VALUES(?,?)")
			.run(key, JSON.stringify(value));
	put(`stellar:channel:cumulative:${channel}`, {
		amount: "2",
		signature: "00",
	});
	put(`stellar:channel:closed:${channel}`, {
		amount: "2",
		closedAt: "2026-12-21T00:00:00Z",
	});
	const event = (topic: string, fields: Record<string, unknown>) =>
		({
			id: `${ref}:${topic}`,
			type: "contract",
			ledger: 20,
			ledgerClosedAt: "2026-12-21T00:00:00Z",
			transactionIndex: 0,
			operationIndex: 0,
			txHash: ref,
			topic: [nativeToScVal(topic, { type: "symbol" })],
			value: nativeToScVal(fields),
		}) as unknown as Parameters<typeof closePayoutEvents>[0][number];
	let scannedEnd: number | undefined;
	const client = {
		getLatestLedger: async () => ({ sequence: 30 }),
		getTransaction: vi.fn(),
		getEvents: async (request: { endLedger?: number }) => {
			scannedEnd = request.endLedger;
			return {
				cursor: "end",
				events: [
					event("withdraw", { amount: 2n, to: Keypair.random().publicKey() }),
					event("close", { effective_at_ledger: 20 }),
				],
			};
		},
	} as unknown as Parameters<typeof scanChannelClosePayout>[3];
	const readState = (async () => ({
		closeEffectiveAtLedger: 20,
		withdrawn: 2n,
	})) as unknown as NonNullable<Parameters<typeof recoverChannelClose>[4]>;
	await expect(
		recoverChannelClose(l, channel, undefined, client, readState),
	).resolves.toEqual({ ref, amount: 2n, ledger: 20 });
	expect(scannedEnd).toBe(31);
});

test("a zero-payout recovered close records its receipt without income", async () => {
	const l = ledger();
	const channel = "zero-channel";
	const ref = "7".repeat(64);
	const close = vi.fn(async () => null) as unknown as NonNullable<
		Parameters<typeof settle>[4]
	>;
	const recover = vi.fn(async () => ({
		ref,
		amount: 0n,
		ledger: 20,
	})) as unknown as NonNullable<Parameters<typeof settle>[5]>;
	await expect(
		settle(l, channel, "secret", undefined, close, recover),
	).resolves.toBe(ref);
	expect(await channelClose(l, channel)).toBe(ref);
	expect(l.db.prepare("SELECT * FROM income").all()).toHaveLength(0);
});

test("close payout scan continues through an empty bounded ledger window", async () => {
	const channel = StrKey.encodeContract(Buffer.alloc(32, 11));
	const ref = "8".repeat(64);
	const event = (topic: string, fields: Record<string, unknown>) =>
		({
			id: `${ref}:${topic}`,
			type: "contract",
			ledger: 10020,
			ledgerClosedAt: "2026-12-21T00:00:00Z",
			transactionIndex: 0,
			operationIndex: 0,
			txHash: ref,
			topic: [nativeToScVal(topic, { type: "symbol" })],
			value: nativeToScVal(fields),
		}) as unknown as Parameters<typeof closePayoutEvents>[0][number];
	const requests: unknown[] = [];
	const client = {
		getLatestLedger: async () => ({ sequence: 10020 }),
		getTransaction: vi.fn(),
		getEvents: async (request: Record<string, unknown>) => {
			requests.push(request);
			if (request.startLedger === 20)
				return { events: [], cursor: "first-window-end" };
			if (request.startLedger === 10020)
				return {
					events: [
						event("withdraw", { amount: 2n, to: Keypair.random().publicKey() }),
						event("close", { effective_at_ledger: 10020 }),
					],
					cursor: "end",
				};
			return { events: [], cursor: "unexpected" };
		},
	} as unknown as Parameters<typeof scanChannelClosePayout>[3];
	await expect(
		scanChannelClosePayout(channel, 20, 10021, client),
	).resolves.toEqual({ ref, amount: 2n, ledger: 10020 });
	expect(
		requests.map((request) => {
			const value = request as { startLedger?: number; endLedger?: number };
			return [value.startLedger, value.endLedger];
		}),
	).toEqual([
		[20, 10020],
		[10020, 10021],
	]);
});

test("serve validates channel pricing before starting its monitor", async () => {
	const monitor = vi.fn() as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["monitor"]
	>;
	const listen = vi.fn() as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["listen"]
	>;
	const channel = StrKey.encodeContract(Buffer.alloc(32, 12));
	const values = Object.fromEntries([
		["ORBIT_CHANNEL", channel],
		["ORBIT_PAY_TO", Keypair.random().publicKey()],
		["ORBIT_PER_1K", "not-a-price"],
		["ORBIT_COMMITMENT_PUBLIC", Keypair.random().publicKey()],
		["ORBIT_MPP_SECRET", Keypair.random().secret()],
		["ORBIT_PROVIDER_SECRET", Keypair.random().secret()],
	]);
	const options = {
		ledger: ledger(),
		token: XLM,
		sim: false,
		required(name: string) {
			const value = values[name];
			if (!value) throw Error(`Set ${name}`);
			return value;
		},
		channel,
		port: 0,
		backendKey: undefined,
		rpcUrl: undefined,
	} as unknown as Parameters<typeof serve>[1];
	await expect(
		serve("http://localhost/v1", options, { monitor, listen }),
	).rejects.toThrow();
	expect(monitor).not.toHaveBeenCalled();
	expect(listen).not.toHaveBeenCalled();
});

test("serve stops its monitor when the listener fails during startup", async () => {
	const stop = vi.fn();
	const monitor = (async () => stop) as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["monitor"]
	>;
	const emitter = new EventEmitter();
	const listen = vi.fn(() => {
		queueMicrotask(() => emitter.emit("error", Error("EADDRINUSE")));
		return emitter;
	}) as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["listen"]
	>;
	const channel = StrKey.encodeContract(Buffer.alloc(32, 13));
	const values = Object.fromEntries([
		["ORBIT_CHANNEL", channel],
		["ORBIT_PAY_TO", Keypair.random().publicKey()],
		["ORBIT_PER_1K", "0.0001"],
		["ORBIT_COMMITMENT_PUBLIC", Keypair.random().publicKey()],
		["ORBIT_MPP_SECRET", Keypair.random().secret()],
		["ORBIT_PROVIDER_SECRET", Keypair.random().secret()],
	]);
	const options = {
		ledger: ledger(),
		token: XLM,
		sim: false,
		required(name: string) {
			const value = values[name];
			if (!value) throw Error(`Set ${name}`);
			return value;
		},
		channel,
		port: 0,
		backendKey: undefined,
		rpcUrl: undefined,
	} as unknown as Parameters<typeof serve>[1];
	await expect(
		serve("http://localhost/v1", options, { monitor, listen }),
	).rejects.toThrow(/EADDRINUSE/);
	expect(stop).toHaveBeenCalledTimes(1);
});

test("serve stops its monitor when listener construction throws", async () => {
	const stop = vi.fn();
	const monitor = (async () => stop) as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["monitor"]
	>;
	const listen = vi.fn(() => {
		throw Error("listener construction failed");
	}) as unknown as NonNullable<
		NonNullable<Parameters<typeof serve>[2]>["listen"]
	>;
	const channel = StrKey.encodeContract(Buffer.alloc(32, 15));
	const values = Object.fromEntries([
		["ORBIT_CHANNEL", channel],
		["ORBIT_PAY_TO", Keypair.random().publicKey()],
		["ORBIT_PER_1K", "0.0001"],
		["ORBIT_COMMITMENT_PUBLIC", Keypair.random().publicKey()],
		["ORBIT_MPP_SECRET", Keypair.random().secret()],
		["ORBIT_PROVIDER_SECRET", Keypair.random().secret()],
	]);
	const options = {
		ledger: ledger(),
		token: XLM,
		sim: false,
		required(name: string) {
			const value = values[name];
			if (!value) throw Error(`Set ${name}`);
			return value;
		},
		channel,
		port: 0,
		backendKey: undefined,
		rpcUrl: undefined,
	} as unknown as Parameters<typeof serve>[1];
	await expect(
		serve("http://localhost/v1", options, { monitor, listen }),
	).rejects.toThrow(/listener construction failed/);
	expect(stop).toHaveBeenCalledTimes(1);
});

test("a failed channel administration transaction is not treated as landed", async () => {
	vi.useFakeTimers();
	const signer = Keypair.random();
	const channel = StrKey.encodeContract(Buffer.alloc(32, 14));
	const record = vi.fn();
	const client = {
		getAccount: async () => new Account(signer.publicKey(), "1"),
		prepareTransaction: async (tx: unknown) => tx,
		sendTransaction: async () => ({ status: "PENDING" }),
		getTransaction: async () => ({ status: "FAILED" }),
	} as unknown as Parameters<typeof invokeChannelAdmin>[3];
	try {
		const invocation = invokeChannelAdmin(
			channel,
			"close_start",
			signer.secret(),
			client,
			record,
		);
		const assertion = expect(invocation).rejects.toThrow(/transaction failed/);
		await vi.advanceTimersByTimeAsync(1500);
		await assertion;
		expect(record).toHaveBeenCalledTimes(1);
	} finally {
		vi.useRealTimers();
	}
});

async function startChannelMonitorHarness() {
	const close = vi.fn(
		async () => null,
	) as unknown as MonitorDependencies["close"];
	let eventHandler: ((event: MonitorEvent) => void) | undefined;
	const watch = vi.fn((parameters: { onEvent: typeof eventHandler }) => {
		eventHandler = parameters.onEvent;
		return () => {};
	}) as unknown as MonitorDependencies["watch"];
	const state = (async () => ({
		balance: 5n,
		withdrawn: 0n,
		deposited: 5n,
		refundWaitingPeriod: 3,
		token: XLM,
		from: "buyer",
		to: "provider",
		closeEffectiveAtLedger: null,
		closeStatusLedger: 7,
		currentLedger: 7,
	})) as unknown as MonitorDependencies["state"];
	await monitorChannel(ledger(), "channel", "secret", undefined, () => {}, {
		state,
		watch,
		close,
	});
	return {
		close,
		emit: (event: MonitorEvent) => {
			if (!eventHandler)
				throw new Error("channel event watcher was not registered");
			eventHandler(event);
		},
	};
}

test("channel monitor ignores a non-close event", async () => {
	const monitor = await startChannelMonitorHarness();
	monitor.emit({
		type: "withdraw",
		to: "provider",
		amount: 1n,
		txHash: "9".repeat(64),
		ledger: 8,
		ledgerClosedAt: "2026-12-21T00:00:00Z",
	});
	expect(monitor.close).not.toHaveBeenCalled();
});

test("channel monitor closes after a close event", async () => {
	const monitor = await startChannelMonitorHarness();
	monitor.emit({
		type: "close",
		effectiveAtLedger: 10,
		txHash: "a".repeat(64),
		ledger: 8,
		ledgerClosedAt: "2026-12-21T00:00:00Z",
	});
	expect(monitor.close).toHaveBeenCalledTimes(1);
});
