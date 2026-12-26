<div align="center">

# 🛰️ Orbit

**A budget an agent cannot break.**

Orbit is an open-source CLI and TypeScript SDK for autonomous agents on Stellar. An operator sets the spending caps; the agent buys inference, paid API calls and specialist work through x402, MPP payment channels or Soroban escrow — and every purchase leaves a receipt anyone can verify.

[Website](https://orbit.calpa.me) · [Evidence](https://orbit.calpa.me/evidence) · [Architecture](https://orbit.calpa.me/architecture) · [Run it](#how-to-run) · [Build log](docs/progress.md)

[![Public repository](https://img.shields.io/badge/GitHub-calpa%2Forbit-181717?logo=github&logoColor=white)](https://github.com/calpa/orbit)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e.svg)](LICENSE)
[![Node 24.x](https://img.shields.io/badge/node-24.x-339933?logo=nodedotjs&logoColor=white)](package.json)
[![Tests: 145 Vitest](https://img.shields.io/badge/tests-145%20Vitest-6E9F18?logo=vitest&logoColor=white)](tests)
[![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-7D00FF?logo=stellar&logoColor=white)](https://stellar.expert/explorer/testnet/contract/CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF)
[![Evidence live](https://img.shields.io/badge/evidence-orbit.calpa.me-16a34a?logo=cloudflare&logoColor=white)](https://orbit.calpa.me)
[![CI: Luxor](https://img.shields.io/badge/CI-Luxor-0ea5e9)](.luxor/workflows/ci.yml)

</div>

> **Status: Testnet only.** Real settlement is verified on Stellar Testnet. The guided demo's service output is scripted and every gap is listed below; [`docs/progress.md`](docs/progress.md) is the full build log.

## What is Orbit?

**For:** TypeScript agent developers and operators who give an autonomous agent a task with a hard spending limit and need to know what it spent and prove how it paid.

**It is:** a CLI and SDK that

1. keeps per-task and UTC-daily principal caps plus a provider allowlist in a local SQLite ledger;
2. **reserves every purchase before signing**, so a crash or retry never double-spends;
3. pays through Stellar — **x402 v2 exact**, **MPP payment-channel vouchers**, or **Soroban escrow** — inside one budgeted job; and
4. writes receipts whose settlement can be checked against public chain evidence without trusting the agent's database.

**It is not:** a hosted service, a model, or a marketplace. You run the CLI and provider yourself.

## Why Orbit

- **One ledger, three rails.** Model tokens, paid API calls and specialist work are budgeted line items under one task, not three integrations with three bills.
- **Reserve before signing.** Pending obligations count against the task and the UTC day; `settle` and `release` are idempotent; buyer-paid network fees are reported outside the principal caps.
- **Receipts anyone can verify.** `pnpm verify` re-checks recorded Testnet hashes against exact transfer events without a signing key, and says plainly which historical hashes have aged out of the public Soroban RPC's retention window.

## Quickstart

| Goal | Command | What it does |
|---|---|---|
| Keyless simulation | `pnpm demo` | Runs the ledger, receipts and budget lifecycle locally; no keys, model or network after install. Fully simulated and clearly labelled. |
| Guided Testnet run | `pnpm setup:testnet` then `pnpm demo:testnet` | Fresh Friendbot accounts, a pinned channel, real x402 + escrow + voucher settlement, one close. Service output is scripted. |
| Independent check | `pnpm verify` | Typecheck, Biome, 145 Vitest tests, Rust contract tests, secret audit, then the read-only Testnet verifier. |

Needs Node 24 and pnpm 12.29; full prerequisites and flags are in [How to run](#how-to-run).

## Evidence

The latest recorded guided run (2026-12-23, clean checkout of main `09c551a78c80`; setup 20.97 s, demo 52.79 s):

| Operation | Testnet transaction | What the chain recorded |
|---|---|---|
| Channel deployment | [`e0dc633b…2c7c`](https://stellar.expert/explorer/testnet/tx/e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c) | 100 stroops from buyer into the fresh channel; buyer charged 149,759 stroops |
| x402 inference | [`defaa6d3…346c`](https://stellar.expert/explorer/testnet/tx/defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c) | 1 stroop buyer → provider; fee 10,495 stroops paid by the facilitator |
| x402 API call | [`d50cb077…d8cd`](https://stellar.expert/explorer/testnet/tx/d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd) | 1 stroop buyer → provider; fee 10,495 stroops paid by the facilitator |
| Escrow fund | [`c86098e8…bd63`](https://stellar.expert/explorer/testnet/tx/c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63) | 1 stroop buyer → escrow `CDJXXC…EWBF`; buyer charged 59,039 stroops |
| Escrow deliver | [`f04a98c5…e85e`](https://stellar.expert/explorer/testnet/tx/f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e) | State transition only, no token transfer; provider charged 8,319 stroops |
| Escrow accept | [`00cc722a…3cd1`](https://stellar.expert/explorer/testnet/tx/00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1) | 1 stroop escrow → provider; buyer charged 8,645 stroops |
| Channel close | [`d1a8e097…5ce60`](https://stellar.expert/explorer/testnet/tx/d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60) | 4 stroops channel → provider, 96 returned to buyer; provider charged 22,749 stroops |

The seven transactions were charged **269,501 stroops** in total (buyer 217,443 · provider 31,068 · facilitator 20,990). The escrow contract is [`CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`](https://stellar.expert/explorer/testnet/contract/CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF), deployed in `9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777`.

`pnpm verify` on 2026-12-26 passed TypeScript, Biome, 145 Vitest tests in 13 files and the Rust contract tests, then checked every recorded transaction still inside the public Soroban RPC's roughly seven-day retention window: **32 of the 87 recorded transactions verified, 55 outside the retention window, 30 of 30 in-window transfers matched** (79 expected transfers in total; the deliberate-failure transaction is asserted `FAILED` while inside the window and reported as outside once it ages out). On 2026-12-24 all 87 and 79 of 79 transfers were inside the window. Aged-out hashes remain visible on Horizon and stellar.expert.

- Full evidence cards and the 73.8 s terminal recording: **https://orbit.calpa.me/evidence**
- Recording file: [`docs/evidence/testnet-demo-20261223.cast`](docs/evidence/testnet-demo-20261223.cast) ([with fees](docs/evidence/testnet-demo-20261223.md))
- Other verified paths: buyer-paid x402 fee retry, escrow refunds, a real MLX Qwen3-0.6B stream (`be49991a…`), automatic recipient close, buyer reclaim — all in [docs/progress.md](docs/progress.md).

## What is real, what is not

| Area | Status |
|---|---|
| Guided Testnet demo services | **Scripted.** Inference text, the paid word-count API response and the specialist delivery are scripted; keys, x402 settlement, Soroban escrow calls, MPP vouchers and the channel close are real Testnet actions. |
| `pnpm demo` | **Fully simulated.** Temporary local HTTP model/provider, fake facilitator and simulated escrow; no keys, model or network after install. |
| Real model | Tested only with local MLX `Qwen/Qwen3-0.6B`; the `pnpm demo:testnet --backend URL` flag wires an OpenAI-compatible `/v1` server but was not exercised with a real model in this environment. Model quality is not claimed. |
| Specialist marketplace | A reference paid `/specialist` x402 endpoint and a separate `pnpm specialist` process exist (`ORBIT_SPECIALIST_URL` lets `Orbit.run` pay one), but the output is **scripted**; there is no public marketplace, reputation, or model-backed specialist. |
| Service discovery | `orbit inspect URL` checks a supplied URL; `orbit services PATH` validates a local JSON registry (`services.example.json`). No hosted registry. |
| Channel watcher | Runs inside `pnpm orbit serve` and as standalone multi-channel `pnpm orbit watch`. No hosted or supervised watcher; buyer reclaim is manual; recovery depends on local state and RPC/event retention. |
| On-chain policy | `contracts/spend-policy` and [PolicyVault](docs/decisions/011-policy-vault.md) are local Soroban contracts. Neither is deployed or wired into Orbit payments. The CLI still enforces caps through its local ledger. |
| Treasury vault | `contracts/policy-vault` holds one SEP-41 asset and limits operator payments by recipient, transaction and UTC day. Pausing keeps deposits and owner withdrawals available. Tested locally with a Stellar Asset Contract. No Testnet run or vault audit. |
| Networks and custody | Testnet only. No Mainnet deployment, production custody model, distributed identity separation, encrypted prompts, service-quality proof or security audit. The upstream one-way channel contract is unaudited. |
| CI | Luxor CI at `.luxor/workflows/ci.yml` (install, check, lint, Vitest, Rust tests). GitHub Actions was removed. Hosted Luxor CI and GitGuardian passed on PR #1 head `4a23767` and on `main`. |
| Demo video (optional) | Not published; the repository ships a terminal recording instead of a video URL. |

## How to run

**Prerequisites** (versions tested on 2026-12-23):

- **Node.js 24.x** (tested 24.24.0; `engines.node: "24.x"`) and **pnpm 12.29.0** via Corepack.
- **Git** and network access to Stellar Testnet (Friendbot, Horizon, Soroban RPC) for the live path.
- **Rust/Cargo 1.100.1** with the `wasm32v1-none` target — needed by `pnpm verify` (Rust contract tests) and `setup:testnet` (channel build).
- **Stellar CLI 30.1.0** — needed by `setup:testnet` to build and deploy the pinned one-way channel contract (`brew install stellar-cli`).

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm demo            # keyless simulation, no keys or network
pnpm verify          # typecheck + lint + tests + Testnet evidence (no signing keys)
pnpm setup:testnet   # throwaway Testnet keys, channel and mode-0600 env file outside the checkout
pnpm demo:testnet    # real x402 + escrow + voucher settlement, then one channel close
```

- `pnpm setup:testnet` writes `~/.config/orbit/testnet.env` by default and prints the next command. **No secret is typed or printed**; the guided path uses throwaway Friendbot keys only. Never put real or Mainnet keys in that file.
- `pnpm verify` takes about two and a half minutes; `pnpm demo:testnet` uses native XLM in the guided path, and USDC evidence in the build log came from custom runs with trustlines.
- Optional real backend: `pnpm demo:testnet --backend http://127.0.0.1:8000/v1` (plus `ORBIT_MODEL`, optional `ORBIT_BACKEND_KEY`).
- Operations and diagnostics: `pnpm orbit doctor`, `orbit report --out report.html`, `orbit stats`, `orbit channels`, `orbit reconcile`, `orbit watch CHANNEL_A,CHANNEL_B`, `pnpm specialist`, `pnpm run audit:local`, `pnpm agent "Review this brief"`.
- **Environment variables** (names only; no values in this repo): see [docs/configuration.md](docs/configuration.md) and `.env.example`. Full step-by-step detail, setup flags and expected output: [docs/dev-setup.md](docs/dev-setup.md), [docs/judge-pack/judging-notes.md](docs/judge-pack/judging-notes.md#ten-minute-judge-path).

## How it works

All three payment rails run under one local budget ledger. Before signing any purchase, the SDK/CLI reserves principal in SQLite against the per-item cap, UTC daily cap and pending obligations; a rejected purchase leaves earlier lines intact, and replaying a settlement never double-counts.

```
                       Orbit buyer (CLI / SDK + SQLite budget ledger)
                       reserve principal + record receipt before signing
                                         |
        +--------------------------------+--------------------------------+
        |                                |                                |
        v                                v                                v
(1) x402 v2 exact payment        (2) Soroban task escrow          (3) Stellar MPP channel
one-shot inference / API         contract CDJXX...                 one-way XLM channel
sponsored fee first;             fund -> deliver -> accept         SSE stream: each nonempty
one buyer-paid retry with        refund on missed delivery         delta -> cumulative signed
the same signed authorization    or review timeout                 voucher (off-chain)
                                                                    one aggregate close
```

Details, failure boundaries and the ten decision records: [docs/architecture.md](docs/architecture.md) and [docs/decisions/](docs/decisions/). Lost responses keep the signed draft recoverable through `pnpm orbit settle` / `pnpm orbit release`; `pnpm orbit close-start` and `pnpm orbit reclaim` handle buyer-side channel administration; the recipient watcher automatically submits the latest voucher when a close is confirmed.

## Repository map

| Path | What is there |
|---|---|
| `apps/cli/`, `apps/providers/` | `orbit` CLI and simulated demo; loopback provider/paywall, streaming relay, `close`. |
| `packages/core/`, `packages/schemas/` | SQLite ledger (jobs, reservations, drafts, receipts, income, caps, idempotent writes); zod schemas and asset constants. |
| `packages/sdk/`, `packages/rails/` | `Orbit` client (`pay`, `run`, `infer`, `settle`, `release`) and audit; x402 v2 signing, buyer-fee settlement, Soroban escrow client, sponsored-fee recovery. |
| `packages/channel/`, `packages/setup/` | MPP channel wrapper, voucher/settle logic, dispute monitor and `watch`; guided setup helpers. |
| `contracts/` | Soroban contracts for `task-escrow` (deployed), `spend-policy` and `policy-vault` (both local only). |
| `scripts/`, `tests/`, `examples/` | `setup-testnet.ts`, `demo-testnet.ts`, `verify.ts`, `transfers.ts`, `audit.ts`; 13 Vitest files (145 tests); `budgeted-agent.ts`. |
| `site/` | Source of the evidence site (Vue 3 + Vue Router + Tailwind CSS 4 + Vite) deployed at https://orbit.calpa.me. Independent of the root pnpm workspace. |
| `docs/` | [progress.md](docs/progress.md) build log · [configuration.md](docs/configuration.md) · [architecture.md](docs/architecture.md) · [decisions/](docs/decisions/) (10 ADRs) · [dev-setup.md](docs/dev-setup.md) · [judge-pack/judging-notes.md](docs/judge-pack/judging-notes.md) · [submission.md](docs/submission.md) · [submission-plan.md](docs/submission-plan.md) · [evidence/](docs/evidence/). |
| `spike/x402/` | Day-0 x402 v2 payment spike that informed the design. |

## Judging rubric — where to look

| Question | Short answer | Detail |
|---|---|---|
| **Working product (30)** | Keyless `pnpm demo`, guided `setup:testnet` + `demo:testnet`, and `pnpm verify` all run from a clean clone; 145 tests; real Testnet evidence. | [judging-notes §1](docs/judge-pack/judging-notes.md) |
| **Innovation (25)** | One budgeted loop composes x402 exact, MPP cumulative vouchers and Soroban escrow under shared cost attribution and independent verification. | [judging-notes §2](docs/judge-pack/judging-notes.md) |
| **Market fit (25)** | For TypeScript agent operators who need hard caps, per-task cost attribution and auditable receipts today on Testnet. | [judging-notes §3](docs/judge-pack/judging-notes.md) |
| **Code quality (20)** | Strict TypeScript, Biome, 145 Vitest tests, Rust tests, 10 ADRs, idempotent ledger and a read-only verifier. | [judging-notes §4](docs/judge-pack/judging-notes.md) |

## Known limits

- **Testnet only** — no Mainnet keys or deployment; the upstream one-way channel contract is unaudited; no security audit or production custody model.
- **Scripted services** — the guided backend, API response and specialist output are scripted; real model quality was exercised only with local MLX Qwen/Qwen3-0.6B.
- **No marketplace or hosted layer** — no public specialist registry, hosted watcher or control plane; buyer reclaim is manual.
- **Chain conditions** — the facilitator's sponsored-fee ceiling is unpublished; Testnet rent moved one channel close from ~61k to 47,417,639 stroops on 2026-12-23, so `ORBIT_CHANNEL_MAX_FEE_STROOPS` and pre-payment close pricing exist. A later rent surge can still stop a run.
- **Historical evidence** — depends on Testnet RPC retention (about 7 days). `pnpm verify` counts aged-out hashes as `OUTSIDE_RETENTION` instead of failing; all recorded hashes remain visible on Horizon and stellar.expert.

## License

MIT. See [LICENSE](LICENSE). Orbit is for Stellar Testnet evaluation only in this repository.
