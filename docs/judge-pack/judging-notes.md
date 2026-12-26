# Judging notes

This file maps the four Stellar Hacks: Full Orbit questions to evidence that exists in the
repository. Every hash, fee and timing below comes from files in the checkout; nothing here is a new
benchmark. The guided run it quotes is the one of main `09c551a78c80` recorded in
[docs/evidence/testnet-demo-20261223.md](../evidence/testnet-demo-20261223.md). The live source of
truth for chain evidence remains [docs/progress.md](../progress.md) and, for expected transfers,
[scripts/transfers.ts](../../scripts/transfers.ts).

## Ten-minute judge path

1. Read the root [README](../../README.md). Its How to run section is the complete run guide.
2. Run the existing tests and Testnet RPC check without keys, with Node 24 on PATH:
   `pnpm install --frozen-lockfile && pnpm verify`.
   Expected: TypeScript, Biome, **211 Vitest tests in 21 files**, 13 Rust contract tests (escrow,
   spend-policy and policy-vault), then one `SUCCESS <hash>` line per recorded transaction still
   inside the public Soroban RPC retention window and `OUTSIDE_RETENTION <hash>` diagnostics for
   aged-out hashes (Horizon confirms they exist and reports envelope evidence; a missing or failed
   hash fails the script), ending with e.g. **59 successful transactions inside the Soroban RPC
   retention window verified against their recorded transfers (43 of 43 transfers matched); 13
   outside the window are plain transfers whose sender, recipient and amount matched on Horizon; 40
   outside confirmed on Horizon to exist and succeeded and tied to Orbit by their envelope; 2
   outside confirmed on Horizon but not tied to Orbit; the expected failure confirmed failed on
   Horizon, not re-checked** (2026-12-27), recorded in [docs/progress.md](../progress.md). No signing
   keys are needed. Aged-out hashes remain visible on Horizon and stellar.expert.
3. Optionally run the guided Testnet path with throwaway keys (add `--asset usdc` for the enterprise
   USDC path): `pnpm setup:testnet` then `pnpm demo:testnet`. Setup creates and funds fresh Testnet accounts and
   a channel; the demo performs real x402 and escrow settlement, four scripted streaming deltas over
   MPP vouchers and one aggregate close. No secret is typed or printed. Prerequisites, flags and
   expected output are in the README's How to run section.
