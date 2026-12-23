import { settle } from "../../packages/channel/index.ts";
import { XLM } from "../../packages/schemas/index.ts";
import { config } from "../../packages/sdk/index.ts";

const { required, ledger, token, sim, rpcUrl, channelMaxFeeStroops } = config();
if (sim || token !== XLM) throw Error("Requires live Testnet XLM ledger");
console.log(
	await settle(ledger, required("ORBIT_CHANNEL"), {
		envelopeSigner: required("ORBIT_PROVIDER_SECRET"),
		rpcUrl,
		maxFeeStroops: channelMaxFeeStroops,
	}),
);
