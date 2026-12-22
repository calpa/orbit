import { setTimeout as wait } from "node:timers/promises";
import { getChannelState, watchChannel } from "@stellar/mpp/channel/server";
import type { Ledger } from "../core/index.ts";
import { DEFAULT_CHANNEL_MAX_FEE_STROOPS, settle } from "./index.ts";

export type MonitorDependencies = {
	state: typeof getChannelState;
	watch: typeof watchChannel;
	close: typeof settle;
	sleep?: (ms: number) => Promise<void>;
	attempts?: number;
	retryMs?: number;
	// The close ceiling in stroops; the pinned MPP build's default when unset.
	maxFeeStroops?: number;
};

export const MONITOR_ATTEMPTS = 10;
export const MONITOR_RETRY_MS = 15000;

const live: MonitorDependencies = {
	state: getChannelState,
	watch: watchChannel,
	close: settle,
	sleep: wait,
	attempts: MONITOR_ATTEMPTS,
	retryMs: MONITOR_RETRY_MS,
};

export async function monitorChannel(
	ledger: Ledger,
	channel: string,
	envelopeSigner: string,
	rpcUrl?: string,
	log: (message: string) => void = () => {},
	deps: Partial<MonitorDependencies> = live,
) {
	const {
		state: readState = live.state,
		watch = live.watch,
		close = live.close,
	} = deps;
	const attempts = deps.attempts ?? MONITOR_ATTEMPTS;
	const retryMs = deps.retryMs ?? MONITOR_RETRY_MS;
	const sleep = deps.sleep ?? wait;
	let state: Awaited<ReturnType<MonitorDependencies["state"]>> | undefined;
	let stateError: unknown;
	for (let attempt = 1; attempt <= attempts && !state; attempt++) {
		try {
			state = await readState({
				channel,
				network: "stellar:testnet",
				rpcUrl,
			});
		} catch (error) {
			stateError = error;
			if (attempt === attempts) break;
			const message = error instanceof Error ? error.message : "unknown error";
			log(
				`Channel state read attempt ${attempt} failed: ${message}; retrying monitor initialization`,
			);
			await sleep(retryMs);
		}
	}
	if (!state)
		throw stateError instanceof Error
			? stateError
			: Error("Channel state unavailable");
	let closing: Promise<void> | null = null;
	const settleNow = (reason: string) => {
		if (!closing) {
			closing = (async () => {
				for (let attempt = 1; attempt <= attempts; attempt++) {
					try {
						const ref = await close(
							ledger,
							channel,
							envelopeSigner,
							rpcUrl,
							undefined,
							undefined,
							deps.maxFeeStroops ?? DEFAULT_CHANNEL_MAX_FEE_STROOPS,
						);
						log(
							ref
								? `Channel close confirmed in ${ref} after ${reason}`
								: `Channel close already settled or unnecessary after ${reason}`,
						);
						return;
					} catch (error) {
						const message =
							error instanceof Error ? error.message : "unknown error";
						if (attempt === attempts) {
							log(
								`Channel close failed after ${reason}: ${message}; giving up after ${attempts} attempts`,
							);
							return;
						}
						log(
							`Channel close attempt ${attempt} failed after ${reason}: ${message}; retrying`,
						);
						await sleep(retryMs);
					}
				}
			})().finally(() => {
				closing = null;
			});
		}
		return closing;
	};
	if (state.closeEffectiveAtLedger !== null)
		void settleNow("an already-started close");
	const stop = watch({
		channel,
		network: "stellar:testnet",
		rpcUrl,
		startLedger: state.currentLedger,
		onEvent(event) {
			if (event.type === "close")
				void settleNow(`close event at ledger ${event.ledger}`);
		},
		onError(error) {
			log(`Channel watch error: ${error.message}`);
		},
	});
	return stop;
}
