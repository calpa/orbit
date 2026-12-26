# Submission plan and readiness

Updated 2026-12-26. Stellar Hacks: Full Orbit (DoraHacks) is scored out of 100 on Working product
30, Innovation 25, Market fit 25 and Code quality 20. Only work done during the submission period
(2026-12-14 to 2026-12-29 20:00 UTC) is scored, and ties go to the higher Working product score.
This page is the short readiness summary; the claim-by-claim evidence map is
[docs/judge-pack/judging-notes.md](judge-pack/judging-notes.md).

## Status at a glance

- **Public repository:** https://github.com/calpa/orbit (MIT). **Evidence site:** https://orbit.calpa.me.
  **Build log:** [docs/progress.md](progress.md).
- **On-chain evidence:** escrow contract `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`
  and the seven-transaction guided run of 2026-12-23 (269,501 stroops; recording committed).
- **Verifier:** `pnpm verify` on 2026-12-26 passed TypeScript, Biome, 145 Vitest tests in 13 files
  and the Rust contract tests, then verified 32 of the 87 recorded transactions still inside the
  public Soroban RPC retention window (30 of 30 in-window transfers) and reported 55 as outside
  retention. On 2026-12-24 all 87 and 79 of 79 transfers were inside the window.
- **CI:** Luxor CI and GitGuardian passed on PR #1 head `4a23767` and on `main`.

## Working product — 30 points

**Does it build, run and do what the README says?**

- **Claim.** A clean clone installs with `pnpm install --frozen-lockfile`; `pnpm demo` runs the
  keyless simulated path; `pnpm verify` runs all gates; the guided path (`pnpm setup:testnet` +
  `pnpm demo:testnet`) completed end to end from a clean checkout of main `09c551a78c80` on
  2026-12-23 (setup 20.97 s, demo 52.79 s) and was run again on 2026-12-26 (exit 0). Recipient
  channel monitoring, buyer `close-start` / `reclaim` and standalone `orbit watch` are implemented
  and tested.
- **Limits.** Guided service output is scripted; `pnpm demo` is fully simulated; `spend-policy` is
  a local contract only; historical evidence is subject to Testnet RPC retention.

## Innovation — 25 points

**Is this new for Stellar, or a real twist on a known idea?**

- **Claim.** One budgeted procurement loop composes x402 v2 exact payments (sponsored fee, one
  buyer-paid retry from the same signature), MPP cumulative per-stream vouchers with one aggregate
  close and dispute monitoring, and Soroban escrow, under shared task-level cost attribution and an
  independent read-only verifier.
- **Limits.** No specialist marketplace or registry, hosted watcher, distributed identity
  separation, encrypted prompts, service-quality proof or Mainnet deployment. The upstream one-way
  channel contract is unaudited.

## Market fit — 25 points

**Who is it for, and would they actually use it?**

- **Claim.** For TypeScript agent developers and operators who need hard local principal caps, a
  provider allowlist, per-task cost attribution across model tokens / paid APIs / specialist work,
  and receipts a third party can reconcile against chain evidence.
- **Limits.** No hosted control plane, public registry, production operator deployment, Mainnet
  support or third-party specialist supply. No paid-product traction or user numbers are claimed.

## Code quality — 20 points

**Would another developer trust it and build on it?**

- **Claim.** Strict TypeScript, Biome, 145 Vitest tests in 13 files, locked Rust contract tests,
  local secret audit, zod schemas, transactional SQLite ledger with migrations and idempotent
  replay, 10 ADRs, a read-only independent verifier and a frozen pnpm lockfile. Hosted Luxor CI
  and GitGuardian passed on PR #1 and the `main` check runs succeeded.
- **Limits.** No third-party security audit; the upstream one-way channel is unaudited; some
  operations are manual; RPC retention limits old evidence; later docs and site commits rely on
  local checks until Luxor CI runs on them.

## Owner actions remaining

- Submit the DoraHacks BUIDL with the repository link https://github.com/calpa/orbit. A demo video
  is optional and not published; the repository ships a terminal recording.
- Decide whether any Mainnet, paid model, hosted service or production deployment is appropriate.
  This submission remains Testnet-only and uses no paid services.
- DoraHacks eligibility and prize-payment verification (age 18+, non-sanctioned jurisdiction,
  Didit identity check, W-8BEN where applicable, Stellar payout address) are owner actions under
  the Official Rules.
