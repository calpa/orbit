/**
 * Self-hosted facilitator: the standard /verify, /settle and /supported API,
 * run with our own testnet key. Use it when no hosted facilitator is available,
 * or to see exactly what verify and settle do on this machine.
 *
 *   npm run facilitator          # listens on :4022
 *   X402_FACILITATOR_URL=http://localhost:4022 npm run server
 */
import { x402Facilitator } from "@x402/core/facilitator";
import { createEd25519Signer } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/facilitator";
import express from "express";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { recorder } from "./evidence.mjs";
import { NETWORK, RPC_URL } from "./network.mjs";
import { loadSecrets, requireKey } from "./secrets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const network = process.env.X402_NETWORK ?? NETWORK;
const port = Number(process.env.PORT ?? 4022);
const rpcUrl = process.env.X402_RPC_URL ?? RPC_URL;
// The library default (50,000 stroops) is often below what a Soroban transfer costs.
const maxTransactionFeeStroops = Number(process.env.X402_MAX_FEE_STROOPS ?? 100_000);
const evidenceDir = process.env.X402_EVIDENCE_DIR ?? "evidence";

const signer = createEd25519Signer(requireKey(loadSecrets(), "X402_FACILITATOR_SECRET"));
const log = recorder(join(root, evidenceDir, "facilitator.jsonl"));

const facilitator = new x402Facilitator()
  .onAfterVerify(async ({ paymentPayload, requirements, result }) => {
    log({
      side: "facilitator",
      call: "verify",
      isValid: result.isValid,
      invalidReason: result.invalidReason,
      payer: result.payer,
      amount: requirements.amount,
      asset: requirements.asset,
      payTo: requirements.payTo,
      payloadKeys: Object.keys(paymentPayload?.payload ?? {}),
    });
  })
  .onAfterSettle(async ({ requirements, result }) => {
    log({ side: "facilitator", call: "settle", amount: requirements.amount, asset: requirements.asset, payTo: requirements.payTo, result });
  })
  .register(network, new ExactStellarScheme([signer], { rpcConfig: { url: rpcUrl }, maxTransactionFeeStroops }));

const app = express();
app.use(express.json());

app.post("/verify", async (req, res) => {
  const { paymentPayload, paymentRequirements } = req.body ?? {};
  res.json(await facilitator.verify(paymentPayload, paymentRequirements));
});

app.post("/settle", async (req, res) => {
  const { paymentPayload, paymentRequirements } = req.body ?? {};
  try {
    res.json(await facilitator.settle(paymentPayload, paymentRequirements));
  } catch (error) {
    log({ side: "facilitator", call: "settle", error: error.message });
    res.status(502).json({
      success: false,
      transaction: "",
      errorReason: "Settlement aborted",
      network: paymentRequirements?.network ?? "unknown",
    });
  }
});

app.get("/supported", (_req, res) => {
  res.json(facilitator.getSupported());
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", signer: signer.address, network });
});

app.listen(port, () => {
  console.log(`facilitator listening on http://localhost:${port} (signer ${signer.address}, network ${network})`);
});
