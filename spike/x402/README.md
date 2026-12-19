# x402 on Stellar Testnet: one standard payment, end to end

Day-0 spike for OrbitGuard. It answers one question with recorded evidence: does a
standard x402 v2 payment on Stellar Testnet work from this machine, with the
official packages and a hosted facilitator, and again with a facilitator we run
ourselves?

Result on 2026-12-19: yes, both ways. Each run paid 0.01 USDC, and replaying the
same payment header afterwards was rejected.

| Run | Facilitator | Settlement transaction | Ledger | Fee paid by |
| --- | --- | --- | --- | --- |
| hosted | `https://www.x402.org/facilitator` (sponsored fees, no API key) | `f8b063f6bf0a8148282723ff7251da96d0390055366da1118e19c4bd38cbe801` | 6323332 | x402.org signer, 11821 stroops |
| self-hosted | `src/facilitator.mjs` on `localhost:4022` | `7314eaf8a2ca5ab3b7b793c0a9a8aa0d85f061a0302a79ce7a1b4d2a52c1d5b4` | 6323334 | our facilitator account, 11721 stroops |

Both transactions show one operation and the same two effects: payer debited
0.01 USDC, payee credited 0.01 USDC. The payer never paid a fee.

## Rerun

Requires Node 22.23.4 or newer.

```bash
cd spike/x402
npm install
npm run setup        # creates ~/.secrets/orbitguard.env (mode 600) with three testnet keys,
                     # funds them with Friendbot, adds a USDC trustline to payer and payee
npm run buy-usdc     # sells 60 XLM on the testnet order book; the payer needs USDC to pay
npm run spike -- hosted
npm run spike -- self-hosted
```

`npm run spike -- <mode>` starts what it needs, runs the client, and stops every
process. Evidence is overwritten in `evidence/<mode>-facilitator/`.

### Testnet USDC

Circle's faucet (https://faucet.circle.com, 20 USDC per address every 2 hours)
needs an interactive browser and a reCAPTCHA check, so the scripts do not use it.
`npm run buy-usdc` sells XLM for the real testnet USDC (`USDC:GBBD47IF…`, the asset
behind the SEP-41 contract `CBIELTK6YB…`) on the testnet order book instead. The
book is thin: on 2026-12-19 the visible USDC sellers asked roughly 9 to 11 XLM per
USDC in sizes of a few USDC, and 60 XLM bought 133 USDC. If a run fails with
`op_under_dest_min`, raise `X402_XLM_SPEND` or lower `X402_USDC_MIN`.

### Settings

| Variable | Default | Used by |
| --- | --- | --- |
| `X402_FACILITATOR_URL` | `https://www.x402.org/facilitator` | server |
| `X402_FACILITATOR_API_KEY` | none (also read from the secrets file as `X402_FACILITATOR_API_KEY`) | server |
| `X402_PRICE` | `0.01` (USDC) | server |
| `X402_URL` | `http://localhost:3000/protected` | client |
| `X402_RPC_URL` | `https://soroban-testnet.stellar.org` | client, facilitator |
| `X402_MAX_FEE_STROOPS` | `100000` | self-hosted facilitator (the library default of 50000 is often too low) |
| `X402_REPLAY` | `1`; `0` skips the replay step | client |
| `ORBITGUARD_SECRETS` | `~/.secrets/orbitguard.env` | all scripts |

No script takes a key as an argument. Every line that is logged or written is
checked against the secrets file first and dropped if it contains a key.

## Files

