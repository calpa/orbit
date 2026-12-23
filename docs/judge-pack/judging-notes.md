# Judging notes

This file maps the four Stellar Hacks: Full Orbit questions to evidence that exists in the
repository (commit `09c551a` plus the drafts in this folder). Every hash, fee and timing below comes
from files in the checkout; nothing here is a new benchmark. The live source of truth for chain
evidence remains [docs/progress.md](../progress.md) and, for expected transfers,
[scripts/transfers.ts](../../scripts/transfers.ts).

## Ten-minute judge path

1. Read [README-draft.md](README-draft.md) (or the updated root README when this draft lands).
2. Run the existing tests and Testnet RPC check without keys:
   `export PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$PATH"` if Node is not already on PATH, then
   `pnpm install --frozen-lockfile && pnpm verify`.
   Expected locally on 2026-12-23: TypeScript, Biome, **134 Vitest tests in 10 files**, one Rust
   lifecycle test, then **80 successful transactions verified plus one expected failure, 72 of 72
   transfers matched**. No signing keys are needed. This depends on Testnet RPC retention.
3. Optionally run the guided Testnet path with throwaway keys:
   `pnpm setup:testnet` then `pnpm demo:testnet`. Setup creates and funds fresh Testnet accounts and
   a channel; the demo performs real x402 and escrow settlement, four scripted streaming deltas over
   MPP vouchers and one aggregate close. No secret is typed or printed. See
   [run-guide.md](run-guide.md).
4. Inspect [docs/progress.md](../progress.md) for the full build log, [docs/architecture.md](../architecture.md)
   and [docs/decisions/](../decisions/) for design choices, and [docs/index.html](../index.html) for
   the evidence page (terminal recording from 2026-12-21 plus the 2026-12-23 close).

## 1. Working product — 30 points

**Question: does it build, run and do what the README says?**

| Claim | Evidence in the repository | Status / limit |
|---|---|---|
| Workspace installs from a frozen lockfile on Node 24 / pnpm 12.29.0 | `package.json` (`engines.node: "24.x"`, `packageManager: "pnpm@12.29.0"`, `verify` script), `pnpm-lock.yaml`, `pnpm-workspace.yaml`; documented rehearsal in [docs/progress.md](../progress.md) and the 2026-12-23 run of this branch | Verified in this session with `pnpm install --frozen-lockfile` and `pnpm verify`; installation reused the local pnpm store, not a cold network measurement |
| Keyless simulated demo works without keys, model or network after install | `apps/cli/demo.ts`, `pnpm demo` script, tests in `tests/orbit.test.ts`; clean-archive timings in [docs/progress.md](../progress.md) (demo 2.266 s, verify 126.114 s) | Explicitly **simulated**; it is a product walkthrough, not chain evidence |
| Guided Testnet setup and demo run real settlement | `scripts/setup-testnet.ts`, `scripts/demo-testnet.ts`, `packages/setup/`, tests in `tests/setup*.test.ts`; 2026-12-23 05:43 HKT completed run in [docs/progress.md](../progress.md) (setup 17.6 s, demo 0 in 47 s) | Verified in the recorded run; this session did not re-run the guided demo (it spends Testnet funds). Service output is scripted |
| Real Testnet x402, escrow, MPP and close transactions exist and are publicly checkable | Latest guided run: channel deployment `5ce31c06d62fbb8954f1c94ee5a8545269019475165e2bd64c16505e9a0994a7`, x402 inference `4e063f9e40f872a04d1da835b62488b1111bed0b1e64da54f30fb45e27c5067d`, x402 API `805b9c17cd49941d302d93d44630fc29b0f34e08b40ddfa791c6eacb1f92159a`, escrow fund `98f417b3f426ee8ccccfa8a00e1450fd12aa464d9c8921514a4d697f636d8ebf`, deliver `be14d1eac745d450338b1c5f05c0586b6b7bc2bbe7fbc19ce081014ff93219dc`, accept `3266a6466fa92c189620527634e7c5eef7dd0517b14da93e99cdbf9faf46e352`, close `2dc390706dfde17db46b5a5f6d901b8a5571479f1f5fc7f9a07ecbbfa97d35ec`; [docs/progress.md](../progress.md); contract `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF` deployed in `9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777` | `pnpm verify` checked the 80 recorded transactions against RPC on 2026-12-23 and matched 72 of 72 transfers. RPC retention/Testnet resets can remove history |
| Other verified payment paths | Buyer-paid fee retry (`6d04e254d964102379f3fb805cecb7d2458a3f4132f79c566944ad0dbfe83386`, `d3f5747b46944ae0179f2b5a614de77e68bc22ef7ca940f55eece34ed8d09678`); XLM missed-delivery refund (`82ee254f...f8330`, `3cf62bce...b8d021`); USDC x402/escrow and review-timeout refund; real MLX four-token stream close `be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6`; automatic recipient close `789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541`; buyer reclaim `8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561` | All in [docs/progress.md](../progress.md) and `scripts/transfers.ts`; earlier deployments are historical evidence |
| Local quality gates pass | `pnpm check` (tsc), `pnpm lint` (Biome), `pnpm test` (Vitest 134 tests/10 files), `cargo test --locked -j1` (Rust lifecycle) | Locally verified in this session. Hosted CI workflow exists at `.github/workflows/ci.yml`, but hosted runs recorded in [docs/progress.md](../progress.md) were blocked by GitHub account billing/spending limits; hosted CI success is **not verified** |
| Recovery and reconciliation tools | `pnpm orbit settle/release`, `pnpm orbit reconcile`, `pnpm orbit channels`, `pnpm orbit stats`, `close-start`/`reclaim`; tests in `tests/recovery.test.ts`, `tests/audit.test.ts`, `tests/channel-ops.test.ts` | Exercised locally and documented on Testnet; some edge cases only simulated, as labelled in the build log |

