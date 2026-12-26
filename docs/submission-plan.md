# Submission plan

The four judging questions are from the Stellar Hacks: Full Orbit outline read on 2026-12-20. Scores are out of 100. Only work done during the hackathon counts, and ties go to the higher working-product score.

## Working product — 30 points

**Question:** Does it build, run and do what the README says?

**Honest claim today.** A clean `git archive` export of `main` passed the README path on Node 24: Corepack setup, frozen installation, the keyless simulated demo, the four documented demo subcommands, typechecking, lint, 145 Vitest tests in 13 files, the Rust contract tests and independent Testnet verification. Recipient channel monitoring and buyer `close-start`/`reclaim` are implemented and Testnet-verified. Current verification passes typechecking, lint, 145 Vitest tests in 13 files, the Rust contract tests and the local secret audit, then re-checks every recorded transaction still inside the Soroban RPC's roughly seven-day retention window (32 of 87 with 30 of 30 in-window transfers on 2026-12-26; all 87 and 79 of 79 on 2026-12-24); aged-out hashes are reported as outside retention and remain checkable on Horizon and stellar.expert. Testnet evidence includes the escrow contract `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`, XLM and USDC x402 transfers, escrow fund/deliver/accept/refund transactions, payment-channel open/close transactions, buyer reclaim and automatic recipient close during a dispute in `docs/progress.md` and `scripts/transfers.ts`.

**Missing or limited.** The keyless demo is simulated. Specialist work is scripted by default; a reference paid `/specialist` provider route, a separate `pnpm specialist` process, and the optional `ORBIT_SPECIALIST_URL` buyer path exist, but output is still scripted and there is no independent model-backed specialist supply. `contracts/spend-policy` is a local tested policy contract only, not deployed or wired into payments; `pnpm run audit:local` and `pnpm audit` pass (transitive `axios` is overridden to `1.22.0`). Service discovery inspects a supplied URL and validates a local JSON registry (`pnpm orbit services PATH`); there is no hosted public registry. The recipient watcher runs inside `serve` and as a standalone multi-channel `pnpm orbit watch`, but there is no hosted or supervised watcher. `pnpm orbit doctor` and `pnpm orbit report` cover local diagnostics. CI is configured for Luxor at `.luxor/workflows/ci.yml` (GitHub Actions removed); hosted Luxor CI and GitGuardian passed on PR #1 head `d7e207f` on 2026-12-24. Historical Testnet evidence depends on RPC retention.

**Session work, in order.**

1. Done: add recipient-side channel monitoring with an idempotent close response and local tests.
2. Done: add buyer `close-start` and `reclaim` commands with local boundary tests, prove them on Testnet with throwaway funded channels and add the transactions to the evidence table.
3. Done: re-run the required checks and update the README, evidence table and build log only where the new claims have evidence.
4. Done: produce the submission text and a timed demo shot list.
5. Done: answer pull-request review items A-E with regression tests, fail-closed watcher startup, recovered close receipts, exact CLI mapping tests, hash-before-broadcast ordering and the reclaim boundary.

## Innovation — 25 points

**Question:** Is this new for Stellar, or a real twist on a known idea?

**Honest claim today.** Orbit combines x402 exact payments, Stellar MPP payment-channel vouchers and Soroban escrow behind one TypeScript CLI and SDK. It treats model tokens, paid API calls and specialist work as budgeted line items with local receipts and independently checkable settlement evidence. Live per-token streaming over a Stellar channel was demonstrated with four one-token chunks and one aggregate close.

**Missing or limited.** The specialist marketplace and registry do not exist. The specialist output remains scripted. The system is single-operator and does not provide distributed identity separation, a hosted dispute watcher, encrypted prompts or service-quality proof.

**Session work.** The channel monitor and reclaim path are implemented and Testnet-proven, making the payment-channel lifecycle executable rather than only documented. No broader innovation claim will be added without running evidence.

## Market fit — 25 points

**Question:** Who is it for, and would they actually use it?

**Honest claim today.** The user is a TypeScript agent developer who wants to give an agent a task and a hard spending limit while keeping every purchase auditable. The README states this audience and gives a keyless evaluation path plus explicit Testnet configuration. The local ledger is useful for task-level cost attribution and reconciliation.

**Missing or limited.** There is no hosted control plane, public registry, production-grade operator deployment, Mainnet support or real third-party specialist supply. The live setup is still expert-level: channel deployment, several keys and a local OpenAI-compatible model server are required.

**Session work.** Operator risk around channel closure is reduced and the documentation now distinguishes the live in-process watcher from a hosted watcher. Do not claim production readiness.

## Code quality — 20 points

**Question:** Would another developer trust it and build on it?

**Honest claim today.** The repository has TypeScript typechecking, Biome, 145 Vitest tests in 13 files, locked Rust contract tests (escrow and spend-policy), a local secret-hygiene audit, frozen workspace dependencies, schema validation, SQLite transactionality, idempotent ledger writes and an independent verifier that compares every documented hash with exact transfer events. The architecture and decisions are documented.

**Missing or limited.** CI is configured for Luxor at `.luxor/workflows/ci.yml`; GitHub Actions was removed. Hosted Luxor CI and GitGuardian passed on PR #1 head `d7e207f` on 2026-12-24, but PR #1 is still open. Some operational paths are still manual. RPC retention limits old evidence. There is no security audit, and the upstream one-way channel is explicitly unaudited.

**Session work.** Add tests before each new financial transition, keep commits small, run the required checks before pushing, and keep the evidence table synchronized with the build log.

## Owner decisions outside this session

- Repository is public at https://github.com/calpa/orbit (migrated from itsuki2049/orbitguard).
- CI is configured for Luxor at `.luxor/workflows/ci.yml`; GitHub Actions was removed. Hosted Luxor CI and GitGuardian passed on PR #1 head `4a23767` on 2026-12-24; PR #1 merged into `main` as `eb96d57` on 2026-12-24.
- Upload or publish the optional demo video.
- Create and submit the DoraHacks project entry.
- Decide whether any Mainnet, paid model, hosted service or production deployment is ever appropriate. This session remains Testnet-only and uses no paid services.
