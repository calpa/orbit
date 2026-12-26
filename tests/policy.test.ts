import {
	Account,
	Address,
	Keypair,
	nativeToScVal,
	type rpc,
	StrKey,
	scValToNative,
	type Transaction,
	xdr,
} from "@stellar/stellar-sdk";
import { afterEach, expect, test, vi } from "vitest";
import { cli } from "../apps/cli/index.ts";
import {
	authorizePayment,
	policyDay,
	readPolicy,
} from "../packages/rails/policy.ts";
import { config, Orbit } from "../packages/sdk/index.ts";

vi.mock("node:timers/promises", async (original) => ({
	...(await original<typeof import("node:timers/promises")>()),
	setTimeout: vi.fn(async () => undefined),
}));
afterEach(() => vi.restoreAllMocks());

const owner = Keypair.random();
const source = owner.publicKey();
const contract = StrKey.encodeContract(Buffer.alloc(32, 1));
const provider = StrKey.encodeContract(Buffer.alloc(32, 2));
const day = 20261227;
const daily = nativeToScVal({
	day: nativeToScVal(BigInt(day), { type: "u64" }),
	spent: 17n,
});
const policy = nativeToScVal({
	owner: new Address(source),
	allowlist: [new Address(provider)],
	transaction_cap: 10n,
	daily_cap: 99999999999999999999n,
	stopped: false,
});

function fakeRpc() {
	const getAccount = vi.fn(async () => new Account(source, "20"));
	const prepareTransaction = vi.fn(async (tx: Transaction) => tx);
	const sendTransaction = vi.fn(async (_tx: Transaction) => ({
		status: "PENDING",
	}));
	const getTransaction = vi.fn(
		async (
			_hash: string,
		): Promise<{ status: string; returnValue?: xdr.ScVal }> => ({
			status: "NOT_FOUND",
		}),
	);
	const simulateTransaction = vi.fn(async (_tx: Transaction) => ({
		transactionData: {},
		result: { retval: policy },
	}));
	const client = {
		getAccount,
		prepareTransaction,
		sendTransaction,
		getTransaction,
		simulateTransaction,
	} as unknown as rpc.Server;
	const authorize = () =>
		authorizePayment({
			client,
			contract,
			ownerKey: owner.secret(),
			provider,
			amount: 7,
			day,
		});
	return {
		authorize,
		client,
		getAccount,
		prepareTransaction,
		sendTransaction,
		getTransaction,
		simulateTransaction,
	};
}

function invocation(tx: Transaction) {
	const op = tx.operations[0];
	if (
		op.type !== "invokeHostFunction" ||
		op.func.type !== "hostFunctionTypeInvokeContract"
	)
		throw Error("Expected contract invocation");
	const call = op.func.invokeContract;
	expect(Address.fromScAddress(call.contractAddress).toString()).toBe(contract);
	return {
		method: Buffer.from(call.functionName.bytes).toString(),
		args: call.args,
	};
}

test("policy days roll over at UTC midnight", () => {
	expect(policyDay(new Date("2026-12-28T07:59:59+08:00"))).toBe(day);
	expect(policyDay(new Date("2026-12-28T08:00:00+08:00"))).toBe(day + 1);
});

test("authorization signs the prepared owner transaction and waits for confirmation", async () => {
	const rpc = fakeRpc();
	rpc.getTransaction
		.mockResolvedValueOnce({ status: "NOT_FOUND" })
		.mockResolvedValueOnce({ status: "SUCCESS", returnValue: daily });
	const result = await rpc.authorize();
	const tx = rpc.sendTransaction.mock.calls[0][0];
	expect(rpc.getAccount).toHaveBeenCalledWith(source);
	expect(tx.source).toBe(source);
	expect(tx.signatures).toHaveLength(1);
	expect(rpc.prepareTransaction).toHaveBeenCalledBefore(rpc.sendTransaction);
	const { method, args } = invocation(tx);
	expect(method).toBe("authorize");
	expect(args.map((arg) => arg.type)).toEqual([
		"scvAddress",
		"scvAddress",
		"scvI128",
		"scvU64",
	]);
	expect(args.map((arg) => scValToNative(arg))).toEqual([
		source,
		provider,
		7n,
		BigInt(day),
	]);
	const ref = Buffer.from(tx.hash()).toString("hex");
	expect(result).toEqual({ ref, spent: 17n });
	expect(rpc.getTransaction.mock.calls).toEqual([[ref], [ref]]);
});

