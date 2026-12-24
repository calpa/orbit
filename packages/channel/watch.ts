import type { Ledger } from "../core/index.ts";
import { type MonitorDependencies, monitorChannel } from "./monitor.ts";

export type WatchChannelsOptions = {
	rpcUrl?: string;
	maxFeeStroops?: number;
	log?: (message: string) => void;
	monitor?: typeof monitorChannel;
	deps?: Partial<MonitorDependencies>;
};

export function normalizeChannels(channels: string[]) {
	return [
		...new Set(channels.map((channel) => channel.trim()).filter(Boolean)),
	];
}

export async function watchChannels(
	ledger: Ledger,
	channels: string[],
	envelopeSigner: string,
	options: WatchChannelsOptions = {},
) {
	const unique = normalizeChannels(channels);
	if (!unique.length) throw Error("Set ORBIT_CHANNEL or pass a channel ID");
	const log = options.log ?? ((message: string) => console.error(message));
	const monitor = options.monitor ?? monitorChannel;
	const stops: (() => void)[] = [];
	try {
		for (const channel of unique) {
			const stop = await monitor(
				ledger,
				channel,
				envelopeSigner,
				options.rpcUrl,
				log,
				{
					...options.deps,
					maxFeeStroops: options.maxFeeStroops,
				},
			);
			stops.push(stop);
		}
	} catch (error) {
		for (const stop of stops) stop();
		throw error;
	}
	let stopped = false;
	return () => {
		if (stopped) return;
		stopped = true;
		for (const stop of stops) stop();
	};
}
