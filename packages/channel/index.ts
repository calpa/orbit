import { channel as buyer } from "@stellar/mpp/channel/client";
import {
	closeWithLatestCommitment,
	channel as seller,
} from "@stellar/mpp/channel/server";
import type { Store } from "mppx";
import { Mppx as Client } from "mppx/client";
import { Mppx as Server } from "mppx/server";
import type { Ledger } from "../core/index.ts";
import { decimal, XLM } from "../schemas/index.ts";

function store(ledger: Ledger): Store.AtomicStore {
	const db = ledger.db;
	db.exec("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT)");
	const get = (k: string) =>
		JSON.parse(
			String(db.prepare("SELECT v FROM kv WHERE k=?").get(k)?.v ?? null),
		);
	const put = (k: string, v: unknown) =>
		db
			.prepare("INSERT OR REPLACE INTO kv VALUES(?,?)")
			.run(k, JSON.stringify(v));
	const del = (k: string) => db.prepare("DELETE FROM kv WHERE k=?").run(k);
	return {
		async get(k) {
			return get(k);
		},
		async put(k, v) {
			put(k, v);
		},
		async delete(k) {
			del(k);
		},
		async update(k, fn) {
			return ledger.atomic(() => {
				const change = fn(get(k));
				if (change.op === "set") put(k, change.value);
				if (change.op === "delete") del(k);
				return change.result;
			});
		},
	};
}
export function channelServer(
	ledger: Ledger,
	channel: string,
	commitmentKey: string,
	secretKey: string,
	recipient: string,
) {
	const server = Server.create({
		secretKey,
		methods: [
			seller({
				channel,
				commitmentKey,
				recipient,
				currency: XLM,
				network: "stellar:testnet",
				store: store(ledger),
			}),
		],
	});
	return async (req: Request, amount: number, run: () => Promise<Response>) => {
		const result = await server.channel({ channel, amount: decimal(amount) })(
			req,
		);
		if (result.status === 402) return result.challenge;
		return result.withReceipt(await run());
	};
}
export async function voucher(
	ledger: Ledger,
	channel: string,
	commitmentSecret: string,
	amount: number,
	url: string,
	init: RequestInit,
) {
	let ref = "";
	let challenged = false;
	const client = Client.create({
		polyfill: false,
		methods: [
			buyer({
				commitmentSecret,
				network: "stellar:testnet",
				allowedChannels: [channel],
				store: store(ledger),
				onProgress(event) {
					if (event.type === "challenge") {
						if (challenged || BigInt(event.amount) !== BigInt(amount))
							throw Error("Unexpected MPP price");
						challenged = true;
					}
					if (event.type === "signed")
						ref = `voucher:${channel}:${event.cumulativeAmount}`;
				},
			}),
		],
	});
	const response = await client.fetch(url, { ...init, redirect: "error" });
	if (!ref || !response.ok || !response.headers.has("payment-receipt"))
		throw Error("Missing MPP receipt");
	return { response, ref };
}
export async function settle(
	ledger: Ledger,
	channel: string,
	envelopeSigner: string,
) {
	const storage = store(ledger);
	const ref = await closeWithLatestCommitment({
		store: storage,
		channel,
		network: "stellar:testnet",
		feePayer: { envelopeSigner },
	});
	if (ref) {
		const state = (await storage.get(
			`stellar:channel:cumulative:${channel}`,
		)) as { amount: string };
		ledger.credit(ref, Number(state.amount));
		await storage.put(`close:${channel}`, ref);
	}
	return ref;
}

export async function channelClose(ledger: Ledger, channel: string) {
	const ref = await store(ledger).get(`close:${channel}`);
	return typeof ref === "string" ? ref : null;
}