**Honest gaps for this question:** guided service output is scripted; `pnpm demo` is simulated;
hosted CI has not passed; the repo is Testnet-only; no video URL is recorded (optional).

## 2. Innovation — 25 points

**Question: is this new for Stellar, or a real twist on a known idea?**

| Claim | Evidence in the repository | Status / limit |
|---|---|---|
| One budgeted procurement loop composes three Stellar payment patterns under shared task-level cost attribution | [docs/architecture.md](../architecture.md), [docs/decisions/001-x402.md](../decisions/001-x402.md), `002-mpp.md`, `004-escrow.md`, `packages/sdk/`, `packages/core/` | Product exists and is tested; not a hosted service |
| x402 v2 exact payments with a sponsored route and one buyer-paid retry reusing the same signed authorization | [docs/decisions/009-buyer-paid-fee.md](../decisions/009-buyer-paid-fee.md), `packages/rails/index.ts`, `packages/rails/fees.ts`, `packages/rails/recovery.ts`; `tests/fee-route.test.ts`; live evidence `6d04e2...` / `d3f574...` charging buyer 95,580 and 96,729 stroops; latest sponsored run charging 10,579 each | Verified on Testnet; retry is bounded to the fee-ceiling refusal and one attempt. Facilitator ceiling is unpublished |
| Per-stream cumulative MPP vouchers: one SSE generation, a voucher per nonempty delta, one aggregate channel close | `packages/channel/`, `packages/channel/stream.ts`, `apps/providers/stream.ts`, [docs/decisions/005-stream-and-audit.md](../decisions/005-stream-and-audit.md); real MLX run with 4 reported tokens and close `be4999...`; guided run with 4 scripted chunks and close `2dc390...` | Real model tested with MLX Qwen/Qwen3-0.6B; chunk grouping varies by backend; individual vouchers are off-chain, only close settles on chain |
| Recipient-side dispute monitoring with idempotent close recovery | [docs/decisions/007-channel-administration.md](../decisions/007-channel-administration.md), `packages/channel/monitor.ts`, `apps/providers/start.ts`; automatic close `789ab9...`; tests in `tests/channel-ops.test.ts`, `tests/close-rpc.test.ts` | In-process only (while `pnpm orbit serve` runs), single configured channel, no hosted watcher; recovery depends on local state and RPC/event retention |
| Close-fee ceiling as a setting and pre-payment close pricing | [docs/decisions/010-channel-close-fee-ceiling.md](../decisions/010-channel-close-fee-ceiling.md), `ORBIT_CHANNEL_MAX_FEE_STROOPS`, `scripts/setup-testnet.ts`, tests in `tests/close-fee.test.ts`; 2026-12-23 run priced 76,525 stroops under the 50,000,000 ceiling and closed at 63,685 | Added after a real Testnet rent surge; a later surge can still stop a run |
| Soroban escrow with fund/deliver/accept/refund, typed errors and Transition events | `contracts/task-escrow/src/lib.rs`, tests in Rust lifecycle, `packages/rails/escrow.ts`, [docs/decisions/004-escrow.md](../decisions/004-escrow.md); live fund/deliver/accept in the guided run plus missed-delivery and USDC review-timeout refunds | Buyer-reviewed, no third-party arbitration; trusted SEP-41 token; buyer can withhold acceptance; refunds are explicit invocations |
| Independent verifier and idempotent local ledger | `scripts/verify.ts`, `scripts/transfers.ts`, `packages/sdk/audit.ts`, `packages/core/index.ts`, [docs/decisions/003-ledger.md](../decisions/003-ledger.md) | Verifies hashes and exact transfer lists without keys; cannot prove service quality, bind response to nonce, or synchronize across machines |

