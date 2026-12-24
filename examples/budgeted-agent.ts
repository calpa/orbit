import { parse } from "../packages/schemas/index.ts";
import { config, Orbit } from "../packages/sdk/index.ts";

const task = process.argv.slice(2).join(" ") || "Review this brief";
const budget = parse(process.env.ORBIT_TASK_BUDGET ?? "0.0000003");
const orbit = new Orbit(config());
const job = await orbit.run(task, budget);
console.log(
	JSON.stringify(
		{
			id: job.id,
			lines: job.lines.length,
			spend: orbit.options.ledger.stats().spend,
			asset: orbit.options.token,
		},
		null,
		2,
	),
);
