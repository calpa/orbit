import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Address, Networks, scValToNative, TransactionBuilder } from "@stellar/stellar-sdk";
import { assertNoSecrets } from "./secrets.mjs";

/** `JSON.stringify` that turns the BigInts `scValToNative` produces for i128 into decimal strings and byte arrays into base64. */
export function toJson(value) {
  return JSON.stringify(value, (_key, v) => {
    if (typeof v === "bigint") return v.toString();
    if (v instanceof Uint8Array) return Buffer.from(v).toString("base64");
    return v?.type === "Buffer" ? Buffer.from(v.data).toString("base64") : v;
  });
}

/**
 * JSON-lines recorder. One file per side (client, server, facilitator) per run.
 * Every line is checked against the secrets file before it is written or printed.
 */
export function recorder(file) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, "");
  return (record) => {
    const line = assertNoSecrets(toJson({ at: new Date().toISOString(), ...record }));
    appendFileSync(file, `${line}\n`);
    console.log(line);
  };
}

/** A PaymentPayload with its Stellar transaction kept raw and decoded side by side. */
export function describePayment(paymentPayload) {
  const xdr = paymentPayload?.payload?.transaction;
  return {
    resource: paymentPayload.resource,
    accepted: paymentPayload.accepted,
    transactionXdr: xdr,
    transaction: typeof xdr === "string" ? describeTransaction(xdr, Networks.TESTNET) : undefined,
  };
}

// The SDK's XDR classes are plain objects with one property per variant.
const field = (object, name) => object?.[name];

/** `C…`/`G…` form of an XDR address (its own `toString()` is base64 XDR). */
const scAddressToString = (scAddress) => (scAddress ? Address.fromScAddress(scAddress).toString() : undefined);

function plainContractCall(call) {
  return {
    contract: scAddressToString(field(call, "contractAddress")),
    function: String(field(call, "functionName")),
    args: (field(call, "args") ?? []).map((a) => scValToNative(a)),
  };
}

function plainInvocation(invocation) {
  const fn = field(invocation, "function");
  const call = field(fn, "contractFn");
  if (!call) return { type: field(fn, "type") };
  return {
    ...plainContractCall(call),
    subInvocations: (field(invocation, "subInvocations") ?? []).map(plainInvocation),
  };
}

/** Human-readable view of the transaction inside a Stellar `exact` payment payload. */
export function describeTransaction(xdrBase64, networkPassphrase) {
  try {
    const tx = TransactionBuilder.fromXDR(xdrBase64, networkPassphrase);
    const operations = field(field(field(tx.toEnvelope(), "v1"), "tx"), "operations") ?? [];
    return {
      sourceAccount: tx.source,
      fee: tx.fee,
      signatures: tx.signatures.length,
      operations: operations.map((op) => {
        const body = field(op, "body");
        const invoke = field(body, "invokeHostFunctionOp");
        if (!invoke) return { type: field(body, "type") };
        const call = field(field(invoke, "hostFunction"), "invokeContract");
        return {
          type: field(body, "type"),
          ...plainContractCall(call),
          auth: (field(invoke, "auth") ?? []).map((entry) => {
            const credentials = field(entry, "credentials");
            // `addressV2` is the CAP-71 arm; `address` is the legacy arm.
            const address = field(credentials, "addressV2") ?? field(credentials, "address");
            return {
              credentials: field(credentials, "type"),
              address: scAddressToString(field(address, "address")),
              nonce: String(field(address, "nonce")),
              signatureExpirationLedger: field(address, "signatureExpirationLedger"),
              signature: scValToNative(field(address, "signature")),
              invocation: plainInvocation(field(entry, "rootInvocation")),
            };
          }),
        };
      }),
    };
  } catch (error) {
    return { error: `could not decode transaction: ${error.message}` };
  }
}
