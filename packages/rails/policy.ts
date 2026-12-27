import { setTimeout as sleep } from "node:timers/promises";
import {
	type Account,
	Address,
	Contract,
	Keypair,
	Networks,
	nativeToScVal,
	rpc,
	scValToNative,
	TransactionBuilder,
} from "@stellar/stellar-sdk";
import { z } from "zod";
import { units } from "../schemas/index.ts";

export const policyDay = (date = new Date()) =>
	Number(date.toISOString().slice(0, 10).replaceAll("-", ""));

const transaction = (source: Account) =>
	new TransactionBuilder(source, {
		fee: "10000",
		networkPassphrase: Networks.TESTNET,
	}).setTimeout(90);

export function buildAuthorizeTx(
	source: Account,
	contract: string,
	provider: string,
	amount: number,
	day: number,
) {
	return transaction(source)
		.addOperation(
			new Contract(contract).call(
				"authorize",
				new Address(source.accountId()).toScVal(),
				new Address(provider).toScVal(),
				nativeToScVal(BigInt(units.parse(amount)), { type: "i128" }),
				nativeToScVal(BigInt(z.int().nonnegative().parse(day)), {
					type: "u64",
				}),
			),
		)
		.build();
}

export async function authorizePayment({
	client,
	contract,
	ownerKey,
	provider,
	amount,
	day,
}: {
	client: rpc.Server;
	contract: string;
	ownerKey: string;
	provider: string;
	amount: number;
	day: number;
}): Promise<{ ref: string; spent?: bigint }> {
	const owner = Keypair.fromSecret(ownerKey);
	const tx = buildAuthorizeTx(
		await client.getAccount(owner.publicKey()),
		contract,
		provider,
		amount,
		day,
	);
	const prepared = await client.prepareTransaction(tx);
	prepared.sign(owner);
	const ref = Buffer.from(prepared.hash()).toString("hex");
	const pending = () => Error(`Check pending transaction ${ref}`);
	const sent = await client.sendTransaction(prepared).catch(() => {
		throw pending();
	});
	if (sent.status !== "PENDING")
		throw Error(`SpendPolicy submission ${sent.status} for ${ref}`);
	for (let attempt = 0; attempt < 40; attempt++) {
		await sleep(1500);
		const result = await client.getTransaction(ref).catch(() => {
			throw pending();
		});
		if (result.status === "FAILED")
			throw Error(`SpendPolicy authorization failed for ${ref}`);
		if (result.status === "SUCCESS") {
			const spent =
				result.returnValue && scValToNative(result.returnValue)?.spent;
			return typeof spent === "bigint" ? { ref, spent } : { ref };
		}
	}
	throw pending();
}

const integerString = z.bigint().transform(String);
const policyView = z.object({
	owner: z.string(),
	transaction_cap: integerString,
	daily_cap: integerString,
	allowlist: z.array(z.string()),
	stopped: z.boolean(),
});
const dailyView = z.object({ day: integerString, spent: integerString });

// Simulations need an existing public source account, never its signing key.
export async function readPolicy({
	client,
	contract,
	source,
}: {
	client: rpc.Server;
	contract: string;
	source: string;
}) {
	const view = async (method: "policy" | "daily") => {
		const tx = transaction(await client.getAccount(source))
			.addOperation(new Contract(contract).call(method))
			.build();
		const simulation = await client.simulateTransaction(tx);
		if (!rpc.Api.isSimulationSuccess(simulation))
			throw Error(
				`SpendPolicy ${method} simulation failed: ${simulation.error}`,
			);
		return simulation.result ? scValToNative(simulation.result.retval) : null;
	};
	const policy = policyView.parse(await view("policy"));
	const daily = dailyView.nullable().parse((await view("daily")) ?? null);
	return { contract, policy, daily };
}
