import { settle } from "../../packages/channel/index.ts";
import { config } from "../../packages/sdk/index.ts";

const { required, ledger, sim, rpcUrl, channelMaxFeeStroops } = config();
if (sim) throw Error("Requires live Testnet ledger");
console.log(
	await settle(ledger, required("ORBIT_CHANNEL"), {
		envelopeSigner: required("ORBIT_PROVIDER_SECRET"),
		rpcUrl,
		maxFeeStroops: channelMaxFeeStroops,
	}),
);