test("failed policy submissions and failed ledger transactions never authorize", async () => {
	const rpc = fakeRpc();
	rpc.sendTransaction.mockResolvedValueOnce({ status: "ERROR" });
	await expect(rpc.authorize()).rejects.toThrow(/SpendPolicy submission ERROR/);
	expect(rpc.getTransaction).not.toHaveBeenCalled();
	rpc.getTransaction.mockResolvedValue({ status: "FAILED" });
	await expect(rpc.authorize()).rejects.toThrow(/authorization failed/);
	expect(rpc.getTransaction).toHaveBeenCalledTimes(1);
});

test("a pending or interrupted submission reports its local hash", async () => {
	const rpc = fakeRpc();
	await expect(rpc.authorize()).rejects.toThrow(
		/Check pending transaction [a-f0-9]{64}/,
	);
	expect(rpc.getTransaction).toHaveBeenCalledTimes(40);
	rpc.sendTransaction.mockRejectedValueOnce(Error("lost response"));
	await expect(rpc.authorize()).rejects.toThrow(
		/Check pending transaction [a-f0-9]{64}/,
	);
});

test("policy CLI simulates both views unsigned with a public source and preserves i128 precision", async () => {
	const rpc = fakeRpc();
	rpc.simulateTransaction
		.mockResolvedValueOnce({ transactionData: {}, result: { retval: policy } })
		.mockResolvedValueOnce({ transactionData: {}, result: { retval: daily } });
	const options = config({
		ORBIT_DB: ":memory:",
		ORBIT_BUYER: source,
		ORBIT_SPEND_POLICY: contract,
	});
	options.client = rpc.client;
	expect(await cli(["policy"], new Orbit(options))).toEqual({
		contract,
		policy: {
			owner: source,
			allowlist: [provider],
			transaction_cap: "10",
			daily_cap: "99999999999999999999",
			stopped: false,
		},
		daily: { day: String(day), spent: "17" },
	});
	expect(
		rpc.simulateTransaction.mock.calls.map(([tx]) => {
			expect(tx.signatures).toHaveLength(0);
			expect(tx.source).toBe(source);
			return invocation(tx).method;
		}),
	).toEqual(["policy", "daily"]);
	expect(rpc.sendTransaction).not.toHaveBeenCalled();
	options.ledger.db.close();
});

test("daily can be absent but a failed simulation is an error", async () => {
	const { client, simulateTransaction } = fakeRpc();
	simulateTransaction
		.mockResolvedValueOnce({ transactionData: {}, result: { retval: policy } })
		.mockResolvedValueOnce({
			transactionData: {},
			result: { retval: xdr.ScVal.scvVoid() },
		});
	expect((await readPolicy({ client, contract, source })).daily).toBeNull();
	simulateTransaction.mockResolvedValueOnce({ error: "HostError" } as never);
	await expect(readPolicy({ client, contract, source })).rejects.toThrow(
		/policy simulation failed/,
	);
});

test("policy command requires a live contract and an existing source", async () => {
	const orbit = new Orbit(config({ ORBIT_DB: ":memory:" }));
	await expect(cli(["policy"], orbit)).rejects.toThrow(/ORBIT_SPEND_POLICY/);
	orbit.options.spendPolicy = contract;
	await expect(cli(["policy"], orbit)).rejects.toThrow(/ORBIT_BUYER/);
	orbit.options.sim = true;
	await expect(cli(["policy"], orbit)).rejects.toThrow(/simulation/);
	orbit.options.ledger.db.close();
});
