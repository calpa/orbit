# 011 — On-chain spend policy and policy vault

## Context

The local SQLite ledger enforced transaction and daily caps, the provider allowlist and the
emergency stop before any signature left the process. `contracts/spend-policy` existed with tests
but was not deployed and not called by the client, and the agent process held the buyer key, so a
local-only policy could be bypassed by code running in the agent process.

## Decision

1. **Wire `spend-policy` into every rail.** When `ORBIT_SPEND_POLICY` is set, `Orbit.pay` (x402),
   the voucher `buy()` step (MPP) and the escrow hire line in `Orbit.run` call
   `SpendPolicy.authorize(owner, provider, amount, day)` on chain after reserving in the ledger and
   **before** signing the payment authorization. The client waits for `SUCCESS` and records the
   policy transaction hash in the `policy_checks` table keyed by line id (schema v5). Policy refs
   are deliberately kept out of the `events` proof table so reconcile and the exact transfer checks
   stay unchanged. Simulated mode skips the on-chain call; local caps still apply.
2. **Guided setup deploys the policy.** `setup:testnet` builds and deploys `spend-policy`, calls
   `initialize` with the buyer as owner, the generated caps (atomic units) and the provider and
   channel addresses as the allowlist, and writes `ORBIT_SPEND_POLICY` into the mode-0600 env file.
   `--no-policy` skips the deployment for a minimal setup.
3. **Add `contracts/policy-vault` for custody.** A non-upgradeable SEP-41 vault built on
   OpenZeppelin Stellar Contracts v0.8.0 (`Ownable`, `Pausable`): the **owner** controls policy,
   operator rotation, pause and `withdraw`; the **operator** key can only call `pay(provider, amount,
   day)`, which enforces paused state, positive amount, per-transaction cap, allowlist, UTC-day cap
   with rollover and a SEP-41 transfer from the vault. `withdraw` works while paused as the
   emergency escape hatch; deposits are allowed at any time.

## Consequences

- Each live x402 payment, voucher and escrow hire costs one extra confirmed transaction when
  `ORBIT_SPEND_POLICY` is set. This is slower and costs Testnet XLM fees, in exchange for an
  on-chain, independently visible authorization next to the payment.
- `spend-policy` holds no funds; its owner key still signs each `authorize`. The vault is the
  stronger custody control because the agent's operator key never holds the owner key and cannot
  change policy or withdraw.
- Neither Orbit contract is independently audited. Storage TTL is not extended in `task-escrow` or
  `spend-policy`; untouched entries may need restoration after the Testnet TTL window.
- The `spend-policy` ABI stays compatible with the original local contract (`initialize`,
  `policy`, `set_policy`, `set_stopped`, `authorize`, `daily`).
