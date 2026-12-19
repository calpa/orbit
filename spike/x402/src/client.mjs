/**
 * Client: pays for one request with the official x402 fetch wrapper.
 *
 *   npm run client            # pay, then replay the same payment header (must be rejected)
 *   X402_REPLAY=0 npm run client
 *
 * Wire-level exchanges are recorded to evidence/client.jsonl: the 402, the
 * PAYMENT-SIGNATURE the client built, the 200 with its PAYMENT-RESPONSE header,
 * and the on-chain status of the settlement transaction.
 */
import { rpc } from "@stellar/stellar-sdk";
import { decodePaymentRequiredHeader, decodePaymentResponseHeader, decodePaymentSignatureHeader } from "@x402/core/http";
import { x402Client } from "@x402/core/client";
import { wrapFetchWithPayment } from "@x402/fetch";
import { createEd25519Signer } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describePayment, recorder } from "./evidence.mjs";
import { NETWORK, RPC_URL } from "./network.mjs";
import { loadSecrets, requireKey } from "./secrets.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const network = process.env.X402_NETWORK ?? NETWORK;
const url = process.env.X402_URL ?? "http://localhost:3000/protected";
const rpcUrl = process.env.X402_RPC_URL ?? RPC_URL;
const doReplay = process.env.X402_REPLAY !== "0";

const secrets = loadSecrets();
const signer = createEd25519Signer(requireKey(secrets, "X402_PAYER_SECRET"), network);
const evidenceDir = process.env.X402_EVIDENCE_DIR ?? "evidence";
const log = recorder(join(root, evidenceDir, "client.jsonl"));

let lastSignatureHeader;
let settleResponse;

// The fetch implementation the x402 wrapper drives. Records every exchange.
const recordingFetch = async (input, init) => {
  const request = input instanceof Request ? input : null;
  const headers = new Headers(init?.headers ?? request?.headers);
  const signature = headers.get("payment-signature");
  if (signature) lastSignatureHeader = signature;
  const record = {
    side: "client",
    method: init?.method ?? request?.method ?? "GET",
    url: typeof input === "string" || input instanceof URL ? String(input) : input.url,
    paymentSignature: signature ? describePayment(decodePaymentSignatureHeader(signature)) : undefined,
  };
  const response = await fetch(input, init);
  const required = response.headers.get("payment-required");
  const settled = response.headers.get("payment-response");
  if (settled) settleResponse = decodePaymentResponseHeader(settled);
  log({
    status: response.status,
    ...record,
    paymentRequired: required ? decodePaymentRequiredHeader(required) : undefined,
    paymentResponse: settled ? settleResponse : undefined,
  });
  return response;
};

const client = new x402Client().register(network, new ExactStellarScheme(signer, { url: rpcUrl }));
const paidFetch = wrapFetchWithPayment(recordingFetch, client);

const response = await paidFetch(url);
const body = await response.text();
log({ step: "paid request", status: response.status, body });

if (response.status !== 200 || !settleResponse?.success) {
  process.exit(1);
}

if (doReplay && lastSignatureHeader) {
  const replay = await fetch(url, { headers: { "PAYMENT-SIGNATURE": lastSignatureHeader } });
  const required = replay.headers.get("payment-required");
  const settled = replay.headers.get("payment-response");
  log({
    step: "replay of the same PAYMENT-SIGNATURE (expected to be rejected)",
    status: replay.status,
    body: await replay.text(),
    paymentRequired: required ? decodePaymentRequiredHeader(required) : undefined,
    paymentResponse: settled ? decodePaymentResponseHeader(settled) : undefined,
  });
}

// Confirm the settlement on chain.
const server = new rpc.Server(rpcUrl);
for (let attempt = 0; attempt < 30; attempt += 1) {
  const tx = await server.getTransaction(settleResponse.transaction);
  if (tx.status !== rpc.Api.GetTransactionStatus.NOT_FOUND) {
    log({
      step: "on-chain settlement",
      hash: settleResponse.transaction,
      status: tx.status,
      ledger: tx.ledger,
      createdAt: tx.createdAt,
      applicationOrder: tx.applicationOrder,
      feeCharged: tx.feeCharged,
      resultCode: tx.resultXdr ? "resultXdr present" : undefined,
    });
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
