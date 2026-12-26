# Security, trust model and independent verification

Orbit is Testnet-only infrastructure for budgeted agent payments. This document states what Orbit
enforces itself, what is verified by independent parties or reproducible from the repository, and what
is explicitly out of scope. Every identifier and command here can be checked against the code and the
public Testnet.

## Assets and token standard: SEP-41, not ERC-20

Stellar does not use ERC-20. Soroban token contracts implement the **SEP-41** token interface
(`transfer`, `balance`, `allowance`, ...). Classic Stellar assets (native XLM and issued assets such as
USDC) are exposed to Soroban through a protocol-provided **Stellar Asset Contract (SAC)**, which
implements SEP-41. Orbit contracts take the token contract as an `asset: Address`; nothing in the
contracts is hard-coded to one issuer or one asset.

| Asset | Testnet contract | Role in Orbit | Why it makes sense |
|---|---|---|---|
| XLM | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` (native SAC) | Network fees (always XLM, stroops), guided default, voucher channel | Native asset: no issuer or trustline; Friendbot funds Testnet accounts; smallest unit makes per-token pricing cheap |
| USDC | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` (issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`) | Enterprise settlement asset; `setup:testnet --asset usdc` guided path | Default asset of x402 on Stellar; unit of account an enterprise operator already reports in; the Mainnet USDC SAC (`CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75`, issuer `GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`) exposes the same SEP-41 interface, so the contract code is unchanged if the project ever moves to Mainnet |

- **Fees are separate from principal.** Every transaction is paid in XLM stroops; the client records
  the fee payer and stroops on the line and reports them in `orbit stats`. Caps cover principal only.
- **Atomic units.** All contract amounts are `i128` atomic units and the SQLite ledger stores integer
  atomic units; decimal parsing happens once at the boundary (`packages/schemas` `units.parse`, 7
  decimals for both assets).
- **x402 on Stellar's `exact` scheme supports SEP-41 tokens only** — classic assets are not accepted
  directly by the scheme. USDC is the scheme's default asset. Orbit passes the contract address of the
  token as the asset in `paymentRequirements`.
- **USDC acquisition on Testnet.** Setup adds a USDC trustline (`changeTrust`) for both throwaway
  accounts and funds the buyer with a small USDC amount through a classic DEX path payment strict
  receive (selling XLM). This avoids the Circle web faucet, which has a CAPTCHA and no public API.

## Smart contracts

| Contract | Status | Controls | Limitations |
|---|---|---|---|
| `contracts/task-escrow` | Deployed: `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF` (deploy tx `9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777`) | Buyer and provider must differ; positive amount; `due < review`; single-use task id; buyer auth on fund/accept/refund; provider auth on deliver; state machine `Funded -> Delivered -> Released / Refunded`; SEP-41 transfers into and out of the contract; a failed token transfer rolls back state and event; `Transition` event on every state change | Payment requires buyer `accept`; after delivery, if the buyer never accepts, only the buyer can `refund` after the review window — a provider has no unilateral claim (use `policy-vault` pull payments or off-chain terms for that case). No storage-TTL extension: a task untouched past the entry TTL must be restored before reading. Orbit's own contracts have not been independently audited. |
| `contracts/spend-policy` | Deployed by `setup:testnet` (contract id recorded in the generated env as `ORBIT_SPEND_POLICY`); [evidence link in progress.md] | Owner-auth policy changes; per-transaction cap; UTC-day cap with rollover; provider allowlist; emergency stop; `authorize(owner, provider, amount, day)` checks every rule, updates the daily bucket and emits `SpendAuthorized`; `policy()` / `daily()` views | Holds no funds: it is a guard record and pre-authorization, not custody. The owner key signs each `authorize`; an agent that holds the owner key can still bypass the guard. Use `policy-vault` when the budget must be enforced against a compromised agent key. Orbit's own contracts have not been independently audited. |
| `contracts/policy-vault` | New in the enterprise upgrade; deployed on Testnet [contract id in progress.md] | Holds SEP-41 funds (XLM or USDC). Built on **OpenZeppelin Stellar Contracts v0.8.0** (`stellar-access` `Ownable`, `stellar-contract-utils` `Pausable`, pinned `=0.8.0`): `owner()` / `transfer_ownership()` / `pause()` / `unpause()` follow the audited library. The **owner** controls policy, operator rotation, pause and `withdraw`; the **operator** (agent hot key) can only call `pay(provider, amount, day)`, which enforces paused state, positive amount, per-transaction cap, provider allowlist, UTC-day cap with rollover and SEP-41 transfer from the vault. `withdraw` works while paused (emergency escape); `deposit` is always allowed. Events: `Deposit`, `Paid`, `Withdrawn`, `PolicyChanged`, `OperatorChanged` | Not upgradeable. Not independently audited as an application (its OpenZeppelin building blocks are). A token with transfer fees or rebasing semantics is not supported; the SEP-41 asset must transfer the exact amount. |
| One-way MPP channel (upstream `stellar-experimental/one-way-channel`) | Deployed by `setup:testnet` from pinned commit `25dea1b303495a7a4184af7605bbb7671ff08da6` | Cumulative vouchers; close and refund windows; buyer reclaim after deadline; provider close-start | **Unaudited upstream code.** Orbit does not modify it. |

OpenZeppelin Stellar Contracts v0.8.0 is published as separate crates (`stellar-access`,
`stellar-contract-utils`, `stellar-tokens`, `stellar-macros`, ...). Audit history in the library's
[`audits/`](https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits) directory:
`Pausable` and `stellar-macros` were covered by the v0.7.0 release audit (April 2026), `Ownable` and
access control by the v0.6.0 audit (January 2026) plus a Certora formal-verification assessment of
`packages/access/src/ownable`, and the v0.8.0 release audit (October 20, 2026; Stellar Security Portal
report 90) covers the current release. Orbit pins the exact crate versions (`=0.8.0`) in `Cargo.toml`.

## Independent authorities and ecosystem tooling

- **OpenZeppelin Stellar Contracts v0.8.0** — audited Soroban building blocks (v0.8.0 release audit
  2026-10-20, Stellar Security Portal report 90). Orbit uses `Ownable` and `Pausable` directly in
  `policy-vault` instead of re-implementing access control and emergency stop. The OpenZeppelin audit
  covers the library, not Orbit's application code.
- **stellar.expert Explorer API** — independent index of the same chain, public for Testnet and free
  without an API key (verified 2026-12-26: contract and transaction endpoints answer HTTP 200 without
  a key). `pnpm witness` reads `https://api.stellar.expert/explorer/testnet/contract/<id>` for each
  configured contract and reports creator, wasm hash, invocation count, events and errors alongside
  the explorer URL. This is a second witness, not the authoritative verifier.
- **SEP-58 reproducible builds and Soroban Verifier** — 57Blocks' Soroban Verify (SCVS) at
  `https://sv.blocksmith.co` (staging at `https://staging.sv.blocksmith.co`, separate verifiers) takes
  a public source archive pinned by SHA-256 plus build arguments, rebuilds the contract in an isolated
  sandbox using a build environment derived from the deployed Wasm metadata, and publishes a
  byte-for-byte comparison attributed to that verifier. No account or API key is needed. Reports are
  written to Arweave/Irys and cannot be withdrawn. [fill after submission: archive URL, sha256,
  verification record id, recipe source and image trust level, result].
- **SEP-55 artifact attestation (GitHub)** — not claimed: there is no GitHub Actions release workflow
  in this repository (CI runs on Luxor), so no `actions/attest-build-provenance` attestation exists.
- **CoinFabrik Scout static analysis** — not run: both `cargo-scout-audit` 0.3.19 and 0.3.17 failed to
  install locally because their `dylint-link` build pins rustc 1.92.0-nightly while
  `cargo-platform 0.3.5` requires Rust 1.97. This is recorded as not run, not as a clean result.
- **Stellar Security Portal** — public index of Soroban audit reports (used to look up OpenZeppelin's
  audit); Orbit itself has no audit listed.
- **NethermindEth/rs-soroban-ultrahonk (Noir UltraHonk on Soroban)** — [fill: verifier contract id,
  proof tx, flavour, privacy caveat].
- **Horizon and the Soroban RPC** — the public Soroban RPC keeps a rolling retention window
  (about seven days in December 2026). `scripts/verify.ts` treats `NOT_FOUND` as
  `OUTSIDE_RETENTION` instead of failing and still asserts every transfer for transactions inside the
  window. Horizon and stellar.expert keep full history.

## Client and ledger controls

- **Reserve before signing.** The SQLite ledger (`packages/core`, schema v5) reserves principal and
  checks the local policy (transaction cap, UTC-day cap, provider allowlist, emergency stop, per-job
  budget) in one `BEGIN IMMEDIATE` transaction before any payment signature is created. Pending lines
  count against the caps until settled or released.
- **On-chain policy checks (new).** When `ORBIT_SPEND_POLICY` is set, each x402 payment, voucher and
  escrow hire calls `SpendPolicy.authorize` on chain before the payment authorization leaves the
  process, waits for `SUCCESS`, and records the policy transaction hash in the `policy_checks` table
  keyed by line id. Policy refs are kept out of the `events` proof table so reconciliation stays
  exact. Simulated mode (`ORBIT_SIMULATE=1`) skips the on-chain call; local caps still apply.
- **Idempotent, transactional ledger.** Unique proof refs (`events(ref PRIMARY KEY, line)`); replaying
  the same settlement is either identical (no-op) or rejected with `Conflicting replay`; abandon and
  stage transitions are atomic; SQLite triggers/migrations update older ledgers (v4 -> v5 adds
  `policy_checks`).
- **Recovery and fee safety.** Transaction hashes are recorded before broadcast; x402 buyer-paid fee
  retry reuses one authorization (`swapDraft` asserts a single proof); sponsored fee above the
  facilitator ceiling is simulated and refused before it leaves the process; channel close and reclaim
  have bounded windows; every outbound request carries a timeout.
- **Secrets.** Keys live in environment variables or a mode-0600 file outside the repository
  (`~/.config/orbit/testnet.env`). `pnpm audit:local` scans the repository for secret-shaped values.
- **Tamper-evident audit export.** `packages/sdk/audit-export.ts` emits canonical JSON entries (jobs,
  lines, proof events, income, policy checks) with a SHA-256 hash chain and a `head`; `verifyAudit`
  recomputes the chain and rejects edits, deletions, reordering, and head changes. Bearer authorization
  drafts (`submissions`) are deliberately excluded. `anchorAudit` records the head prefix in a Stellar
  transaction memo so the chain can be anchored independently.
- **MCP server.** `packages/mcp` exposes typed tools over stdio (stats, policy, pay, infer, run,
  receipt, audit export/verify). Tools go through the same SDK and ledger policy enforcement, return
  JSON text content, catch errors, never print environment secrets, and expose no arbitrary shell.

## Threat model

| Threat | Primary control | Residual risk |
|---|---|---|
| Agent ignores its budget | Local ledger caps + on-chain `SpendPolicy.authorize` + `PolicyVault` caps/allowlist/stop | An attacker with code execution in the agent process controls the local ledger and a `SpendPolicy` owner key if held there; `PolicyVault` keeps the owner key out of the agent so the on-chain policy holds |
| Stolen agent hot key | `PolicyVault` operator permissions stop at allowlisted providers, per-transaction and daily caps; owner can pause and rotate | Loss is bounded to the remaining allowed daily amount until the owner pauses; Testnet keys only |
| Stolen buyer key | Testnet-only throwaway keys; buyer key signs x402/escrow directly | Full control of the buyer's Testnet account; no Mainnet deployment exists |
| Provider delivers, buyer refuses | Escrow `accept` releases payment | Provider has no unilateral claim after delivery (documented limitation); pull payments via `PolicyVault` or off-chain terms cover this |
| Double count / replay | Unique proof refs, `Conflicting replay` guard, reconcile against chain events | RPC retention or outage limits online verification; Horizon/stellar.expert provide history |
| Leaked secrets in repo or exports | `pnpm audit:local`, keys outside checkout (0600), audit export excludes submission drafts, MCP never prints env secrets | Operator error outside the repository is not detectable |
| Malicious token asset | Token contract is pinned by address from configuration | A fee-on-transfer or rebasing token is unsupported by `PolicyVault`/escrow invariants; verify exact transfer amounts with `checkTransfer` |

## Out of scope and non-claims

- **Testnet only.** No Mainnet keys, deployment, or production custody model. Guided accounts are
  throwaway Testnet keys.
- **No third-party security audit of Orbit's own code.** OpenZeppelin's audit covers its library, not
  Orbit; the upstream one-way channel is unaudited.
- **Guided demo outputs are scripted** (inference text, word-count API response, specialist review);
  keys, x402 settlement, Soroban calls, MPP vouchers and channel close are real Testnet actions.
  `pnpm demo` is fully simulated.
- **Only historical real-model run**: local MLX `Qwen/Qwen3-0.6B` on one earlier date; no model quality
  claim.
- **No zero-knowledge privacy claim unless explicitly marked.** The default UltraHonk flavour
  (`UltraKeccakFlavor`) certifies a public statement and does **not** hide the witness.
- **Source verification limitations.** The original `task-escrow` deployment predates SEP-58 metadata
  (`cli-legacy`); a staging rebuild produced a different byte count, so no source-verification record
  exists for that Wasm. A `verified` result would mean "this source, built this way, yields these
  bytes", not a security audit or endorsement.
- **Scout static analysis** was attempted and could not be installed on this machine (upstream
  rustc pin mismatch); no clean static-analysis result is claimed.
- **Storage-TTL caveat.** Neither `task-escrow` nor `spend-policy` extends entry TTL; untouched entries
  can require restoration after the Testnet TTL window. `policy-vault` [fill: TTL handling decision].
- **No legal/compliance opinion**, no issuer relationship with Circle, and no production SLOs.
