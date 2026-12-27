#!/usr/bin/env -S node --import tsx
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Orbit } from "@orbit/sdk";
import { createOrbitServer } from "./tools.ts";

try {
	const server = createOrbitServer(new Orbit());
	await server.connect(new StdioServerTransport());
} catch {
	console.error(
		"Orbit MCP startup failed. Check the ledger and configuration.",
	);
	process.exitCode = 1;
}
