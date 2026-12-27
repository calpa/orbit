import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { Orbit } from "@orbit/sdk";
import { createOrbitServer } from "./tools.ts";

export async function connectTestClient(orbit: Orbit) {
	const [local, remote] = InMemoryTransport.createLinkedPair();
	const server = createOrbitServer(orbit);
	const client = new Client({ name: "orbit-test", version: "0.1.0" });
	await server.connect(remote);
	await client.connect(local);
	return client;
}
