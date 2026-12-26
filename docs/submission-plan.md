# Submission plan and readiness

Updated 2026-12-27. Stellar Hacks: Full Orbit (DoraHacks) is scored out of 100 on Working product
30, Innovation 25, Market fit 25 and Code quality 20. Only work done during the submission period
(2026-12-14 to 2026-12-29 20:00 UTC) is scored, and ties go to the higher Working product score.
This page is the short readiness summary; the claim-by-claim evidence map is
[docs/judge-pack/judging-notes.md](judge-pack/judging-notes.md).

## Status at a glance

- **Public repository:** https://github.com/calpa/orbit (MIT). **Evidence site:** https://orbit.calpa.me.
  **Build log:** [docs/progress.md](progress.md).
- **On-chain evidence:** escrow contract `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`
  and the seven-transaction guided run of 2026-12-23 (269,501 stroops; recording committed). The
  2026-12-27 enterprise upgrade adds 27 Testnet transactions: USDC path payment, on-chain SpendPolicy
  (`CAVRDZJT…KB7`), OpenZeppelin PolicyVault (`CDBKZJFT…XICV`), a 28-entry anchored audit export and a
  Noir UltraHonk verifier (`CDR6N6E5…HCHHIC`) proof.
- **Verifier:** `pnpm verify` on 2026-12-27 passed TypeScript, Biome (73 files), 210 Vitest tests in
  21 files and 13 Rust tests, then verified 59 recorded transactions inside the public Soroban RPC
  retention window (43 of 43 in-window transfers), matched 13 outside plain transfers on Horizon,
  tied 40 outside transactions to Orbit by envelope, reported 2 outside unmatched, and confirmed the
  expected failure failed on Horizon (exit 0).
- **CI:** Luxor CI and GitGuardian passed on PR #1 head `4a23767` and on `main`.

## Working product — 30 points

**Does it build, run and do what the README says?**

- **Claim.** A clean clone installs with `pnpm install --frozen-lockfile`; `pnpm demo` runs the
  keyless simulated path; `pnpm verify` runs all gates; the guided path (`pnpm setup:testnet` +
  `pnpm demo:testnet`) completed end to end from a clean checkout of main `09c551a78c80` on
  2026-12-23 (setup 20.97 s, demo 52.79 s) and was run again on 2026-12-26 (exit 0). Recipient
  channel monitoring, buyer `close-start` / `reclaim` and standalone `orbit watch` are implemented
  and tested. The enterprise upgrade adds `setup:testnet --asset usdc`, on-chain SpendPolicy
  authorization before every payment, PolicyVault custody, MCP tools, hash-chained audit export,
  anchored Testnet evidence and a Noir UltraHonk verifier.
- **Limits.** Guided service output is scripted; `pnpm demo` is fully simulated; Orbit contracts are
  not independently audited; the ZK sample proves synthetic receipts only; no SEP-58/Soroban Verifier
  record or Scout static-analysis result is published; historical evidence is subject to Testnet RPC
  retention.

## Innovation — 25 points

**Is this new for Stellar, or a real twist on a known idea?**

- **Claim.** One budgeted procurement loop composes x402 v2 exact payments (sponsored fee, one
  buyer-paid retry from the same signature), MPP cumulative per-stream vouchers with one aggregate
  close and dispute monitoring, and Soroban escrow, under shared task-level cost attribution and an
  independent read-only verifier. The enterprise upgrade adds on-chain SpendPolicy authorization,
  OpenZeppelin-based PolicyVault custody, a USDC guided path, a typed MCP server, tamper-evident
  anchored audit exports and a Noir UltraHonk ZK verifier.
- **Limits.** No specialist marketplace or registry, hosted watcher, distributed identity
  separation, encrypted prompts, service-quality proof or Mainnet deployment. The upstream one-way
  channel contract is unaudited; Orbit contracts are not independently audited, MCP paid calls were
  tested with mocks, and no source-verification record or Scout result is published.

## Market fit — 25 points

**Who is it for, and would they actually use it?**

- **Claim.** For TypeScript agent developers and operators who need hard local and on-chain
  principal caps, a provider allowlist, custody separated from the agent hot key, per-task cost
  attribution across model tokens / paid APIs / specialist work, and receipts a third party can
  reconcile against chain evidence (including tamper-evident anchored exports and a Noir ZK
  attestation).
- **Limits.** No hosted control plane, public registry, production operator deployment, Mainnet
  support or third-party specialist supply. The MCP paid tools were tested with mocks; no paid
  product traction, independent audit or source-verification record is claimed.

## Code quality — 20 points

**Would another developer trust it and build on it?**

- **Claim.** Strict TypeScript, Biome, 210 Vitest tests in 21 files, 13 locked Rust tests, local
  secret audit, zod schemas, transactional SQLite ledger with migrations and idempotent replay, 14
  ADRs, a read-only independent verifier, MCP server, hash-chained audit export, Noir circuit and a
  frozen pnpm lockfile. Hosted Luxor CI and GitGuardian passed on PR #1 and the `main` check runs
  succeeded.
- **Limits.** No third-party security audit; the upstream one-way channel is unaudited; the
  OpenZeppelin compatibility build, vendored crates and ZK circuit are not independently audited;
  some operations are manual; RPC retention limits old evidence; later docs and site commits rely on
  local checks until Luxor CI runs on them.

## Owner actions remaining

- Submit the DoraHacks BUIDL with the repository link https://github.com/calpa/orbit. A demo video
  is optional and not published; the repository ships a terminal recording.
- Decide whether any Mainnet, paid model, hosted service or production deployment is appropriate.
  This submission remains Testnet-only and uses no paid services.
- DoraHacks eligibility and prize-payment verification (age 18+, non-sanctioned jurisdiction,
  Didit identity check, W-8BEN where applicable, Stellar payout address) are owner actions under
  the Official Rules.