**Honest gaps for this question:** no specialist marketplace, registry, distributed identity
separation, hosted watcher, encrypted prompts, service-quality proof or Mainnet deployment. The
upstream one-way channel contract is explicitly unaudited. Do not claim those as complete.

## 3. Market fit — 25 points

**Question: who is it for, and would they actually use it?**

| Claim | Evidence in the repository | Status / limit |
|---|---|---|
| Target user: TypeScript agent developers/operators who need hard spending limits and auditable purchases | [README-draft.md](README-draft.md), [docs/submission.md](../submission.md), [docs/submission-plan.md](../submission-plan.md), `.env.example` (names only) | Audience and limits stated; onboarding for the guided path is now one setup + one demo command |
| Hard budget controls and provider allowlist | `ORBIT_TX_CAP`, `ORBIT_DAY_CAP`, `ORBIT_STOP`, `ORBIT_PROVIDERS`, reservations before signing, pending/exact accounting; `packages/core/index.ts`, `packages/schemas/index.ts`, `tests/orbit.test.ts`, `tests/audit.test.ts` | Local **principal** caps only; buyer-paid network fees are recorded and reported separately outside caps; single-operator, local SQLite |
| Task-level cost attribution and receipts across model tokens, paid APIs and specialist work | `packages/sdk/index.ts`, `apps/cli/index.ts` (`stats`, `job show`, `receipt`, `reconcile`, `channels`), `apps/cli/demo.ts`, guided run output in `docs/evidence/testnet-demo.cast` and 2026-12-23 run in [docs/progress.md](../progress.md) | Real ledger and receipt behavior tested locally and demonstrated on Testnet; no hosted analytics/control plane |
| Low-friction evaluation for judges without model weights or secrets | `pnpm demo` (fully simulated) and `pnpm setup:testnet` + `pnpm demo:testnet` (throwaway keys, scripted services, real Testnet settlement); [docs/decisions/008-guided-testnet-setup.md](../decisions/008-guided-testnet-setup.md); `tests/setup-flow.test.ts`, `tests/setup.test.ts` | Guided path needs network, Rust, the `wasm32v1-none` target and Stellar CLI; scripted output means model quality is not demonstrated there |
| Practical day-to-day recovery and channel operations | `settle`, `release`, `close-start`, `reclaim`, `channels`, `reconcile`; `tests/recovery.test.ts`, `tests/channel-ops.test.ts`; Testnet evidence in [docs/progress.md](../progress.md) | Some operations are intentionally manual (reclaim, monitoring supervision); Testnet only; recovery needs retained drafts/RPC history |