4. Inspect [docs/progress.md](../progress.md) for the full build log, [docs/architecture.md](../architecture.md)
   and [docs/decisions/](../decisions/) for design choices, and [orbit.calpa.me](https://orbit.calpa.me/)
   (source in [site/](../../site/)) for
   the evidence page (the recording and transaction cards of 2026-12-23, then earlier guided runs).

## 1. Working product — 30 points

**Question: does it build, run and do what the README says?**

| Claim | Evidence in the repository | Status / limit |
|---|---|---|
| Workspace installs from a frozen lockfile on Node 24 / pnpm 12.29.0 | `package.json` (`engines.node: "24.x"`, `packageManager: "pnpm@12.29.0"`, `verify` script), `pnpm-lock.yaml`, `pnpm-workspace.yaml`; clean-archive rehearsals of 2026-12-21 and 2026-12-23 recorded in [docs/progress.md](../progress.md) | `pnpm install --frozen-lockfile` and `pnpm verify` exited 0 on 2026-12-23, see the Judge README swap entry of the build log; installation reused the local pnpm store, not a cold network measurement |
| Keyless simulated demo works without keys, model or network after install | `apps/cli/demo.ts`, `pnpm demo` script, tests in `tests/orbit.test.ts`; clean-archive timings in [docs/progress.md](../progress.md) (demo 2.405 s, verify 148.547 s in the 2026-12-23 rehearsal) | Explicitly **simulated**; it is a product walkthrough, not chain evidence |
| Guided Testnet setup and demo run real settlement | `scripts/setup-testnet.ts`, `scripts/demo-testnet.ts`, `packages/setup/`, tests in `tests/setup*.test.ts`; 2026-12-23 run of main `09c551a78c80` in [docs/evidence/testnet-demo-20261223.md](../evidence/testnet-demo-20261223.md) (setup exit 0 in 20.97 s, demo exit 0 in 52.79 s) | Verified in the recorded run; it was not re-run for the README change (it spends Testnet funds). Service output is scripted |
| Real Testnet x402, escrow, MPP and close transactions exist and are publicly checkable | Earlier guided run (2026-12-23): channel deployment `e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c`, x402 inference `defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c`, x402 API `d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd`, escrow fund `c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63`, deliver `f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e`, accept `00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1`, close `d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60`; [docs/progress.md](../progress.md); contract `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF` deployed in `9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777` | On 2026-12-26 `pnpm verify` verified 32 of 87 recorded transactions inside the Soroban RPC retention window (30 of 30 in-window transfers) and reported 55 as outside; on 2026-12-24 all 87 matched 79 of 79 transfers. Aged-out hashes remain visible on Horizon and stellar.expert. RPC retention and Testnet resets can remove history |
| Other verified payment paths | Buyer-paid fee retry (`6d04e254d964102379f3fb805cecb7d2458a3f4132f79c566944ad0dbfe83386`, `d3f5747b46944ae0179f2b5a614de77e68bc22ef7ca940f55eece34ed8d09678`); XLM missed-delivery refund (`82ee254f...f8330`, `3cf62bce...b8d021`); USDC x402/escrow and review-timeout refund; real MLX four-token stream close `be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6`; automatic recipient close `789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541`; buyer reclaim `8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561` | All in [docs/progress.md](../progress.md) and `scripts/transfers.ts`; earlier deployments are historical evidence |
| Local quality gates pass | `pnpm check` (tsc), `pnpm lint` (Biome over `packages apps scripts tests examples`), `pnpm test` (Vitest 211 tests/21 files), `pnpm run audit:local`, `cargo test --locked -j1` (13 Rust contract tests) | Locally verified on 2026-12-27, see the build log. CI is configured for Luxor at `.luxor/workflows/ci.yml`; the GitHub Actions workflow was removed. Hosted Luxor CI and GitGuardian passed on PR #1 head `4a23767` on 2026-12-24 (merged as `eb96d57`) |
| Recovery and reconciliation tools | `pnpm orbit settle/release`, `pnpm orbit reconcile`, `pnpm orbit channels`, `pnpm orbit stats`, `close-start`/`reclaim`; tests in `tests/recovery.test.ts`, `tests/audit.test.ts`, `tests/channel-ops.test.ts` | Exercised locally and documented on Testnet; some edge cases only simulated, as labelled in the build log |

**Honest gaps for this question:** guided service output is scripted; `pnpm demo` is simulated;
the repo is Testnet-only; no video URL is recorded (optional).

### Enterprise upgrade evidence (2026-12-27)

- **Live USDC run:** `pnpm setup:testnet --asset usdc` and `pnpm demo:testnet` exited 0; 27 new
  Testnet transactions are recorded in [docs/progress.md](../progress.md) and keyed in
  `scripts/transfers.ts` (92 expected transfers in total).
- **On-chain SpendPolicy:** `CAVRDZJTQAUX3QYKPLQG44XUSRIC4TGKFBDCFC5NRG4W75FNA2SU2KB7` deployed,
  initialized with caps 10 / 100 base units and the provider + channel allowlist; 7 confirmed `authorize`
  transactions guarded x402, escrow and voucher payments.
- **PolicyVault:** `CDBKZJFTFIMGPT7QHKFV672ZLCV3DYQXOM3ITTIZMR3I2XYHAJ2UXICV` built on vendored
  OpenZeppelin Stellar Contracts v0.8.0 (`Ownable` + `Pausable`); live 5,000-base-unit deposit,
  `set_policy`, operator `pay` of 100 base units and owner `withdraw` of 4,900 base units.
- **Audit export:** 28-entry canonical SHA-256 chain anchored in ManageData tx
  `97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea`; `--verify --anchor`
  returned `ok: true`.
- **MCP server:** `packages/mcp` exposes 8 typed stdio tools; paid calls were tested with mocks
  (no live paid MCP session).
- **Noir UltraHonk:** verifier `CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC`
  deployed with UltraKeccakZKFlavor (flavour 1) accepted proof
  `0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d`; the sample proves four
  synthetic receipts only ([docs/zk.md](../zk.md)).
- **Non-claims:** no independent audit of Orbit's contracts; the vendored OpenZeppelin compatibility
  build is not independently audited; no published SEP-58 / Soroban Verifier record; Scout could
  not be installed and is not claimed clean; contracts do not extend storage TTL.

## 2. Innovation — 25 points

**Question: is this new for Stellar, or a real twist on a known idea?**

| Claim | Evidence in the repository | Status / limit |
|---|---|---|
| One budgeted procurement loop composes three Stellar payment patterns under shared task-level cost attribution | [docs/architecture.md](../architecture.md), [docs/decisions/001-x402.md](../decisions/001-x402.md), `002-mpp.md`, `004-escrow.md`, `packages/sdk/`, `packages/core/` | Product exists and is tested; not a hosted service |
| x402 v2 exact payments with a sponsored route and one buyer-paid retry reusing the same signed authorization | [docs/decisions/009-buyer-paid-fee.md](../decisions/009-buyer-paid-fee.md), `packages/rails/index.ts`, `packages/rails/fees.ts`, `packages/rails/recovery.ts`; `tests/fee-route.test.ts`; live evidence `6d04e2...` / `d3f574...` charging buyer 95,580 and 96,729 stroops; the run of main `09c551a78c80` charging 10,495 each, paid by the facilitator | Verified on Testnet; retry is bounded to the fee-ceiling refusal and one attempt. Facilitator ceiling is unpublished |
| Per-stream cumulative MPP vouchers: one SSE generation, a voucher per nonempty delta, one aggregate channel close | `packages/channel/`, `packages/channel/stream.ts`, `apps/providers/stream.ts`, [docs/decisions/005-stream-and-audit.md](../decisions/005-stream-and-audit.md); real MLX run with 4 reported tokens and close `be4999...`; guided run with 4 scripted chunks and close `d1a8e0...` | Real model tested with MLX Qwen/Qwen3-0.6B; chunk grouping varies by backend; individual vouchers are off-chain, only close settles on chain |
| Recipient-side dispute monitoring with idempotent close recovery | [docs/decisions/007-channel-administration.md](../decisions/007-channel-administration.md), `packages/channel/monitor.ts`, `packages/channel/watch.ts`, `apps/providers/start.ts`; automatic close `789ab9...`; tests in `tests/channel-ops.test.ts`, `tests/close-rpc.test.ts`, `tests/operations.test.ts` | Available inside `pnpm orbit serve` and as standalone `pnpm orbit watch` for multiple channels via local mocked monitors; no hosted/supervised watcher, no Testnet soak; recovery depends on local state and RPC/event retention |
| Close-fee ceiling as a setting and pre-payment close pricing | [docs/decisions/010-channel-close-fee-ceiling.md](../decisions/010-channel-close-fee-ceiling.md), `ORBIT_CHANNEL_MAX_FEE_STROOPS`, `scripts/setup-testnet.ts`, tests in `tests/close-fee.test.ts`; the run of main `09c551a78c80` priced the close at 29,445 stroops under the 50,000,000 ceiling and it landed at 22,749 | Added after a real Testnet rent surge; a later surge can still stop a run |
| Soroban escrow with fund/deliver/accept/refund, typed errors and Transition events | `contracts/task-escrow/src/lib.rs`, tests in Rust lifecycle, `packages/rails/escrow.ts`, [docs/decisions/004-escrow.md](../decisions/004-escrow.md); live fund/deliver/accept in the guided run plus missed-delivery and USDC review-timeout refunds | Buyer-reviewed, no third-party arbitration; trusted SEP-41 token; buyer can withhold acceptance; refunds are explicit invocations |
| Independent verifier and idempotent local ledger | `scripts/verify.ts`, `scripts/transfers.ts`, `packages/sdk/audit.ts`, `packages/core/index.ts`, [docs/decisions/003-ledger.md](../decisions/003-ledger.md) | Verifies hashes and exact transfer lists without keys; cannot prove service quality, bind response to nonce, or synchronize across machines |

**Honest gaps for this question:** no specialist marketplace, registry, distributed identity
separation, hosted watcher, encrypted prompts, service-quality proof or Mainnet deployment. The
upstream one-way channel contract is explicitly unaudited. Do not claim those as complete.

## 3. Market fit — 25 points

**Question: who is it for, and would they actually use it?**

| Claim | Evidence in the repository | Status / limit |
|---|---|---|
| Target user: TypeScript agent developers/operators who need hard spending limits and auditable purchases | [README](../../README.md), [docs/submission.md](../submission.md), [docs/submission-plan.md](../submission-plan.md), `.env.example` (names only) | Audience and limits stated; onboarding for the guided path is now one setup + one demo command |
| Hard budget controls and provider allowlist | `ORBIT_TX_CAP`, `ORBIT_DAY_CAP`, `ORBIT_STOP`, `ORBIT_PROVIDERS`, reservations before signing, pending/exact accounting; `packages/core/index.ts`, `packages/schemas/index.ts`, `tests/orbit.test.ts`, `tests/audit.test.ts` | Local **principal** caps only; buyer-paid network fees are recorded and reported separately outside caps; single-operator, local SQLite |
| Task-level cost attribution and receipts across model tokens, paid APIs and specialist work | `packages/sdk/index.ts`, `apps/cli/index.ts` (`stats`, `job show`, `receipt`, `reconcile`, `channels`), `apps/cli/demo.ts`, guided run output in [docs/evidence/testnet-demo-20261223.cast](../evidence/testnet-demo-20261223.cast) and [its record](../evidence/testnet-demo-20261223.md), with the 2026-12-21 recording at [docs/evidence/testnet-demo.cast](../evidence/testnet-demo.cast) | Real ledger and receipt behavior tested locally and demonstrated on Testnet; no hosted analytics/control plane |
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
| Strict typecheck and lint | `pnpm check` (`tsc --noEmit`, strict `tsconfig.json`), `pnpm lint` (Biome over `packages apps scripts tests examples`); checked 73 files with no fixes on 2026-12-27 | Clean locally |
| Automated tests cover money state transitions and edge cases | 211 Vitest tests in 21 files (`tests/*.test.ts` and `zk/scripts/orbit-proof-inputs.test.ts`): ledger, schemas, x402/fee route, recovery, escrow, stream, close fee/RPC, channel ops/monitor, setup/setup-flow, operations (watch/doctor/report/registry), policy, policy wiring, ledger policy, MCP, audit export, witness, verify window, randomized ledger properties and audit patterns; plus 13 Rust tests in `contracts/task-escrow/src/lib.rs`, `contracts/spend-policy/src/lib.rs` and `contracts/policy-vault/src/tests.rs` | Passed locally on 2026-12-27. Some paths are tested with fake RPC/facilitator or simulated HTTP; CI is configured for Luxor. Not a security audit |
| Idempotent, transactional ledger and recovery | SQLite `BEGIN IMMEDIATE` reservations, schema migrations (versions 0→5, adding `policy_checks`), unique proofs, draft persistence, `settle`/`release` idempotency, reconciliation; `packages/core/index.ts`, `packages/rails/recovery.ts`, [docs/decisions/003-ledger.md](../decisions/003-ledger.md), `006-sponsored-recovery.md` | Well covered by local tests; still requires protecting the SQLite file/backups and RPC retention |
| Independent chain verification | `scripts/verify.ts` reads hashes from [docs/progress.md](../progress.md), compares exact transfer lists in `scripts/transfers.ts` inside the Soroban RPC retention window, and uses `scripts/verify-window.ts` to ask Horizon for every aged-out hash (404 or failed fails the script; envelope classification is reported per hash); on 2026-12-27 it verified 59 transactions inside the window (43 of 43 in-window transfers), matched 13 outside plain transfers on Horizon, tied 40 outside by envelope, left 2 unmatched and confirmed the expected failure failed on Horizon (exit 0) | No signing keys; depends on public Testnet RPC availability/retention (about 7 days); aged-out hashes and their envelopes remain checkable on Horizon and stellar.expert |
| Architecture and decision records | [docs/architecture.md](../architecture.md), 14 ADRs (001–014) in [docs/decisions/](../decisions/), [docs/progress.md](../progress.md), [docs/security.md](../security.md), [docs/verification.md](../verification.md), [docs/zk.md](../zk.md), [docs/submission.md](../submission.md), [docs/submission-plan.md](../submission-plan.md), [docs/dev-setup.md](../dev-setup.md) | Documents trade-offs and known failure modes honestly; some older narrative sections refer to earlier deployments, with current state in the latest build-log entries |
| Dependency and timeout discipline | `pnpm-lock.yaml` pins versions and the upstream MPP commit `59a6c8d9...`; `pnpm-workspace.yaml` overrides `ws` to `8.23.2` and `axios` to `1.22.0`; bounded network deadlines documented in [docs/architecture.md](../architecture.md) and tested in `tests/recovery.test.ts`; `pnpm run audit:local` scans tracked text for secret-shaped values | `pnpm audit` is clean at this commit; local secret audit passes; still no third-party security review |
| CI configuration | `.luxor/workflows/ci.yml` runs install, check, lint, test, Rust test on Node 24 on `luxor-ubuntu-medium-4c-8g`; GitHub Actions was removed | Committed for Luxor; hosted Luxor CI and GitGuardian passed on PR #1 head `4a23767` on 2026-12-24; PR #1 merged as `eb96d57`; local `pnpm verify` also passed on 2026-12-27 (exit 0) |

**Honest gaps for this question:** no security audit; upstream
one-way channel is unaudited; the vendored OpenZeppelin compatibility build and ZK circuit are not
independently audited; no SEP-58 / Soroban Verifier record or Scout result is published; MCP paid
calls were tested with mocks; some operational paths are manual; historical RPC evidence can
expire; Testnet-only.

## What is not verified from the repository

These items are documented but cannot be confirmed by reading the checkout alone:

- An uploaded DoraHacks demo video (optional; owner action). The repository ships a terminal
  recording (`docs/evidence/testnet-demo-20261223.cast`), not a video URL.
- Real model quality and timing beyond the recorded MLX run; the guided demo uses scripted output.
- Fresh live guided `setup:testnet`/`demo:testnet` execution for this documentation change — it
  spends Testnet funds; the recorded 2026-12-23 run and its on-chain transactions are what `pnpm
  verify` checks.
- Historical Testnet transactions if RPC retention/reset removes them; the recorded timings and
  fees come from the logged runs, not from a new benchmark.
