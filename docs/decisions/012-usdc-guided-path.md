# 012 — USDC guided path and token standards

## Context

Stellar does not use ERC-20. Soroban tokens implement SEP-41, and classic Stellar assets (native XLM,
issued USDC) reach Soroban through a Stellar Asset Contract (SAC) that implements SEP-41. The client
already accepted both the Testnet XLM SAC (`CDLZFC3S...GCYSC`) and the Testnet USDC SAC
(`CBIELTK6...DAMA`), and the old evidence includes USDC x402 and escrow transactions, but the guided
setup only wrote XLM and the guided demo refused any non-XLM asset.

## Decision

- Add `--asset xlm|usdc` to `setup:testnet` (default `xlm`). For `usdc`, setup:
  1. funds both throwaway accounts with Friendbot (XLM for fees),
  2. adds a classic `USDC:<issuer>` trustline to the buyer and the provider
     (`GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`),
  3. buys a small USDC amount for the buyer with a DEX path payment strict receive (sell native XLM,
     buy USDC from the issuer; for example 0.001 USDC with a maximum of 0.01 XLM),
  4. writes `ORBIT_ASSET=CBIELTK6...DAMA`.
- The guided demo and `Orbit.infer` accept either asset; the MPP channel contract is token-agnostic
  (the token is a deploy argument), and escrow holds whatever SEP-41 asset is configured.
- Fees are always XLM stroops, recorded separately from principal caps.
- Asset amounts stay integer atomic units (7 decimals for both XLM and USDC) at the contract and
  ledger boundary; decimal parsing stays in `units.parse`.
- The Circle testnet faucet is web-only and has a CAPTCHA, so the script uses a DEX path payment
  instead. The faucet remains a manual option for larger amounts.

## Consequences

- USDC guided runs need DEX liquidity on Testnet for the USDC issuer; the path payment aborts setup
  with a clear error if no path is available.
- Accounts must keep USDC trustlines; the provider receives USDC when payments land and needs no
  separate funding.
- Mainnet USDC has the same SEP-41 interface (`CCW67TSZ...MI75`, issuer `GA5ZSEJY...KZVN`), but Orbit
  makes no Mainnet deployment.
- x402 on Stellar's `exact` scheme supports SEP-41 tokens only; classic assets are not accepted
  directly.