**Honest gaps for this question:** no hosted control plane, public registry, production-grade
operator deployment, Mainnet support or real third-party specialist supply. The custom real-model /
two-terminal walkthrough still requires keys, a deployed channel and a local OpenAI-compatible model
server (MLX was the tested backend). No paid-product traction or user numbers are claimed because
none are recorded in the repository.

## 4. Code quality — 20 points

**Question: would another developer trust it and build on it?**

| Claim | Evidence in the repository | Status / limit |
|---|---|---|
| Strict typecheck and lint | `pnpm check` (`tsc --noEmit`, strict `tsconfig.json`), `pnpm lint` (Biome over `packages apps scripts tests`); checked 45 files with no fixes in this session | Clean locally |
| Automated tests cover money state transitions and edge cases | 134 Vitest tests in 10 files (`tests/*.test.ts`): ledger, schemas, x402/fee route, recovery, escrow, stream, close fee/RPC, channel ops/monitor, setup/setup-flow; plus Rust lifecycle test in `contracts/task-escrow/src/lib.rs` | Passed locally in this session. Some paths are tested with fake RPC/facilitator or simulated HTTP; hosted CI is blocked. Not a security audit |
| Idempotent, transactional ledger and recovery | SQLite `BEGIN IMMEDIATE` reservations, schema migrations (versions 0→4), unique proofs, draft persistence, `settle`/`release` idempotency, reconciliation; `packages/core/index.ts`, `packages/rails/recovery.ts`, [docs/decisions/003-ledger.md](../decisions/003-ledger.md), `006-sponsored-recovery.md` | Well covered by local tests; still requires protecting the SQLite file/backups and RPC retention |
| Independent chain verification | `scripts/verify.ts` reads hashes from [docs/progress.md](../progress.md), compares exact transfer lists in `scripts/transfers.ts`, asserts an expected failure transaction, and ran here with 80 verified + 1 expected failure, 72 of 72 transfers matched | No signing keys; depends on public Testnet RPC availability/retention |
| Architecture and decision records | [docs/architecture.md](../architecture.md), ten ADRs in [docs/decisions/](../decisions/), [docs/progress.md](../progress.md), [docs/submission.md](../submission.md), [docs/submission-plan.md](../submission-plan.md), [docs/dev-setup.md](../dev-setup.md) | Documents trade-offs and known failure modes honestly; some older narrative sections refer to earlier deployments, with current state in the latest build-log entries |
| Dependency and timeout discipline | `pnpm-lock.yaml` pins versions and the upstream MPP commit `59a6c8d9...`; `pnpm-workspace.yaml` overrides `ws` to `8.23.2`; bounded network deadlines documented in [docs/architecture.md](../architecture.md) and tested in `tests/recovery.test.ts` | `pnpm audit` cleanliness is recorded in [docs/progress.md](../progress.md), not re-run here; still no third-party security review |
| CI configuration | `.github/workflows/ci.yml` runs install, check, lint, test, Rust test on Node 24 | Workflow is committed; hosted runs in the build log failed before tests due to account billing/spending limits — hosted CI success is **not verified** |

**Honest gaps for this question:** hosted CI has not executed test steps; no security audit; upstream
one-way channel is unaudited; some operational paths are manual; historical RPC evidence can expire;
Testnet-only.

## What is not verified from the repository

These items are documented but cannot be confirmed by reading the checkout alone (and were not
re-run in this documentation pass):

- Hosted GitHub Actions success (only blocked-run records are in [docs/progress.md](../progress.md)).
- An uploaded DoraHacks demo video or repository public visibility (owner actions; no URL/visibility
  state is stored in the repository).
- Real model quality and timing beyond the recorded MLX run; the guided demo uses scripted output.
- Fresh live guided `setup:testnet`/`demo:testnet` execution in this session — it spends Testnet
  funds; the recorded 2026-12-23 run and its on-chain transactions are what `pnpm verify` checks.
- Historical Testnet transactions if RPC retention/reset removes them; the recorded timings and
  fees come from the logged runs, not from a new benchmark.
