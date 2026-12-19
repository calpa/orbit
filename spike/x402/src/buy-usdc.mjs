/**
 * Gets testnet USDC for the payer by selling XLM on the testnet order book
 * (Circle's faucet needs an interactive browser; this path needs none).
 *
 *   npm run buy-usdc                          # spends 60 XLM, expects at least 4 USDC
 *   X402_XLM_SPEND=120 X402_USDC_MIN=10 npm run buy-usdc
 *
 * The testnet book is thin: on 2026-12-19 the best USDC sellers asked about
 * 9.3 to 11 XLM per USDC for sizes of a few USDC, so 60 XLM bought about 5 USDC.
 * Skips when the payer already holds at least X402_USDC_MIN USDC.
 */
import { Asset, BASE_FEE, Horizon, Keypair, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { HORIZON_URL, USDC_ISSUER } from "./network.mjs";
import { loadSecrets, requireKey } from "./secrets.mjs";

const sendAmount = process.env.X402_XLM_SPEND ?? "60"; // XLM
const destMin = process.env.X402_USDC_MIN ?? "4"; // USDC

const payer = Keypair.fromSecret(requireKey(loadSecrets(), "X402_PAYER_SECRET"));
const usdc = new Asset("USDC", USDC_ISSUER);
const server = new Horizon.Server(HORIZON_URL);

const held = Number(
  (await server.loadAccount(payer.publicKey())).balances.find((b) => b.asset_code === "USDC")?.balance ?? "0",
);
if (held >= Number(destMin)) {
  console.log(`payer ${payer.publicKey()} already holds ${held} USDC`);
  process.exit(0);
}

const account = await server.loadAccount(payer.publicKey());
const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
  .addOperation(
    Operation.pathPaymentStrictSend({
      sendAsset: Asset.native(),
      sendAmount,
      destination: payer.publicKey(),
      destAsset: usdc,
      destMin,
    }),
  )
  .setTimeout(60)
  .build();
tx.sign(payer);

const result = await server.submitTransaction(tx);
if (!result.successful) {
  console.error(JSON.stringify(result));
  process.exit(1);
}
const bought = Number(
  (await server.loadAccount(payer.publicKey())).balances.find((b) => b.asset_code === "USDC")?.balance ?? "0",
);
console.log(`sold ${sendAmount} XLM for USDC in ${result.hash}; payer ${payer.publicKey()} now holds ${bought} USDC`);
