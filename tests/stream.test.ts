import { once } from "node:events";
import { afterEach, expect, test, vi } from "vitest";
import { url } from "../apps/cli/demo.ts";
import { listen, provider } from "../apps/providers/index.ts";
import { events } from "../packages/channel/stream.ts";
import { XLM } from "../packages/schemas/index.ts";
import { Orbit } from "../packages/sdk/index.ts";
import { scriptedBackend } from "../scripts/demo-testnet.ts";

// Simulate only MPP authorization and the model, retaining HTTP streaming and ledger writes.
vi.mock("../packages/channel/index.ts", () => ({
	// Only the voucher goes to the chain in these tests; the close ceiling is read.
	DEFAULT_CHANNEL_MAX_FEE_STROOPS: 50_000_000,
	settle: async () => null,
	channelMaxFee: () => 10_000_000,
	voucher: async (
		_: unknown,
		channel: string,
		_key: string,
		_price: number,
		path: string,
		init: RequestInit,
	) => {
		const response = await fetch(path, init);
		if (!response.ok) throw Error("Rejected");
		return { response, ref: `voucher:${channel}:${++sequence}` };
	},
}));
let sequence = 0;
afterEach(() => vi.unstubAllEnvs());
test("one capped generation, two paid deltas, no claim for metadata or spare fraction", async () => {
	sequence = 0;
	for (const [k, v] of Object.entries({
		ORBIT_DB: ":memory:",
		ORBIT_ASSET: XLM,
		ORBIT_CHANNEL: "channel",
		ORBIT_PROVIDERS: "channel",
		ORBIT_CHUNK_PRICE: "0.0000002",
		ORBIT_COMMITMENT_SECRET: crypto.randomUUID(),
		ORBIT_SIMULATE: "0",
	}))
		vi.stubEnv(k, v);
	const o = new Orbit();
	const model = vi.fn(async (req: Request) => {
		const { stream, max_tokens } = await req.json();
		expect([stream, max_tokens]).toEqual([true, 2]);
		return new Response(
			`${["", "a", "b"].map((content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\r\n\r\n`).join("")}data: {"usage":{"completion_tokens":2}}\n\ndata: [DONE]\n\n`,
		);
	});
	const backend = listen(model);
	await once(backend, "listening");
	const gate = vi.fn(
		async (_req: Request, n: number, run: () => Promise<Response>) => {
			expect(n).toBe(2);
			return run();
		},
	);
	const server = listen(
		provider(o.options.ledger, "p", XLM, url(backend), 2000, undefined, gate),
	);
	await once(server, "listening");
	try {
		o.options.base = url(server);
		const emit = vi.fn();
		expect(await o.infer("task", 5, emit)).toMatchObject({
			chunks: 2,
			completionTokens: 2,
			lines: [{ actual: 2 }, { actual: 2 }],
		});
		expect(emit.mock.calls).toEqual([["a"], ["b"]]);
		expect(gate).toHaveBeenCalledTimes(2);
		expect(model).toHaveBeenCalledTimes(1);
		expect(o.options.ledger.stats()).toMatchObject({ spend: 4, pending: 0 });
	} finally {
		server.close();
		backend.close();
	}
});
test("split UTF-8 and truncated SSE", async () => {
	const bytes = Buffer.from('data: {"text":"🌊"}\n\n');
	const it = events(
		new Response(
			new ReadableStream({
				start(c) {
					for (const b of bytes) c.enqueue(Uint8Array.of(b));
					c.close();
				},
			}),
		),
	);
	expect((await it.next()).value.text).toBe("🌊");
	await expect(it.next()).rejects.toThrow(/Truncated/);
});

test("an overproducing backend cannot trigger a claim beyond the paid cap", async () => {
	const { Streams } = await import("../apps/providers/stream.ts");
	const streams = new Streams();
	const data = 'data: {"choices":[{"delta":{"content":"a"}}]}\n\n';
	const source = new Response(`${data.repeat(2)}data: [DONE]\n\n`);
	const output = events(streams.open(source, 1));
	const values = [];
	await expect(
		(async () => {
			for await (const event of output) values.push(event);
		})(),
	).rejects.toThrow(/Invalid model stream/);
	expect(values.length).toBeLessThanOrEqual(1);
	expect(await streams.claim(crypto.randomUUID())).toMatchObject({
		status: 409,
	});
});

test("the guided stream completes normally with a one-token budget", async () => {
	sequence = 0;
	for (const [k, v] of Object.entries({
		ORBIT_DB: ":memory:",
		ORBIT_ASSET: XLM,
		ORBIT_CHANNEL: "channel",
		ORBIT_PROVIDERS: "channel",
		ORBIT_CHUNK_PRICE: "0.0000001",
		ORBIT_COMMITMENT_SECRET: crypto.randomUUID(),
		ORBIT_SIMULATE: "0",
	}))
		vi.stubEnv(k, v);
	const orbit = new Orbit();
	const backend = scriptedBackend();
	await once(backend, "listening");
	const gate = vi.fn(
		async (_req: Request, amount: number, run: () => Promise<Response>) => {
			expect(amount).toBe(1);
			return run();
		},
	);
	const server = listen(
		provider(
			orbit.options.ledger,
			"p",
			XLM,
			url(backend),
			1000,
			undefined,
			gate,
		),
	);
	await once(server, "listening");
	try {
		orbit.options.base = url(server);
		const emit = vi.fn();
		await expect(orbit.infer("task", 1, emit)).resolves.toMatchObject({
			chunks: 1,
			completionTokens: 1,
			lines: [{ actual: 1 }],
		});
		expect(emit.mock.calls).toEqual([["Streaming"]]);
		expect(gate).toHaveBeenCalledTimes(1);
		expect(orbit.options.ledger.stats()).toMatchObject({
			spend: 1,
			pending: 0,
		});
	} finally {
		server.close();
		backend.close();
	}
});

test("the guided scripted backend honors a one-token stream cap", async () => {
	const backend = scriptedBackend();
	await once(backend, "listening");
	try {
		const response = await fetch(`${url(backend)}/chat/completions`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				messages: [{ content: "Count" }],
				max_tokens: 1,
				stream: true,
			}),
		});
		const text = await response.text();
		expect(text.match(/"content"/g)).toHaveLength(1);
		expect(text).toContain('"completion_tokens":1');
	} finally {
		backend.close();
	}
});
