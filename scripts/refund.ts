// Testnet only. Both parties are controlled here. Any review text is scripted.
import { createHash } from "node:crypto";
import { Keypair } from "@stellar/stellar-sdk";
import { hire } from "../packages/rails/escrow.ts";
import { config } from "../packages/sdk/index.ts";

export async function runRefund(mode: "review-timeout" | "missed-delivery") {
	const { required, client, ledger, token, sim } = config();
	if (sim) throw Error("Requires Testnet");
	const buyer = Keypair.fromSecret(required("ORBIT_SECRET_KEY"));
	const provider = Keypair.fromSecret(required("ORBIT_PROVIDER_SECRET"));
	const contract = required("ORBIT_ESCROW");
	const task =
		mode === "review-timeout" ? "Test review timeout" : "Test missed delivery";
	const job = ledger.job(task, 1);
	const id = ledger.reserve(job, "hire", provider.publicKey(), 1);
	const { output, refs } = await hire(
		task,
		1,
		token,
		buyer,
		provider,
		contract,
		(ref) => {
			ledger.record(id, ref);
			console.log("Submitting", ref);
		},
		createHash("sha256").update(id).digest(),
		mode,
		client,
	);
	ledger.finish(id, 0, refs, 0, output);
	console.log(ledger.show(job));
}
