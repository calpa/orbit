import { createServer } from "node:http";
import { pipeline } from "node:stream/promises";
import { z } from "zod";
import type { channelServer } from "../../packages/channel/index.ts";
import type { Ledger } from "../../packages/core/index.ts";
import {
	BACKEND_TIMEOUT_MS,
	paywall,
	type Relay,
} from "../../packages/rails/index.ts";
import { quote, units } from "../../packages/schemas/index.ts";
import { Streams } from "./stream.ts";
export function provider(
	ledger: Ledger,
	payTo: string,
	asset: string,
	backend: string,
	rate: number,
	// Left out, each offer goes to its own settler: the public facilitator for a
	// sponsored fee, this provider for one the buyer pays.
	relay?: Relay,
	channel?: ReturnType<typeof channelServer>,
	options: {
		backendKey?: string;
		verifyReceipt?: (value: unknown) => string;
	} = {},
) {
	const streams = new Streams();
	return async (req: Request) => {
		const path = new URL(req.url).pathname;
		const claim = path.match(/^\/claim\/([a-f0-9-]{36})$/);
		const price = units.parse(
			Number((BigInt(units.parse(rate)) + 999n) / 1000n),
		);
		if (channel && claim && req.method === "POST")
			return channel(req, price, () => streams.claim(claim[1]));
		const streaming = path === "/channel";
		const chat = path === "/v1/chat/completions" || path === "/channel";
		const specialist = path === "/specialist";
		if (!chat && path !== "/api" && !specialist)
			return new Response(null, { status: 404 });
		const body =
			chat && req.method === "POST"
				? z
						.object({
							model: z.string(),
							messages: z.array(
								z.object({
									role: z.enum(["system", "user", "assistant"]),
									content: z.string(),
								}),
							),
							max_tokens: z.int().min(1).max(4096).default(1),
						})
						.parse(await req.json())
				: null;
		const amount = chat
			? units.parse(
					Number(
						(BigInt(units.parse(rate)) * BigInt(body?.max_tokens ?? 1) + 999n) /
							1000n,
					),
				)
			: 1;
		async function run() {
			if (!chat) {
				const task = new URL(req.url).searchParams.get("task") ?? "";
				const words = task.trim() ? task.trim().split(/\s+/).length : 0;
				if (specialist)
					return Response.json({
						output: `Scripted specialist review: ${words} words in brief`,
						specialist: "scripted",
						scripted: true,
						words,
					});
				return Response.json({ words, scripted: true });
			}
			if (!body) return new Response(null, { status: 405 });
			const response = await fetch(`${backend}/chat/completions`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					...(options.backendKey
						? { authorization: `Bearer ${options.backendKey}` }
						: {}),
				},
				body: JSON.stringify({
					...body,
					stream: streaming,
					...(streaming ? { stream_options: { include_usage: true } } : {}),
				}),
				signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
			});
			if (!response.ok) throw Error("Inference failed");
			if (streaming) return streams.open(response, body.max_tokens);
			const data = await response.json();
			z.object({
				usage: z.object({
					completion_tokens: z.int().min(0).max(body.max_tokens),
				}),
			}).parse(data);
			return Response.json(data);
		}
		if (path === "/channel")
			return channel && body
				? channel(req, price, run)
				: new Response(null, { status: 404 });
		if (chat && !body && req.headers.has("payment-signature"))
			return new Response(null, { status: 405 });
		return paywall(
			req,
			quote.parse({
				scheme: "exact",
				network: "stellar:testnet",
				payTo,
				amount: String(amount),
				asset,
				maxTimeoutSeconds: 60,
				extra: { areFeesSponsored: true },
			}),
			(...args) => ledger.credit(...args),
			run,
			relay,
			options.verifyReceipt,
		);
	};
}
export function listen(handle: (req: Request) => Promise<Response>, port = 0) {
	return createServer(async (req, res) => {
		try {
			const chunks = [];
			let size = 0;
			for await (const chunk of req) {
				size += chunk.length;
				if (size > 1048576) throw Error("Request too large");
				chunks.push(chunk);
			}
			const result = await handle(
				new Request(`http://${req.headers.host}${req.url}`, {
					method: req.method,
					headers: req.headers as Record<string, string>,
					body: size ? Buffer.concat(chunks) : undefined,
				}),
			);
			res.writeHead(result.status, Object.fromEntries(result.headers));
			if (result.body) await pipeline(result.body, res);
			else res.end();
		} catch {
			if (res.headersSent || res.destroyed) return res.destroy();
			res.writeHead(400);
			res.end("Request failed");
		}
	}).listen(port, "127.0.0.1");
}
