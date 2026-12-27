import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import type { rpc } from "@stellar/stellar-sdk";
import { z } from "zod";
import { url } from "../apps/cli/demo.ts";
import { listen, provider } from "../apps/providers/index.ts";
import { channelServer, settle } from "../packages/channel/index.ts";
import { feeRoute } from "../packages/rails/recovery.ts";
import {
	decimal,
	hash,
	parse as parseAmount,
	USDC,
	XLM,
} from "../packages/schemas/index.ts";
import { Orbit, type OrbitOptions } from "../packages/sdk/index.ts";
import {
	defaultEnvPath,
	entrypoint,
	expandHome,
	readEnvFile,
	shellQuote,
} from "../packages/setup/index.ts";

function explorer(ref: string) {
	return hash.safeParse(ref).success
		? `https://stellar.expert/explorer/testnet/tx/${ref}`
		: ref;
}

function jobView(job: unknown) {
	return z
		.object({
			id: z.string(),
			lines: z.array(
				z.object({
					id: z.string(),
					kind: z.string(),
					actual: z.number().nullable(),
					refs: z.array(z.string()),
					fee_payer: z.string().nullable().optional(),
					fee: z.number().nullable().optional(),
				}),
			),
		})
		.parse(job);
}

// What a landed transaction was charged and who paid it, read from the
// transaction itself. A party without a name is given its address.
export async function chargedText(
	ref: string,
	client: {
		getTransaction(ref: string): Promise<rpc.Api.GetTransactionResponse>;
	},
	parties: Record<string, string>,
) {
	const tx = await client.getTransaction(ref);
	if (tx.status !== "SUCCESS") return `fee unknown, transaction ${tx.status}`;
	const { source, charged } = feeRoute(tx);
	return `fee ${charged} stroops paid by ${parties[source] ?? source}`;
}

// Step 3's lines: the close's link and what the close was charged.
export async function closeLines(
	ref: string,
	charged: (ref: string) => Promise<string>,
) {
	return [`  close: ${explorer(ref)}`, `  close ${await charged(ref)}`];
}

function assetLabel(token: string) {
	if (token === USDC) return "USDC";
	if (token === XLM) return "XLM";
	throw Error("Expected Testnet XLM or USDC");
}

export async function printJob(
	job: unknown,
	charged: (ref: string) => Promise<string>,
	log: (text: string) => void = console.log,
	options?: Pick<OrbitOptions, "ledger" | "token">,
) {
	const view = jobView(job);
	const label = assetLabel(options?.token ?? XLM);
	for (const line of view.lines) {
		const amount = line.actual === null ? "pending" : decimal(line.actual);
		const refs = line.refs.filter((ref) => hash.safeParse(ref).success);
		// Only x402 payments record which route paid their fee; the escrow's
		// transactions are read from the chain.
		const fee = line.fee_payer
			? `, fee ${line.fee === null || line.fee === undefined ? "pending" : `${line.fee} stroops`} paid by ${line.fee_payer}`
			: "";
		log(`  ${line.kind}: ${amount} ${label}${fee}`);
		const policy = options?.ledger.policyCheck(line.id);
		if (policy) log(`    policy: ${explorer(policy.ref)}`);
		for (const ref of refs) {
			log(`    ${explorer(ref)}`);
			if (!line.fee_payer) log(`    ${await charged(ref)}`);
		}
	}
	return view;
}

export function scriptedBackend() {
	return listen(async (req) => {
		if (req.method !== "POST" || !req.url.endsWith("/chat/completions"))
			return new Response(null, { status: 404 });
		const body = z
			.object({
				messages: z.array(z.object({ content: z.string() })),
				max_tokens: z.int().min(1).max(4096).default(1),
				stream: z.boolean().optional(),
			})
			.parse(await req.json());
		if (!body.stream)
			return Response.json({
				choices: [
					{
						message: { content: "Scripted inference response" },
						finish_reason: "stop",
					},
				],
				usage: { completion_tokens: 1 },
			});
		const chunks = ["Streaming", " inference", " works", "."].slice(
			0,
			body.max_tokens,
		);
		const events = chunks
			.map(
				(text) =>
					`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`,
			)
			.concat(
				`data: ${JSON.stringify({ choices: [], usage: { completion_tokens: chunks.length } })}\n\n`,
				"data: [DONE]\n\n",
			);
		return new Response(events.join(""), {
			headers: { "content-type": "text/event-stream" },
		});
	});
}

