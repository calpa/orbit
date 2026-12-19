import { randomUUID } from "node:crypto";
import { events } from "../../packages/channel/stream.ts";

// Each capability releases exactly one buffered delta after MPP verification.
export class Streams {
	private waiting = new Map<string, () => void>();
	async claim(key: string) {
		const release = this.waiting.get(key);
		if (!release) return new Response(null, { status: 409 });
		release();
		return Response.json({ ok: true });
	}
	open(upstream: Response, limit: number) {
		const abort = new AbortController();
		const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(90000)]);
		const waiting = this.waiting;
		const body = new ReadableStream<Uint8Array>({
			async start(controller) {
				const send = (value: unknown) =>
					controller.enqueue(Buffer.from(`data: ${JSON.stringify(value)}\n\n`));
				let count = 0;
				try {
					for await (const event of events(upstream)) {
						signal.throwIfAborted();
						const delta = event.choices?.[0]?.delta;
						const text =
							delta?.content || delta?.reasoning_content || delta?.reasoning;
						if (text) {
							if (typeof text !== "string" || count >= limit)
								throw Error("Invalid model stream");
							if (count++) {
								const key = randomUUID();
								const ready = Promise.withResolvers<void>();
								const cancel = () => ready.reject(Error("Claim expired"));
								waiting.set(key, () => {
									waiting.delete(key);
									ready.resolve();
								});
								signal.addEventListener("abort", cancel, { once: true });
								try {
									send({ claim: key });
									await ready.promise;
								} finally {
									waiting.delete(key);
									signal.removeEventListener("abort", cancel);
								}
							}
							send({ text });
						}
						if (event.usage) send({ usage: event.usage });
					}
					controller.enqueue(Buffer.from("data: [DONE]\n\n"));
					controller.close();
				} catch (error) {
					controller.error(error);
				}
			},
			cancel() {
				abort.abort();
			},
		});
		return new Response(body, {
			headers: { "content-type": "text/event-stream" },
		});
	}
}
