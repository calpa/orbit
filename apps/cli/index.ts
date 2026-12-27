#!/usr/bin/env -S node --import tsx
import { parseArgs } from "node:util";
import {
	normalizeChannels,
	watchChannels,
} from "../../packages/channel/watch.ts";
import { inspect } from "../../packages/rails/index.ts";
import { readPolicy } from "../../packages/rails/policy.ts";
import { parse } from "../../packages/schemas/index.ts";
import {
	administerChannel,
	channels,
	reconcile,
} from "../../packages/sdk/audit.ts";
import { doctor } from "../../packages/sdk/doctor.ts";
import { Orbit } from "../../packages/sdk/index.ts";
import { readRegistry } from "../../packages/sdk/registry.ts";
import { writeReport } from "../../packages/sdk/report.ts";
import { entrypoint } from "../../packages/setup/index.ts";
import { serve } from "../providers/start.ts";

export function channelAdminCommand(command: string) {
	if (command === "close-start") return "close_start" as const;
	if (command === "reclaim") return "refund" as const;
	throw Error(`Unknown channel administration command ${command}`);
}

export async function cli(args: string[], orbit = new Orbit()) {
	const {
		positionals: [cmd, argument, jobId],
		values: flags,
	} = parseArgs({
		args,
		allowPositionals: true,
		options: {
			backend: { type: "string" },
			task: { type: "string" },
			budget: { type: "string" },
			"max-cost": { type: "string" },
			kind: { type: "string" },
			out: { type: "string" },
			force: { type: "boolean" },
			json: { type: "boolean" },
		},
	});
	const ledger = orbit.options.ledger;
	switch (cmd) {
		case "channels":
			return channels(orbit.options);
		case "close-start":
		case "reclaim": {
			if (orbit.options.sim) throw Error("Requires a live Testnet channel");
			return administerChannel(
				ledger,
				orbit.options.client,
				argument ?? orbit.options.required("ORBIT_CHANNEL"),
				channelAdminCommand(cmd),
				orbit.options.required("ORBIT_SECRET_KEY"),
			);
		}
		case "reconcile":
			return reconcile(orbit.options);
		case "policy": {
			const { sim, spendPolicy, buyer, client } = orbit.options;
			if (sim) throw Error("SpendPolicy is unavailable in simulation");
			if (!spendPolicy) throw Error("Set ORBIT_SPEND_POLICY");
			const source = buyer();
			if (!source) throw Error("Set ORBIT_BUYER or ORBIT_SECRET_KEY");
			return readPolicy({ client, contract: spendPolicy, source });
		}
		case "doctor":
			return doctor(orbit.options);
		case "services": {
			const path = argument ?? "services.json";
			const registry = await readRegistry(path);
			return {
				path,
				services: flags.kind
					? registry.services.filter((service) => service.kind === flags.kind)
					: registry.services,
			};
		}
		case "report":
			return writeReport(orbit.options, flags.out);
		case "watch": {
			if (orbit.options.sim) throw Error("Requires a live Testnet channel");
			const channels = normalizeChannels(
				(argument ?? orbit.options.required("ORBIT_CHANNEL")).split(","),
			);
			const signer = orbit.options.required("ORBIT_PROVIDER_SECRET");
			const stop = await watchChannels(ledger, channels, signer, {
				rpcUrl: orbit.options.rpcUrl,
				maxFeeStroops: orbit.options.channelMaxFeeStroops,
				log: (message) => console.error(message),
			});
			console.error(
				`Watching ${channels.length} channel(s): ${channels.join(", ")}. Press Ctrl-C to stop.`,
			);
			const { promise, resolve } = Promise.withResolvers<void>();
			const finish = () => {
				process.off("SIGINT", finish);
				process.off("SIGTERM", finish);
				resolve();
			};
			process.once("SIGINT", finish);
			process.once("SIGTERM", finish);
			await promise;
			stop();
			return { watched: channels, stopped: true };
		}
		case "serve": {
			if (!flags.backend)
				throw Error("Use channels, reconcile, serve --backend URL");
			await serve(flags.backend, orbit.options);
			return { listening: orbit.options.port };
		}
		case "inspect":
			return inspect(argument, {});
		case "pay": {
			const job = ledger.job(argument, parse(flags["max-cost"] ?? ""));
			await orbit.pay(job, argument);
			return ledger.show(job);
		}
		case "infer":
			return orbit.infer(
				flags.task ?? "Hello",
				parse(flags.budget ?? ""),
				(s) => process.stderr.write(s),
			);
		case "run":
			if (flags.task) return orbit.run(flags.task, parse(flags.budget ?? ""));
			break;
		case "job":
			if (argument === "show" && jobId) return ledger.show(jobId);
			break;
		case "release":
			if (argument) return orbit.release(argument, flags.force);
			break;
		case "settle":
			if (argument) return orbit.settle(argument);
			break;
		case "receipt":
			return orbit.receipt(argument);
		case "stats":
			return ledger.stats();
	}
	throw Error(
		"Use channels, close-start [CHANNEL], reclaim [CHANNEL], reconcile, policy, doctor, report [--out PATH], services [PATH] [--kind KIND], watch [CHANNEL], serve --backend URL, inspect URL, pay URL --max-cost N, infer [--task TEXT] --budget N, run --task TEXT --budget N, job show ID, receipt ID, settle ID, release ID [--force] or stats",
	);
}
if (entrypoint(import.meta.url))
	cli(process.argv.slice(2))
		.then((x) => console.log(JSON.stringify(x, null, 2)))
		.catch((e) => {
			console.error(e.message);
			process.exitCode = 1;
		});
