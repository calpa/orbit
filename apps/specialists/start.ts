import { once } from "node:events";
import { config } from "../../packages/sdk/index.ts";
import { entrypoint } from "../../packages/setup/index.ts";
import { listen } from "../providers/index.ts";
import { specialist } from "./index.ts";

export async function serveSpecialist(
	options = config(),
	deps: { listen?: typeof listen } = {},
) {
	const { ledger, token, sim, required } = options;
	if (sim) throw Error("Use pnpm demo for simulation");
	const payTo = required("ORBIT_PAY_TO");
	const server = (deps.listen ?? listen)(
		specialist(ledger, payTo, token),
		options.specialistPort,
	);
	await once(server, "listening");
	return server;
}

if (entrypoint(import.meta.url)) {
	const options = config();
	serveSpecialist(options).catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	});
}
