import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { Keypair } from "@stellar/stellar-sdk";
import { z } from "zod";
import { config, Orbit } from "../../packages/sdk/index.ts";
import { entrypoint } from "../../packages/setup/index.ts";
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
const demoJob = z.object({
	id: z.string(),
	task: z.string(),
	cap: z.number(),
	lines: z.array(
		z.object({
			id: z.string(),
			kind: z.string(),
			reserved: z.number(),
			actual: z.number().nullable(),
			tokens: z.number(),
			refs: z.array(z.string()),
		}),
	),
});

export function formatSimulatedJob(result: unknown) {
	const job = demoJob.parse(result);
	const lines = [
		"Orbit keyless demo (simulated; no keys, external services or Testnet spend)",
		`Task: ${job.task}`,
		`Budget: ${job.cap} atomic units`,
	];
	for (const [index, line] of job.lines.entries()) {
		lines.push(
			`${index + 1}. ${line.kind} — line ${line.id}`,
			`   reserved ${line.reserved}, spent ${line.actual ?? "pending"}, reported tokens ${line.tokens}`,
			`   proof ${line.refs.join(", ")}`,
		);
	}
	const pending = job.lines.filter((line) => line.actual === null).length;
	lines.push(
		`Settled lines: ${job.lines.length - pending}/${job.lines.length}. Proofs are simulated local receipts, not transaction hashes.`,
		"Next inspection commands:",
		"  pnpm demo stats",
		`  pnpm demo job show ${job.id}`,
		`  pnpm demo receipt ${job.lines[0]?.id ?? "LINE_ID"}`,
		`Run pnpm demo infer --task "Hello" --budget 0.0000002 for a simulated generation loop.`,
	);
	return lines.join("\n");
}

export function printableDemoResult(args: readonly string[], result: unknown) {
	const guidedRun = args[0] === "run" && !args.includes("--json");
	return guidedRun && demoJob.safeParse(result).success
		? formatSimulatedJob(result)
		: JSON.stringify(result, null, 2);
}

if (entrypoint(import.meta.url)) {
	const args =
		process.argv.length > 2
			? process.argv.slice(2)
			: ["run", "--task", "Review this brief", "--budget", "0.0000003"];
	console.log(printableDemoResult(args, await demo(args)));
}