async function main() {
	const { values } = parseArgs({
		args: process.argv.slice(2),
		options: {
			env: { type: "string" },
			task: { type: "string", default: "Review this brief" },
			budget: { type: "string", default: "0.0000003" },
			"stream-task": { type: "string", default: "Count to four" },
			"stream-budget": { type: "string", default: "0.0000004" },
			backend: { type: "string" },
			stream: { type: "boolean", default: true },
			"no-stream": { type: "boolean" },
			close: { type: "boolean", default: true },
			"no-close": { type: "boolean" },
			help: { type: "boolean" },
		},
	});
	if (values.help) {
		console.log(
			"Usage: pnpm demo:testnet [--env PATH] [--backend URL] [--no-stream] [--no-close]\nRuns real Testnet x402 and escrow purchases; without --backend service output is scripted. --backend uses an OpenAI-compatible /v1 server for inference. When configured, it also streams inference over MPP and closes the channel.",
		);
		return;
	}
	const envPath = expandHome(values.env ?? defaultEnvPath());
	await readEnvFile(envPath, process.env, { replace: true });
	if (process.env.ORBIT_SIMULATE === "1")
		throw Error("ORBIT_SIMULATE=1 is not allowed for the Testnet demo");
	const database = process.env.ORBIT_DB;
	if (database && database !== ":memory:")
		await mkdir(dirname(database), { recursive: true });
	const orbit = new Orbit();
	const { ledger, token, required } = orbit.options;
	const label = assetLabel(token);
	const scripted = values.backend ? undefined : scriptedBackend();
	if (scripted) await once(scripted, "listening");
	const backendUrl = scripted ? url(scripted) : values.backend;
	if (!backendUrl) throw Error("Backend URL is required");
	const channel = orbit.options.channel
		? channelServer(
				ledger,
				required("ORBIT_CHANNEL"),
				required("ORBIT_COMMITMENT_PUBLIC"),
				required("ORBIT_MPP_SECRET"),
				required("ORBIT_PAY_TO"),
			)
		: undefined;
	const payTo = required("ORBIT_PAY_TO");
	const server = listen(
		provider(ledger, payTo, token, backendUrl, 1000, undefined, channel, {
			backendKey: process.env.ORBIT_BACKEND_KEY,
		}),
	);
	await once(server, "listening");
	orbit.options.base = url(server);
	try {
		console.log("Orbit Testnet demo");
		console.log(
			values.backend
				? "Real x402 and escrow settlement; external OpenAI-compatible backend"
				: "Real x402 and escrow settlement; scripted service output",
		);
		console.log(`Environment: ${envPath}`);
		console.log(`Ledger: ${process.env.ORBIT_DB ?? "orbit.sqlite"}`);
		console.log(`Buyer: ${orbit.options.buyer()}`);
		console.log(`Provider: ${payTo}`);
		console.log("1. Running a budgeted procurement job");
		// Who pays each transaction, by address, for the fee lines.
		const parties: Record<string, string> = { [payTo]: "provider" };
		const payer = orbit.options.buyer();
		if (payer) parties[payer] = "buyer";
		const charged = (ref: string) =>
			chargedText(ref, orbit.options.client, parties);
		const job = await orbit.run(values.task, parseAmount(values.budget));
		const view = await printJob(job, charged, console.log, orbit.options);
		const spend = view.lines.reduce((sum, line) => sum + (line.actual ?? 0), 0);
		const pending = view.lines.filter((line) => line.actual === null).length;
		console.log(
			`Job ${view.id}: spend ${decimal(spend)} ${label}, pending lines ${pending}`,
		);
		if (values.stream && !values["no-stream"] && orbit.options.channel) {
			console.log("2. Streaming inference through the MPP channel");
			process.stdout.write("  stream: ");
			const streamed = await orbit.infer(
				values["stream-task"],
				parseAmount(values["stream-budget"]),
				(text) => process.stdout.write(text),
			);
			process.stdout.write("\n");
			const chunks = "chunks" in streamed ? streamed.chunks : 0;
			const completionTokens =
				"completionTokens" in streamed ? streamed.completionTokens : null;
			console.log(
				`  ${chunks} chunks, ${completionTokens ?? "unknown"} completion tokens, ${streamed.lines.length} cumulative vouchers`,
			);
			await printJob(streamed, charged, console.log, orbit.options);
			if (values.close && !values["no-close"]) {
				console.log(
					"3. Closing the channel with the latest cumulative voucher",
				);
				const ref = await settle(ledger, required("ORBIT_CHANNEL"), {
					envelopeSigner: required("ORBIT_PROVIDER_SECRET"),
					rpcUrl: orbit.options.rpcUrl,
					maxFeeStroops: orbit.options.channelMaxFeeStroops,
				});
				if (ref)
					for (const line of await closeLines(ref, charged)) console.log(line);
				else
					console.log(
						"  close: no payout was necessary or evidence is still pending",
					);
			}
		} else if (!orbit.options.channel) {
			console.log("2. MPP stream skipped: setup did not deploy a channel");
		}
		console.log("Next inspection commands:");
		console.log(`  source ${shellQuote(envPath)} && pnpm orbit stats`);
		if (orbit.options.spendPolicy)
			console.log(`  source ${shellQuote(envPath)} && pnpm orbit policy`);
		console.log(`  source ${shellQuote(envPath)} && pnpm orbit channels`);
		console.log(`  source ${shellQuote(envPath)} && pnpm orbit reconcile`);
	} finally {
		server.close();
		scripted?.close();
		ledger.db.close();
	}
}

if (entrypoint(import.meta.url))
	main().catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	});
