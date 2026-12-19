import { createEd25519Signer } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";

const network = "stellar:testnet";
const paymentRequirements = {
	scheme: "exact",
	network,
	amount: "1",
	asset: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
	payTo: process.env.PAY,
	maxTimeoutSeconds: 60,
	extra: { areFeesSponsored: true },
};
try {
	const client = new ExactStellarScheme(
		createEd25519Signer(process.env.ORBIT_SECRET_KEY, network),
	);
	const paymentPayload = {
		...(await client.createPaymentPayload(2, paymentRequirements)),
		accepted: paymentRequirements,
	};
	for (const op of ["verify", "settle"]) {
		const res = await fetch(`https://www.x402.org/facilitator/${op}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				x402Version: 2,
				paymentRequirements,
				paymentPayload,
			}),
		});
		console.log(res.status, (await res.text()).slice(0, 400));
	}
} catch (e) {
	console.log(e.message, e.cause?.message);
}
