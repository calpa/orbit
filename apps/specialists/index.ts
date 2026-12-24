import type { Ledger } from "../../packages/core/index.ts";
import { paywall, type Relay } from "../../packages/rails/index.ts";
import { quote } from "../../packages/schemas/index.ts";

export type SpecialistReview = {
	output: string;
	specialist: string;
	scripted: boolean;
	words: number;
};

export function scriptedSpecialistReview(task: string): SpecialistReview {
	const words = task.trim() ? task.trim().split(/\s+/).length : 0;
	return {
		output: `Scripted specialist review: ${words} words in brief`,
		specialist: "scripted",
		scripted: true,
		words,
	};
}

export function specialist(
	ledger: Ledger,
	payTo: string,
	asset: string,
	options: {
		relay?: Relay;
		verifyReceipt?: (value: unknown) => string;
		review?: (task: string) => SpecialistReview | Promise<SpecialistReview>;
	} = {},
) {
	return async (req: Request) => {
		const url = new URL(req.url);
		if (url.pathname !== "/specialist") {
			return new Response(null, { status: 404 });
		}
		if (req.method !== "GET") {
			return new Response(null, { status: 405 });
		}
		const task = url.searchParams.get("task") ?? "";
		const terms = quote.parse({
			scheme: "exact",
			network: "stellar:testnet",
			payTo,
			amount: "1",
			asset,
			maxTimeoutSeconds: 60,
			extra: { areFeesSponsored: true },
		});
		const review = options.review ?? scriptedSpecialistReview;
		return paywall(
			req,
			terms,
			(...args) => ledger.credit(...args),
			async () => Response.json(await review(task)),
			options.relay,
			options.verifyReceipt,
		);
	};
}
