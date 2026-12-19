import { channelServer } from "../../packages/channel/index.ts";
import { parse, XLM } from "../../packages/schemas/index.ts";
import { config } from "../../packages/sdk/index.ts";
import { listen, provider } from "./index.ts";

export function serve(backend: string, options = config()) {
	const { ledger, token, sim, required } = options;
	if (sim) throw Error("Use pnpm demo for simulation");
	if (options.channel && token !== XLM) throw Error("Channel requires XLM");
	const channel = options.channel
		? channelServer(
				ledger,
				required("ORBIT_CHANNEL"),
				required("ORBIT_COMMITMENT_PUBLIC"),
				required("ORBIT_MPP_SECRET"),
				required("ORBIT_PAY_TO"),
			)
		: undefined;
	return listen(
		provider(
			ledger,
			required("ORBIT_PAY_TO"),
			token,
			backend,
			parse(required("ORBIT_PER_1K")),
			undefined,
			channel,
			{ backendKey: options.backendKey },
		),
		options.port,
	);
}
if (import.meta.main) {
	const options = config();
	serve(options.required("ORBIT_BACKEND"), options);
}
