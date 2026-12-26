import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { parse } from "@orbit/schemas";
import type { Orbit } from "@orbit/sdk";
import { z } from "zod";
import { exportAudit, verifyAudit } from "../sdk/audit-export.ts";

const empty = z.strictObject({});
const decimal = z.string().regex(/^\d+(\.\d{1,7})?$/);
const mission = z.strictObject({
	task: z.string().trim().min(1),
	budget: decimal,
});

// Fail closed rather than editing provider output or invalidating an audit hash.
function sensitiveText(orbit: Orbit) {
	const names = [
		"ORBIT_SECRET_KEY",
		"ORBIT_PROVIDER_SECRET",
		"ORBIT_BACKEND_KEY",
		"ORBIT_COMMITMENT_SECRET",
		"ORBIT_MPP_SECRET",
	];
	const blocked = [...names];
	for (const name of names) {
		try {
			const value = orbit.options.required(name);
			if (value) blocked.push(value, JSON.stringify(value).slice(1, -1));
		} catch {
			// Unconfigured credentials are optional for local tools.
		}
	}
	return (text: string) => blocked.some((part) => text.includes(part));
}

export function createOrbitTools(orbit: Orbit) {
	const { ledger, token: asset, sim: simulated } = orbit.options;
	const sensitive = sensitiveText(orbit);
	function tool<Schema extends z.ZodObject>(
		description: string,
		inputSchema: Schema,
		run: (input: z.output<Schema>) => unknown,
	) {
		return {
			description,
			inputSchema,
			async handler(input: unknown): Promise<CallToolResult> {
				try {
					const text = JSON.stringify(await run(inputSchema.parse(input)));
					if (sensitive(text)) throw Error("Sensitive tool output withheld");
					return { content: [{ type: "text", text }] };
				} catch (error) {
					const message =
						error instanceof Error && !sensitive(error.message)
							? error.message
							: "Orbit request failed";
					return {
						isError: true,
						content: [{ type: "text", text: `Error: ${message}` }],
					};
				}
			},
		};
	}
	return {
		orbit_stats: tool(
			"Read local ledger totals and policy in atomic units.",
			empty,
			() => ({
				stats: ledger.stats(),
				policy: ledger.policy,
				asset,
				simulated,
			}),
		),
		orbit_policy: tool(
			"Read local payment limits, allowed recipients and stop flag.",
			empty,
			() => ({
				...ledger.policy,
				asset,
				spendPolicyConfigured:
					"spendPolicy" in orbit.options && Boolean(orbit.options.spendPolicy),
			}),
		),
		orbit_pay: tool(
			"Pay an HTTP(S) x402 endpoint up to max_cost in decimal tokens.",
			z.strictObject({
				url: z.url({ protocol: /^https?$/ }),
				max_cost: decimal,
			}),
			async ({ url, max_cost }) => {
				const job = ledger.job(url, parse(max_cost));
				await orbit.pay(job, url);
				return ledger.show(job);
			},
		),
		orbit_infer: tool(
			"Buy inference within a decimal token budget.",
			mission,
			({ task, budget }) => orbit.infer(task, parse(budget), () => {}),
		),
		orbit_run: tool(
			"Run a paid multi-step job within a decimal token budget.",
			mission,
			({ task, budget }) => orbit.run(task, parse(budget)),
		),
		orbit_receipt: tool(
			"Look up a ledger line and check its payment proofs.",
			z.strictObject({ id: z.string().trim().min(1) }),
			({ id }) => orbit.receipt(id),
		),
		orbit_audit_export: tool(
			"Export the local audit chain, including tasks and provider outputs.",
			empty,
			() => exportAudit(ledger),
		),
		orbit_audit_verify: tool(
			"Verify an audit chain locally without checking an anchor.",
			z.strictObject({ bundle: z.record(z.string(), z.unknown()) }),
			({ bundle }) => verifyAudit(bundle),
		),
	};
}

export function createOrbitServer(orbit: Orbit) {
	const server = new McpServer({ name: "orbit", version: "0.1.0" });
	for (const [name, { description, inputSchema, handler }] of Object.entries(
		createOrbitTools(orbit),
	))
		server.registerTool(name, { description, inputSchema }, handler);
	return server;
}