| Path | Role |
| --- | --- |
| `src/run.mjs` | one-shot runner: start, pay, stop |
| `src/server.mjs` | resource server: `paymentMiddleware` from `@x402/express` 2.34.0 with the Stellar `exact` server scheme; one paid route, `GET /protected` |
| `src/client.mjs` | payer: `wrapFetchWithPayment` from `@x402/fetch` with the Stellar `exact` client scheme; then replays the last `PAYMENT-SIGNATURE` header; then reads the settlement status from RPC |
| `src/facilitator.mjs` | self-hosted facilitator: `x402Facilitator` from `@x402/core` with the Stellar facilitator scheme; serves `/verify`, `/settle`, `/supported`, `/health` |
| `src/setup.mjs` | keys, Friendbot, trustlines |
| `src/buy-usdc.mjs` | XLM to USDC on the order book |
| `src/evidence.mjs` | JSON-lines recorder and decoder for the payment transaction |
| `evidence/hosted-facilitator/` | `client.jsonl`, `server.jsonl` from the hosted run |
| `evidence/self-hosted-facilitator/` | `client.jsonl`, `server.jsonl`, `facilitator.jsonl` from the self-hosted run |

## What a payment looks like on the wire (x402 v2)

Taken from `evidence/hosted-facilitator/client.jsonl` and `server.jsonl`.

1. **402.** `GET /protected` without a payment returns `402 Payment Required`.
   The `PAYMENT-REQUIRED` header is base64 JSON:

   ```json
   {
     "x402Version": 2,
     "error": "Payment required",
     "resource": { "url": "http://localhost:3000/protected", "description": "OrbitGuard spike: one paid request", "mimeType": "" },
     "accepts": [{
       "scheme": "exact",
       "network": "stellar:testnet",
       "amount": "100000",
       "asset": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
       "payTo": "GAIDQVJZGXURKBHHUT4PBVGYK36R56EBZOTBU5YCBHEMYW4RYLFDRKKD",
       "maxTimeoutSeconds": 300,
       "extra": { "areFeesSponsored": true }
     }]
   }
   ```

   `amount` is in token units: 100000 is 0.01 USDC at 7 decimals.

2. **Payment.** The client repeats the request with a `PAYMENT-SIGNATURE` header:
   base64 JSON with `resource`, `accepted` (the chosen requirement) and
   `payload.transaction`, a base64 XDR transaction of 1352 characters. Decoded:

   - the envelope is unsigned (0 signatures) and its source account is the
     placeholder `GAAAA…WHF`; the client's fee bid (16829 stroops) is discarded;
   - one `invokeHostFunction` operation calling `transfer` on the USDC contract
     with `[payer, payTo, "100000"]`;
   - one authorization entry with `sorobanCredentialsAddressV2` credentials for
     the payer: a 64-bit nonce, `signatureExpirationLedger` 6323390, and the
     payer's Ed25519 signature over the invocation.

   The client signs authorization entries, not the transaction.

3. **Verify.** The server posts payload and requirements to the facilitator:
   `{"isValid": true, "payer": "GAGA26A7…"}`.

4. **Settle.** The server posts the same pair to `/settle`:
   `{"success": true, "transaction": "f8b063f6…", "network": "stellar:testnet", "payer": "GAGA26A7…"}`.
   The facilitator has rebuilt the transaction with its own account as source,
   signed it and submitted it.

5. **200.** The response carries the paid body and a `PAYMENT-RESPONSE` header
   with the settle result. RPC `getTransaction` reports `SUCCESS` in ledger 6323332.

6. **Replay.** Sending the identical `PAYMENT-SIGNATURE` again returns 402. The
   facilitator's second verify answers
   `{"isValid": false, "invalidReason": "invalid_exact_stellar_payload_simulation_failed"}`.
   The reason is a generic simulation failure, not an explicit "nonce used".

## Notes

- The Stellar mainnet identifier in x402 is `stellar:pubnet`, not `stellar:mainnet`.
- The hosted x402.org facilitator answered `/verify` and `/settle` without an API
  key on the day of the run. That is an observation, not a contract. The hosted
  OpenZeppelin facilitator (`https://channels.openzeppelin.com/x402/testnet`)
  returned 401 to an anonymous `/supported` request.
- The self-hosted facilitator is 83 lines: `x402Facilitator` plus the Stellar
  scheme class. It is the seam a contract-backed payment method would use; see
  `docs/spike-architecture.md`.
