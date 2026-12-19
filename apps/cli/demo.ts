import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { Keypair } from "@stellar/stellar-sdk";
import { z } from "zod";
import { config, Orbit } from "../../packages/sdk/index.ts";
import { listen, provider } from "../providers/index.ts";
import { cli } from "./index.ts";
export const url = (server: ReturnType<typeof listen>) =>
	`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
export async function demo(args: string[]) {
	const recipient = Keypair.random().publicKey();
	const orbit = new Orbit(
		config({
			...process.env,
			ORBIT_SIMULATE: "1",
			ORBIT_PROVIDERS: `${recipient},scripted`,
		}),
	);
	const backend = listen(async () =>
		Response.json({
			choices: [{ message: { content: "Hi" }, finish_reason: "length" }],
			usage: { completion_tokens: 1 },
		}),
	);
	await once(backend, "listening");
	const { ledger, token } = orbit.options;
	const server = listen(
		provider(
			ledger,
			recipient,
			token,
			url(backend),
			1000,
			async (op, p) =>
				op === "verify"
					? { isValid: !!p && typeof p === "object" && "simulated" in p }
					: {
							network: "stellar:testnet",
							transaction: randomUUID(),
							success: true,
						},
			undefined,
			{ verifyReceipt: (value) => z.uuid().parse(value) },
		),
	);
	await once(server, "listening");
	orbit.options.base = url(server);
	try {
		return await cli(args, orbit);
	} finally {
		server.close();
		backend.close();
		ledger.db.close();
	}
}
if (import.meta.main)
	console.log(
		JSON.stringify(
			await demo(
				process.argv.length > 2
					? process.argv.slice(2)
					: [
							"run",
							"--task",
							"Review this brief",
							"--budget",
							"0.0000003",
							"--json",
						],
			),
			null,
			2,
		),
	);
