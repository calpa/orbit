import { once } from "node:events";
import { channelServer } from "../../packages/channel/index.ts";
import type { monitorChannel } from "../../packages/channel/monitor.ts";
import { parse, XLM } from "../../packages/schemas/index.ts";
import { config } from "../../packages/sdk/index.ts";
import { entrypoint } from "../../packages/setup/index.ts";
import { listen, provider } from "./index.ts";

type ServeDependencies = {
	monitor?: typeof monitorChannel;
	listen?: typeof listen;
};

export async function serve(
	backend: string,
	options = config(),
	deps: ServeDependencies = {},
) {
	const { ledger, token, sim, required } = options;
	if (sim) throw Error("Use pnpm demo for simulation");
	if (options.channel && token !== XLM) throw Error("Channel requires XLM");
	const closeSigner = options.channel
		? required("ORBIT_PROVIDER_SECRET")
		: undefined;
	const channel = options.channel
		? channelServer(
				ledger,
				required("ORBIT_CHANNEL"),
				required("ORBIT_COMMITMENT_PUBLIC"),
				required("ORBIT_MPP_SECRET"),
				required("ORBIT_PAY_TO"),
			)
		: undefined;
	const channelId = options.channel;
	const payTo = required("ORBIT_PAY_TO");
	const price = parse(required("ORBIT_PER_1K"));
	let stopMonitor: (() => void) | undefined;
	if (channelId && closeSigner) {
		const monitor =
			deps.monitor ??
			(await import("../../packages/channel/monitor.ts")).monitorChannel;
		stopMonitor = await monitor(
			ledger,
			channelId,
			closeSigner,
			options.rpcUrl,
			(message) => console.error(message),
			{ maxFeeStroops: options.channelMaxFeeStroops },
		);
	}
	let server: ReturnType<typeof listen>;
	try {
		server = (deps.listen ?? listen)(
			provider(ledger, payTo, token, backend, price, undefined, channel, {
				backendKey: options.backendKey,
			}),
			options.port,
		);
	} catch (error) {
		stopMonitor?.();
		throw error;
	}
	try {
		await once(server, "listening");
	} catch (error) {
		stopMonitor?.();
		throw error;
	}
	if (stopMonitor) server.on("close", stopMonitor);
	return server;
}
if (entrypoint(import.meta.url)) {
	const options = config();
	serve(options.required("ORBIT_BACKEND"), options).catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	});
}
