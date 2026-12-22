import { StrKey } from "@stellar/stellar-sdk";
import { z } from "zod";
export const XLM = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
export const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
export const asset = z.enum([XLM, USDC]);
export const units = z.int().positive();
export function parse(input: string) {
	const [whole, fraction = ""] = z
		.string()
		.regex(/^\d+(\.\d{1,7})?$/)
		.parse(input)
		.split(".");
	return units.parse(Number(whole + fraction.padEnd(7, "0")));
}
export function decimal(amount: number) {
	return `${units.parse(amount)}`.padStart(8, "0").replace(/(\d{7})$/, ".$1");
}
export const quote = z.object({
	scheme: z.literal("exact"),
	network: z.literal("stellar:testnet"),
	asset,
	amount: z
		.string()
		.regex(/^[1-9]\d*$/)
		.refine((value) => units.safeParse(Number(value)).success),
	payTo: z
		.string()
		.length(56)
		.refine(
			(address) =>
				StrKey.isValidEd25519PublicKey(address) ||
				StrKey.isValidContract(address),
			"Invalid Stellar address",
		),
	maxTimeoutSeconds: z.int().min(1).max(120),
	// A provider offers the same payment twice: with the facilitator sponsoring
	// the fee, and with the buyer paying it from its own balance.
	extra: z.object({ areFeesSponsored: z.boolean() }),
});
export const hash = z.string().regex(/^[a-f0-9]{64}$/);
