import { once } from "node:events";
import { url } from "../apps/cli/demo.ts";
import { cli } from "../apps/cli/index.ts";
import { listen, provider } from "../apps/providers/index.ts";
import { channelServer } from "../packages/channel/index.ts";
import { Orbit } from "../packages/sdk/index.ts";

const orbit = new Orbit();
const backend = listen(async () =>
	Response.json({
		choices: [{ message: { content: "Hi" }, finish_reason: "length" }],
		usage: { completion_tokens: 1 },
	}),
);
await once(backend, "listening");
const { required, ledger, token } = orbit.options;
const channel = orbit.options.channel
	? channelServer(
			ledger,
			required("ORBIT_CHANNEL"),
			required("ORBIT_COMMITMENT_PUBLIC"),
			required("ORBIT_MPP_SECRET"),
			required("ORBIT_PAY_TO"),
		)
	: undefined;
const server = listen(
	provider(
		ledger,
		required("ORBIT_PROVIDERS").split(",")[0],
		token,
		url(backend),
		1000,
		undefined,
		channel,
	),
);
await once(server, "listening");
orbit.options.base = url(server);
try {
	console.log(JSON.stringify(await cli(process.argv.slice(2), orbit)));
} finally {
	server.close();
	backend.close();
}
