/**
 * Resource server: one paid route behind the standard x402 payment middleware.
 *
 *   X402_FACILITATOR_URL=https://www.x402.org/facilitator npm run server
 *
 * Everything that crosses the facilitator API (verify, settle, supported) and the
 * HTTP boundary is recorded to evidence/server.jsonl.
 */
import { decodePaymentRequiredHeader, decodePaymentResponseHeader, decodePaymentSignatureHeader } from "@x402/core/http";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { paymentMiddleware, x402ResourceServer } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import express from "express";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describePayment, recorder } from "./evidence.mjs";
import { NETWORK } from "./network.mjs";
import { loadSecrets, requireKey } from "./secrets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const network = process.env.X402_NETWORK ?? NETWORK;
const port = Number(process.env.PORT ?? 3000);
const price = process.env.X402_PRICE ?? "0.01";
const facilitatorUrl = process.env.X402_FACILITATOR_URL ?? "https://www.x402.org/facilitator";
const facilitatorApiKey = process.env.X402_FACILITATOR_API_KEY ?? loadSecrets().X402_FACILITATOR_API_KEY;
const payTo = process.env.X402_PAY_TO ?? requireKey(loadSecrets(), "X402_PAYEE_ADDRESS");
const evidenceDir = process.env.X402_EVIDENCE_DIR ?? "evidence";

const log = recorder(join(root, evidenceDir, "server.jsonl"));

const createAuthHeaders = facilitatorApiKey
  ? async () => {
      const headers = { Authorization: `Bearer ${facilitatorApiKey}` };
      return { verify: headers, settle: headers, supported: headers };
    }
  : undefined;

const http = new HTTPFacilitatorClient({ url: facilitatorUrl, createAuthHeaders });

// Thin wrapper so every facilitator call lands in the evidence file.
const facilitator = {
  async verify(paymentPayload, paymentRequirements) {
    const result = await http.verify(paymentPayload, paymentRequirements);
    log({
      side: "server",
      call: "facilitator.verify",
      isValid: result.isValid,
      invalidReason: result.invalidReason,
      invalidMessage: result.invalidMessage,
      payer: result.payer,
      requirements: paymentRequirements,
      payment: describePayment(paymentPayload),
    });
    return result;
  },
  async settle(paymentPayload, paymentRequirements) {
    const result = await http.settle(paymentPayload, paymentRequirements);
    log({ side: "server", call: "facilitator.settle", result });
    return result;
  },
  async getSupported() {
    const result = await http.getSupported();
    log({ side: "server", call: "facilitator.supported", kinds: result.kinds, signers: result.signers });
    return result;
  },
};

const x402Server = new x402ResourceServer(facilitator).register(network, new ExactStellarScheme());

const app = express();

app.use((req, res, next) => {
  const signature = req.headers["payment-signature"];
  const request = {
    method: req.method,
    url: req.originalUrl,
    accept: req.headers.accept,
    userAgent: req.headers["user-agent"],
    paymentSignature: signature ? decodePaymentSignatureHeader(signature) : undefined,
  };
  res.on("finish", () => {
    const required = res.getHeader("payment-required");
    const response = res.getHeader("payment-response");
    log({
      side: "server",
      http: "exchange",
      status: res.statusCode,
      request: signature
        ? { ...request, paymentSignature: describePayment(request.paymentSignature) }
        : request,
      paymentRequired: required ? decodePaymentRequiredHeader(required) : undefined,
      paymentResponse: response ? decodePaymentResponseHeader(response) : undefined,
    });
  });
  next();
});

app.use(
  paymentMiddleware(
    {
      "GET /protected": {
        accepts: [{ scheme: "exact", price, network, payTo }],
        description: "OrbitGuard spike: one paid request",
      },
    },
    x402Server,
    undefined,
    undefined,
    true,
  ),
);

app.get("/protected", (_req, res) => {
  res.json({ message: "paid content", network, price });
});
app.get("/health", (_req, res) => {
  res.json({ status: "ok", network, facilitatorUrl });
});

app.listen(port, () => {
  console.log(`resource server listening on http://localhost:${port} (facilitator ${facilitatorUrl})`);
});
