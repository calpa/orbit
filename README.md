# 🛰️ Orbit

[![Public repository](https://img.shields.io/badge/GitHub-calpa%2Forbit-181717?logo=github&logoColor=white)](https://github.com/calpa/orbit)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e.svg)](LICENSE)
[![Node 24.x](https://img.shields.io/badge/node-24.x-339933?logo=nodedotjs&logoColor=white)](package.json)
[![Tests: 160 Vitest](https://img.shields.io/badge/tests-160%20Vitest-6E9F18?logo=vitest&logoColor=white)](tests)
[![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-7D00FF?logo=stellar&logoColor=white)](https://stellar.expert/explorer/testnet/contract/CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF)
[![CI: Luxor](https://img.shields.io/badge/CI-Luxor-0ea5e9)](.luxor/workflows/ci.yml)
[![Evidence live](https://img.shields.io/badge/evidence-live-16a34a?logo=cloudflare&logoColor=white)](https://orbit.calpa.me/)

**Give an autonomous agent a task and a hard spending limit. Orbit reserves the budget, buys
inference, paid API calls and specialist work, and leaves receipts anyone can verify on Stellar
Testnet.**

Orbit is an open-source CLI and TypeScript SDK for developers running autonomous agents. An operator
sets per-task and daily principal caps plus an allowlist of providers; the agent discovers a quote,
pays for model tokens or a paid API through x402 v2, streams inference over a Stellar MPP
payment-channel voucher, or hires a scripted specialist through a Soroban escrow contract. Every
purchase is reserved in a local SQLite ledger before it is signed and recorded as a receipt whose
settlement can be checked against Testnet without trusting the agent's database.

It is for TypeScript agent developers and operators who need three things today: a hard local
spending limit, task-level cost attribution across model tokens / paid APIs / specialist work, and
settlement evidence a third party can check independently. It is not a hosted service, a model, or a
marketplace; you run the CLI and provider yourself.

**Status: Testnet only. Real settlement is verified on Stellar Testnet; service output in the guided
demo is scripted, and the gaps are listed explicitly below and in
[docs/progress.md](docs/progress.md).**

Public repository: https://github.com/calpa/orbit · Hosted evidence page: https://orbit.calpa.me/ (source in [site/](site/))

## 🚀 What runs today

The guided Testnet demo is the shortest live evaluation path. On 2026-12-23, from 08:50:35 to
08:51:49 HKT, a run from a clean checkout of main `09c551a78c80` completed end to end on the first
attempt: `pnpm setup:testnet` exited 0 after 20.97 seconds and printed
`Closing the channel would now cost about 29445 stroops, within the close ceiling of 50000000`, and
`pnpm demo:testnet` exited 0 after 52.79 seconds. It created fresh throwaway Testnet accounts,
deployed a fresh one-way MPP channel, performed two real x402 payments, funded/delivered/accepted one
Soroban escrow hire, streamed four scripted deltas through four cumulative MPP vouchers, and closed
the channel once for the aggregate amount. Every transaction hash below is in
[docs/progress.md](docs/progress.md), is listed with its fee in
[docs/evidence/testnet-demo-20261223.md](docs/evidence/testnet-demo-20261223.md) and is re-checked by
`pnpm verify`. Fees are in stroops; one XLM is 10,000,000 stroops.

| Operation | Testnet transaction | What the chain recorded |
|---|---|---|
| Channel deployment | [`e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c`](https://stellar.expert/explorer/testnet/tx/e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c) | 100 stroops from buyer into the fresh channel; buyer charged 149,759 stroops |
| x402 inference | [`defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c`](https://stellar.expert/explorer/testnet/tx/defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c) | 1 stroop buyer → provider; fee 10,495 stroops, paid by the facilitator |
| x402 API call | [`d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd`](https://stellar.expert/explorer/testnet/tx/d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd) | 1 stroop buyer → provider; fee 10,495 stroops, paid by the facilitator |
| Escrow fund | [`c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63`](https://stellar.expert/explorer/testnet/tx/c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63) | 1 stroop buyer → escrow `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`; buyer charged 59,039 stroops |
| Escrow deliver | [`f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e`](https://stellar.expert/explorer/testnet/tx/f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e) | State transition only, no token transfer; provider charged 8,319 stroops |
| Escrow accept | [`00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1`](https://stellar.expert/explorer/testnet/tx/00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1) | 1 stroop escrow → provider; buyer charged 8,645 stroops |
| Channel close | [`d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60`](https://stellar.expert/explorer/testnet/tx/d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60) | 4 stroops channel → provider, 96 returned to buyer for the four vouchers; provider charged 22,749 stroops |

The seven transactions were charged 269,501 stroops in all: 217,443 by the buyer, 31,068 by the
provider and 20,990 by the facilitator.

The current Soroban escrow contract is
[`CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`](https://stellar.expert/explorer/testnet/contract/CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF),
deployed in `9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777`
([build log](docs/progress.md)). At the time of writing, `pnpm verify` passes TypeScript, Biome,
160 Vitest tests in 14 files and the locked Rust contract tests, then independently re-checks every
recorded Testnet transaction. Inside the public Soroban RPC's roughly seven-day retention window the
transfers are rebuilt and compared one by one: on 2026-12-26 that was 32 of the 87 recorded
successful transactions and 30 of 30 expected transfers. Outside it, Horizon must confirm that each
one exists and succeeded, which a hash that was never on chain cannot pass, and its envelope is
read to report what it ties to Orbit: on 2026-12-26, 13 plain transfers matched their recorded
sender, recipient and amount, 40 were calls to Orbit contracts or recorded WASM uploads and
deployments, and 2 could not be tied back. Transfers caused inside those contract calls are not
re-checked. On 2026-12-24 all 87 transactions and 79 of 79 transfers were still inside the window.

Other verified Testnet paths recorded in the build log include:

- **Buyer-paid x402 fee retry:** when a sponsored fee exceeded the facilitator's ceiling, Orbit
  retried once with the buyer paying the fee from the same signed authorization: inference
  `6d04e254d964102379f3fb805cecb7d2458a3f4132f79c566944ad0dbfe83386` (95,580 stroops charged) and API
  `d3f5747b46944ae0179f2b5a614de77e68bc22ef7ca940f55eece34ed8d09678` (96,729 stroops charged).
- **Escrow refunds:** an XLM missed-delivery refund (`82ee254f...f8330` fund,
  `3cf62bce...b8d021` refund) on the current escrow, plus earlier USDC fund/deliver/accept and
  review-timeout refund runs on prior deployments.
- **Real MLX stream:** one real `mlx_lm.server` Qwen/Qwen3-0.6B generation over channel
  `CASSE3RFML77C5ZPYHELYXH7RQHENMDNL57GIWSFYLOTYM7JTPF2FDGW`, with four reported tokens and an
  aggregate close `be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6`.
- **Channel administration and dispute timing:** buyer `close-start` plus recipient automatic close
  (`789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541`) while the provider was
  serving, and buyer reclaim (`8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561`)
  after the deadline. The monitor used a scripted SSE backend for deterministic timing.

A terminal recording of this run is committed at
[docs/evidence/testnet-demo-20261223.cast](docs/evidence/testnet-demo-20261223.cast) and presented,
with one card per transaction, live at [orbit.calpa.me](https://orbit.calpa.me/) (source in
[site/](site/); the old `docs/index.html` redirects there). No secret and no home path is
printed in the recording. The recording of 2026-12-21, from before the buyer-fee retry and the close
ceiling, is kept at [docs/evidence/testnet-demo.cast](docs/evidence/testnet-demo.cast).

## 🧪 What is unfinished or mocked

This repository is deliberately explicit about the boundary between real settlement and scripted
services:

| Area | Status |
|---|---|
| Guided Testnet demo services | **Scripted.** Inference text, the paid word-count API response and the specialist delivery are scripted; the keys, x402 settlement, Soroban escrow calls, MPP vouchers and channel close are real Testnet actions. |
| `pnpm demo` (keyless) | **Fully simulated.** Local temporary HTTP model/provider, fake facilitator and simulated escrow; no model, keys or network after install. |
| Real model | Tested only with local MLX `Qwen/Qwen3-0.6B`; scripted SSE was used for dispute-monitor timing. `pnpm demo:testnet --backend URL` now wires an OpenAI-compatible `/v1` server into the guided flow, but that flag was not exercised with a real model in this verification environment. Model quality is not claimed and other backends are not verified. |
| Specialist marketplace | A reference paid `/specialist` x402 endpoint exists on the provider and as a separate `pnpm specialist` process (default port 4021; `ORBIT_SPECIALIST_PORT`), and `ORBIT_SPECIALIST_URL` lets `Orbit.run` pay it instead of using scripted escrow hire. Its output is still **scripted**; there is no public marketplace, reputation, or model-backed specialist. |
| Service discovery | `pnpm orbit inspect URL` inspects a supplied URL; `pnpm orbit services PATH [--kind KIND]` validates a local JSON registry (see `services.example.json`). There is no hosted public registry. |
| Channel dispute watcher | Runs inside `pnpm orbit serve` and as a standalone `pnpm orbit watch [CHANNEL]` process for one or more channels. No hosted or supervised background watcher; buyer reclaim is manual; recovery depends on local cumulative state and RPC history/event retention. |
| On-chain policy | The TypeScript ledger enforces transaction/daily caps, providers and emergency stop before reservations. `contracts/spend-policy` is a local Soroban contract with unit tests only; it is not deployed or wired into payments. |
| Networks and custody | Testnet only. No Mainnet deployment, production custody model, distributed identity separation, encrypted prompts, service-quality proof or security audit. The upstream one-way channel contract is explicitly unaudited. |
| CI | Configured for Luxor at `.luxor/workflows/ci.yml` (Node 24 install, typecheck, lint, Vitest, Rust contract tests). Hosted Luxor CI and GitGuardian passed on PR #1 head `d7e207f` on 2026-12-24; the GitHub Actions workflow was removed, and local `pnpm verify` remains the verified path for main. |
| Historical evidence | Depends on Testnet RPC retention and can be affected by Testnet resets. Old close recovery without a stored confirmed hash also depends on event retention. |
| Video | A three-minute shot list is in [docs/demo-script.md](docs/demo-script.md); no uploaded demo video URL is recorded in the repository (optional for the hackathon). |

## ⚡ How to run

This section is the complete run guide. [AGENTS.md](AGENTS.md#how-to-run) repeats the commands for
agents and links back here; there is no second copy of the steps.

**Prerequisites (versions checked on 2026-12-23):**

- Node.js 24.x, tested with **Node 24.24.0** (`package.json` `engines.node: "24.x"`).
- pnpm **12.29.0** via Corepack (`package.json` `packageManager: "pnpm@12.29.0"`).
- Git and network access to Stellar Testnet (Friendbot, Horizon, Soroban RPC) for the live path;
  network access is also needed for the first install.
- Stable Rust/Cargo, tested with **1.100.1**, and the `wasm32v1-none` target (`rustup target add
  wasm32v1-none`). Needed by `pnpm verify` (locked Rust test) and by `setup:testnet` (channel build).
  The preflight inspects the Rust toolchain rustup selects, so when `RUSTUP_TOOLCHAIN` is set,
  install the target for that toolchain.
- Stellar CLI **30.1.0** (stellar-xdr 30.0.0), needed by `setup:testnet` to build and deploy the
  pinned one-way channel contract. Install it e.g. `brew install stellar-cli` or `cargo install
  --locked stellar-cli`.

**Commands from the repository root:**

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm verify
pnpm setup:testnet
pnpm demo:testnet
```

`pnpm setup:testnet` writes `~/.config/orbit/testnet.env` by default and prints the exact next
command (including `--env <path>` if a custom path is used). **The guided Testnet demo needs no
secrets from you:** setup creates fresh throwaway Testnet keys with Friendbot, writes them only to a
mode-0600 file outside the checkout, and never prints them. Never put real or Mainnet keys in that
file.

**What each command prints on success:**

- `pnpm install --frozen-lockfile`: installs the workspace from the pinned lockfile and exits 0,
  ending with `Done in <n>s using pnpm v12.29.0` (for example `Lockfile is up to date, resolution
  step is skipped`).
- `pnpm verify`: runs `pnpm check` (TypeScript), `pnpm lint` (Biome), `pnpm test` (Vitest; 160 tests
  in 14 files at this commit), `cargo test --locked -j1` (Rust contract tests), `pnpm run audit:local`
  (secret hygiene scan), then `tsx scripts/verify.ts`. The independent verifier queries Testnet RPC
  without signing keys, prints `SUCCESS <hash>` for every transaction still inside the Soroban RPC
  retention window and `OUTSIDE_RETENTION <hash> <what its envelope proves>` for each one outside
  it, and ends with one line that counts them apart: `<N> transactions inside the Soroban RPC
  retention window verified against their recorded transfers (<M> of <T> transfers matched);
  <K> outside the window are plain transfers whose sender, recipient and amount matched on
  Horizon; <E> outside the window confirmed on Horizon to exist and to have succeeded, and tied to
  Orbit by their envelope ...; <U> outside the window confirmed on Horizon to exist and to have
  succeeded, but not tied to Orbit by their envelope ...; the expected failure ...` (2026-12-26:
  32 verified with 30 of 30 transfers, 13 plain transfers, 40 tied, 2 not tied; 2026-12-24: all 87
  and 79 of 79 inside the window). A hash that was never on chain, or a recorded success that
  failed, fails the script instead of being counted as outside retention. The expected-failure
  transaction `c7eb5a4b210b0bc3bb1113057f7a0dee6441be1d8f7475c6bcdbc5b755f448a1` is asserted `FAILED`
  while inside the window and confirmed failed on Horizon once it ages out. The clean-archive
  rehearsal of 2026-12-23 took 148.547 s. Aged-out hashes remain visible on Horizon and
  stellar.expert.
- `pnpm setup:testnet`: logs account creation/funding, `Building the pinned one-way channel
  contract`, `Deploying a fresh Testnet channel`, and `Closing the channel would now cost about
  <stroops> stroops, within the close ceiling of 50000000`; then prints `Buyer: ...`, `Provider:
  ...`, `Channel: ...`, `Ledger: ...`, `Configuration written with mode 0600: <path>`, `Next: pnpm
  demo:testnet --env <path>`, and `No secret was printed. The file above contains throwaway Testnet
  keys.` Exit 0. If the simulated close fee is above the ceiling, setup exits 1 before any payment
  and prints the fee, the ceiling and the number of minutes to wait, or pass `--channel-max-fee
  STROOPS` to raise it; the recovery configuration is retained.
- `pnpm demo:testnet`: prints `Orbit Testnet demo`, `Real x402 and escrow settlement; scripted
  service output`, the environment/ledger/buyer/provider, then `1. Running a budgeted procurement
  job` with every landed transaction's explorer link, amount, charged fee and fee payer; `2.
  Streaming inference through the MPP channel` with the scripted stream and `4 chunks, 4 completion
  tokens, 4 cumulative vouchers`; `3. Closing the channel with the latest cumulative voucher` with
  the close link and fee; and suggested next inspection commands (`source <path> && pnpm orbit
  stats|channels|reconcile`). The default run spends 3 stroops of principal in the job (inference,
  API, escrow) and 4 stroops through the vouchers, plus network fees; the run of main
  `09c551a78c80` on 2026-12-23 exited 0 in 52.79 seconds.

Useful setup flags: `--output PATH`, `--db PATH`, `--no-channel`, `--channel-max-fee STROOPS`,
`--deposit STROOPS`, `--waiting-period LEDGERS`, `--force`. Each fresh buyer gets an isolated SQLite
ledger by default, so repeated rehearsals do not mix caps, vouchers or receipts. `pnpm demo:testnet`
uses the default generated environment; pass `--env PATH` to select another generated file. The
guided demo currently uses native XLM only; USDC x402/escrow evidence is in the build log and
requires accounts with USDC trustlines and balances for a custom run.

**Optional keyless simulation (no keys, model or network after install):**

```sh
pnpm demo
pnpm demo stats
pnpm demo job show JOB_ID
pnpm demo receipt LINE_ID
pnpm demo infer --task "Hello" --budget 0.0000002
```

`pnpm demo` is explicitly simulated: it starts temporary local HTTP model/provider servers, uses a
fake facilitator and simulated escrow, spends three one-unit atomic lines, and prints follow-up
commands. It took 2.405 seconds in the clean-archive rehearsal of 2026-12-23 (installation 0.856 s
reusing a local store, `pnpm verify` 148.547 s; not a cold-network download measurement).

For a model-backed guided Testnet run instead of the scripted backend, pass an OpenAI-compatible
`/v1` server:

```sh
pnpm demo:testnet --backend http://127.0.0.1:8000/v1
```

Set `ORBIT_MODEL` to the model name the server expects and optionally `ORBIT_BACKEND_KEY`; this
flag was added without a real-model run in this environment.

**Operations and diagnostics (local, no signing required):**

```sh
pnpm orbit doctor
pnpm orbit report --out orbit-report.html
pnpm orbit services services.example.json --kind specialist
pnpm run audit:local
pnpm agent "Review this brief"
```

`watch` requires a live Testnet ledger and `ORBIT_PROVIDER_SECRET`; it stops monitors cleanly on
SIGINT/SIGTERM and on a partial-start failure. `services` validates a local JSON registry and filters
by kind; the example registry points at the local provider routes, including `/specialist`. A
separate reference specialist service can be started with `pnpm specialist` (it reads the same
`ORBIT_PAY_TO`, `ORBIT_DB`, `ORBIT_ASSET` and optional `ORBIT_RPC_URL`/`ORBIT_SPECIALIST_PORT`
settings); its output is explicitly scripted. `audit:local` scans repository text for secret seeds,
provider tokens and private-key headers; `agent` is a small SDK example and requires a configured
provider (or `source ~/.config/orbit/testnet.env` plus a running provider).

`doctor` checks Node version, SQLite integrity and schema, policy caps and configured service names
without printing secret values. `report` writes a self-contained HTML ledger summary (stats, policy,
recent jobs and lines) and never includes keys. A live standalone watcher is available for one or
more comma-separated channel IDs:

```sh
source ~/.config/orbit/testnet.env
pnpm orbit watch "$ORBIT_CHANNEL"
pnpm orbit watch CHANNEL_A,CHANNEL_B
```

`watch` requires a live Testnet ledger and `ORBIT_PROVIDER_SECRET`; it stops monitors cleanly on
SIGINT/SIGTERM and on a partial-start failure. `services` validates a local JSON registry and filters
by kind; the example registry points at the local provider routes, including `/specialist`. A
separate reference specialist service can be started with `pnpm specialist` (it reads the same
`ORBIT_PAY_TO`, `ORBIT_DB`, `ORBIT_ASSET` and optional `ORBIT_RPC_URL`/`ORBIT_SPECIALIST_PORT`
settings); its output is explicitly scripted.

**Environment variables (names and meanings only; no secrets are stored in the repository):**

For the guided path, setup writes the keys, channel, ledger, caps and model settings it needs into
the mode-0600 file; you do not type them. Guided setup writes `ORBIT_SECRET_KEY`,
`ORBIT_PROVIDER_SECRET`, `ORBIT_PROVIDERS`, `ORBIT_ASSET`, `ORBIT_ESCROW`, `ORBIT_PAY_TO`,
`ORBIT_TX_CAP`, `ORBIT_DAY_CAP`, `ORBIT_HIRE_PRICE`, `ORBIT_MODEL`, `ORBIT_PER_1K`, `ORBIT_DB`,
`ORBIT_CHANNEL_MAX_FEE_STROOPS` and, when a channel is deployed, `ORBIT_CHANNEL`,
`ORBIT_CHUNK_PRICE`, `ORBIT_COMMITMENT_SECRET`, `ORBIT_COMMITMENT_PUBLIC` and `ORBIT_MPP_SECRET`.
The remaining variables are optional/custom-provider settings; a file-provided `ORBIT_RPC_URL` is
honored. `.env.example` lists common names with empty values.

| Variable | Meaning / default |
|---|---|
| `ORBIT_SECRET_KEY` | Buyer signing key; administers the buyer's channel. Generated throwaway key in guided setup. |
| `ORBIT_PROVIDER_SECRET` | Provider/specialist signing key; closes the voucher channel. Generated throwaway key in guided setup. |
| `ORBIT_PROVIDERS` | Comma-separated allowed payment addresses and channel IDs. Empty denies all. |
| `ORBIT_ASSET` | Token contract. Guided setup writes native XLM `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`; Testnet USDC is `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`. |
| `ORBIT_ESCROW` | Deployed task-escrow contract; guided setup writes `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`. |
| `ORBIT_TX_CAP` | Per-item principal cap in decimal token units (default `0.1`); guided setup writes `0.000001`. |
| `ORBIT_DAY_CAP` | UTC daily principal cap in decimal token units (default `1`); guided setup writes `0.00001`. |
| `ORBIT_STOP` | Emergency stop when set to `1`. |
| `ORBIT_DB` | SQLite ledger path (CLI default `orbit.sqlite`). Guided setup defaults to a fresh per-buyer database at `$XDG_STATE_HOME/orbit/<buyer>.sqlite` (i.e. `~/.local/state/orbit/<buyer>.sqlite`), outside the checkout. |
| `ORBIT_RPC_URL` | Testnet RPC endpoint; blank falls back to SDF Testnet default. A file-provided value is honored. |
| `ORBIT_URL` | Provider origin (default loopback port `4020`). |
| `ORBIT_HIRE_PRICE` | Specialist price in decimal token units (default one atomic unit; guided `0.0000001`). |
| `ORBIT_SPECIALIST_URL` | Optional external paid specialist endpoint; when set, `Orbit.run` pays it via x402 instead of using escrow hire. Reference output is scripted. |
| `ORBIT_SPECIALIST_PORT` | Standalone `pnpm specialist` listen port on loopback; default `4021`. |
| `ORBIT_MODEL` | Model identifier sent to the backend (guided: `local`). |
| `ORBIT_PAY_TO` | Provider recipient address. |
| `ORBIT_BACKEND` | OpenAI-compatible backend base URL ending in `/v1`. |
| `ORBIT_BACKEND_KEY` | Optional bearer key for the backend. |
| `ORBIT_PER_1K` | Decimal completion price per 1,000 tokens (guided `0.0001`). |
| `PORT` | Optional provider listen port. |
| `ORBIT_CHANNEL` | Dedicated one-way XLM channel contract ID. |
| `ORBIT_CHUNK_PRICE` | Expected decimal price per streamed step (guided `0.0000001`). |
| `ORBIT_COMMITMENT_SECRET` / `ORBIT_COMMITMENT_PUBLIC` | Buyer commitment signing keypair for MPP vouchers; public address is derived from the secret. Generated throwaway pair in guided setup. |
| `ORBIT_MPP_SECRET` | Server challenge secret for MPP. Generated random value in guided setup. |
| `ORBIT_CHANNEL_MAX_FEE_STROOPS` | Channel close fee ceiling in stroops. Unset or `0` uses the pinned MPP build default `10,000,000`; guided setup writes `50,000,000`. |
| `ORBIT_BUYER` | Public buyer address for reconciliation or legacy settlement without a buyer key. |
| `PAY` | Recipient for the standalone legacy probe only. |
| `ORBIT_SIMULATE` | Internal demo flag; leave unset for Testnet (setup/demo refuse simulation mode for the live path). |

`.env.example` lists the common variable names with empty values. Keep any file containing keys
outside the checkout and mode 0600; never commit secrets or use Mainnet keys. For a custom provider
or real model, see the detailed configuration in the [architecture notes](docs/architecture.md),
[decisions](docs/decisions/) and the earlier sections of [docs/progress.md](docs/progress.md).

## 🛠️ How it works

All three payment rails run under one local budget ledger. Before signing any purchase, the SDK/CLI
reserves principal in SQLite against the per-item cap, UTC daily cap and pending obligations; a
rejected purchase leaves earlier lines intact, and replaying a settlement never double-counts.
Network fees the buyer pays are recorded on the line outside the principal caps.

```
                         Orbit buyer (CLI / SDK + SQLite budget ledger)
                         reserve principal + record receipt before signing
                                           |
          +--------------------------------+--------------------------------+
          |                                |                                |
          v                                v                                v
  (1) x402 v2 exact payment        (2) Soroban task escrow          (3) Stellar MPP channel
  provider returns 402 offers:     contract CDJXX...                 one-way XLM channel,
    first: fee sponsored           (fund -> deliver -> accept)      deposit = capacity
    second: buyer pays fee           |                                |
          |                          | fund:    buyer -> escrow       | SSE inference stream:
          | buyer signs one exact    | deliver: state change only     | each nonempty delta
          | Stellar authorization    |           (no token transfer)  | -> cumulative signed
          |                        | accept:  escrow -> provider    |    voucher (off-chain)
          | sponsored route first;   | refund:  escrow -> buyer after | vouchers are not separate
          | if facilitator refuses   |           missed-delivery or   | on-chain transactions
          | fee ceiling, retry once  |           review-timeout       | close: provider submits
          | with SAME signature,     |                                | latest cumulative voucher
          | buyer is source/pays fee |                                | -> channel pays provider
          v                          v                                | + returns remainder to buyer
  provider verifies + settles;     escrow emits Transition events;   | provider monitor sees
  transfer buyer -> provider;      buyer receipt = SUCCESS/state      | buyer close-start and
  fee route + stroops recorded     + transfer verification            | auto-submits latest voucher
  on line and receipt                                               v
                                                     close ceiling: ORBIT_CHANNEL_MAX_FEE_STROOPS
                                                     (default 10,000,000; guided 50,000,000);
                                                     setup prices a close before any payment
```

More detail, transaction IDs and failure boundaries are in [docs/architecture.md](docs/architecture.md)
and the ten [decision records](docs/decisions/). In particular: the public facilitator sponsors each
x402 fee while it fits its unpublished ceiling; if refused, the SDK retries once with the buyer
paying the fee from the same signed authorization and the provider verifies and broadcasts that
envelope itself (no facilitator). Lost responses keep the signed draft recoverable through `pnpm
orbit settle` / `pnpm orbit release`, and `pnpm orbit pay` blocks another purchase on that job until
resolved. Channel administration is explicit: buyer `pnpm orbit close-start` starts the waiting
period and `pnpm orbit reclaim` returns remaining funds after the deadline; the recipient watcher
runs inside `pnpm orbit serve`, so keep the provider process running after a buyer `close-start`
until the automatic close confirms. `pnpm orbit reconcile` is read-only and reports missing proofs,
pending reservations and mismatches.

## 🗂️ Repository map

| Path | What is there |
|---|---|
| `apps/cli/` | `orbit` CLI commands (`index.ts`) and the keyless simulated demo (`demo.ts`). |
| `apps/providers/` | Loopback HTTP provider/paywall, OpenAI-compatible streaming relay, `serve` startup with channel monitor (`start.ts`, `stream.ts`), and `close.ts`. |
| `packages/core/` | SQLite ledger: jobs, reservations, drafts, receipts, income, migrations, caps and idempotent writes. |
| `packages/schemas/` | Decimal-to-atomic parsing, asset constants (XLM/USDC), zod schemas and validation. |
| `packages/sdk/` | `Orbit` client (`pay`, `run`, `infer`, `settle`, `release`) and audit/reconcile/channel administration. |
| `packages/rails/` | x402 v2 signing and paid fetch, buyer-fee settlement, Soroban escrow client and lifecycle, sponsored-recovery envelope matching. |
| `packages/channel/` | Pinned Stellar MPP channel wrapper, SSE stream event parser, cumulative voucher/settle logic, recipient dispute monitor and standalone multi-channel watcher. |
| `packages/setup/` | Guided Testnet setup helpers: env-file rendering/parsing, mode-0600 secret writes, symlink/output guards, contract constants. |
| `contracts/task-escrow/` | Rust Soroban escrow contract: `fund`, `deliver`, `accept`, `refund`, typed errors and Transition events. |
| `contracts/spend-policy/` | Local Soroban spend-policy contract: owner auth, transaction/daily caps, provider allowlist, day rollover, stop flag and `authorize`; unit tests only, not deployed or wired into payments. |
| `examples/` | `budgeted-agent.ts`, a small SDK procurement example (`pnpm agent`). |
| `scripts/` | `setup-testnet.ts`, `demo-testnet.ts`, `verify.ts`, `transfers.ts` (expected transfer evidence), `smoke.ts`, `audit.ts` (local secret hygiene scan), `close`/refund/lost-response reproductions, `probe.mjs`, `demo.sh`. |
| `tests/` | 14 Vitest files, 160 tests: ledger/schemas, x402/fee-route/recovery, escrow, stream, close/close-fee/close-RPC, channel-ops/monitor, setup/setup-flow, operations (watch/doctor/report/registry), ledger properties, reconciliation/audit, audit pattern checks and the retention-window rules of the verifier. |
| `docs/` | [progress.md](docs/progress.md) (build log with transaction hashes), [architecture.md](docs/architecture.md), [decisions/](docs/decisions/) (10 ADRs), [submission.md](docs/submission.md), [submission-plan.md](docs/submission-plan.md), [demo-script.md](docs/demo-script.md), [dev-setup.md](docs/dev-setup.md), [judge-pack/judging-notes.md](docs/judge-pack/judging-notes.md), [evidence/testnet-demo-20261223.cast](docs/evidence/testnet-demo-20261223.cast) with [its record](docs/evidence/testnet-demo-20261223.md), [evidence/testnet-demo.cast](docs/evidence/testnet-demo.cast), [index.html](docs/index.html) (redirects to the site). The evidence site lives in [site/](site/) and deploys to https://orbit.calpa.me/. |
| `spike/x402/` | Day-0 x402 v2 payment spike and recorded evidence that informed the design. |
| Root | `package.json` scripts, `pnpm-workspace.yaml` (workspace + pinned MPP/ws overrides), `pnpm-lock.yaml`, `Cargo.toml`/`Cargo.lock`, `.env.example` (names only), `.luxor/workflows/ci.yml` (Luxor CI: typecheck/lint/test/Rust), `services.example.json`, `Dockerfile`, `.devcontainer/`. |

## 🏆 Judging notes

The four hackathon questions map to concrete evidence in this repository; the detailed mapping is
in [docs/judge-pack/judging-notes.md](docs/judge-pack/judging-notes.md).

| Question (points) | Short answer and where to check |
|---|---|
| **Working product (30)** — does it build, run and do what the README says? | `pnpm demo` is the keyless simulated baseline; `pnpm setup:testnet` + `pnpm demo:testnet` runs the live guided path; `pnpm orbit doctor`, `report`, `services` and `watch` cover local diagnostics and operations; `pnpm verify` runs TypeScript, Biome, 160 Vitest tests, the locked Rust contract tests, the local secret audit and independently re-checks every recorded Testnet transaction: inside the RPC retention window against its recorded transfers (32 of 87 with 30 of 30 transfers on 2026-12-26; all 87 with 79 of 79 transfers on 2026-12-24), and outside it on Horizon, where each aged-out hash must exist and have succeeded (55 on 2026-12-26, 13 of them plain transfers that also matched). Hashes and timings are in [docs/progress.md](docs/progress.md) and expected transfers in [scripts/transfers.ts](scripts/transfers.ts). Limits: scripted service output, Testnet only. |
| **Innovation (25)** — new for Stellar or a real twist? | One budgeted procurement loop composes three Stellar payment patterns: x402 v2 exact payments with a sponsored route and one buyer-paid fee retry from the same signature; Soroban escrow with deliver/accept/refund; MPP cumulative per-stream vouchers with one aggregate close and a recipient dispute monitor available in-process and via standalone watch; plus shared task-level cost attribution and independent reconciliation. See [docs/decisions/001–010](docs/decisions/), `packages/rails/`, `packages/channel/`, `contracts/task-escrow/` and [docs/progress.md](docs/progress.md). The paid `/specialist` route and local JSON registry are reference pieces; there is no public marketplace, reputation system, or Mainnet deployment. |
| **Market fit (25)** — who is it for and would they use it? | For TypeScript agent developers/operators who need hard per-task/daily principal caps, paid inference/API access, specialist hiring and auditable receipts. The CLI/SDK (`apps/cli/`, `packages/sdk/`), policy variables (`ORBIT_TX_CAP`, `ORBIT_DAY_CAP`, `ORBIT_STOP`, `ORBIT_PROVIDERS`), budget-aware ledger and `stats`/`channels`/`reconcile`/`settle`/`release` commands are usable today on Testnet; [docs/submission.md](docs/submission.md) states the audience and limits. No hosted control plane, production operations, Mainnet or third-party specialist supply yet. |
| **Code quality (20)** — would another developer trust and build on it? | Strict TypeScript (`pnpm check`), Biome (`pnpm lint`), 160 Vitest tests in 14 files, locked Rust contract tests (`cargo test --locked -j1`), a local secret-hygiene audit, frozen pnpm workspace and lockfile, zod schemas, transactional SQLite ledger with migrations and idempotent replay, a read-only independent verifier, 10 ADRs and [docs/architecture.md](docs/architecture.md), plus a committed Luxor CI workflow. Limits: no third-party security audit, upstream one-way channel is unaudited, some operation remains manual. `pnpm audit` is clean at this commit. |

## 🧭 Known limits and next steps

- **Scripted services vs real settlement:** the guided demo's model, API and specialist output are
  scripted; real model quality was only exercised with local MLX Qwen/Qwen3-0.6B. The optional paid
  `/specialist` route and separate `pnpm specialist` process exist, but their output is still scripted. Next:
  broader OpenAI-compatible backend tests and model-backed specialist supply.
- **Policy boundary and hygiene:** `contracts/spend-policy` is tested locally but not deployed or
  wired into payments; `pnpm run audit:local` scans secrets only. `pnpm audit` is clean after
  overriding transitive `axios` to `1.22.0`; this is not a substitute for a security audit.
- **Discovery and hosting:** local JSON registry and URL inspection only; there is no hosted
  registry, watcher, or operator control plane. `pnpm orbit watch` runs standalone for multiple
  channels but needs process supervision and a Testnet soak. `pnpm orbit doctor` and
  `pnpm orbit report` cover local diagnostics; Docker and devcontainer files are included but were
  not built in this verification environment.
- **Operations and safety:** buyer `reclaim` is intentionally manual; recovery depends on retained
  local drafts and RPC/event history; Testnet resets can invalidate evidence/channels; there is no
  Mainnet deployment, production custody model, distributed identity separation, prompt encryption,
  service-quality proof or security audit. The upstream one-way channel is explicitly unaudited.
- **Fees and chain conditions:** the public facilitator's sponsored-fee ceiling is unpublished and
  Testnet rent moved a channel close from about 61k to 47,417,639 stroops on 2026-12-23; Orbit now
  exposes `ORBIT_CHANNEL_MAX_FEE_STROOPS` and `setup:testnet` simulates a close before any payment,
  but a later rent surge can still stop a run. The buyer-paid retry could pay a fee unnecessarily if
  the live ceiling moves, or spend one refused request before retrying.
- **Testnet only:** no Mainnet keys or deployment; USDC needs trustlines/balances and the guided
  demo currently uses XLM. Historical transactions depend on Testnet RPC retention: `pnpm verify`
  skips hashes that have aged out and counts them, and every recorded hash remains visible on
  Horizon and stellar.expert. Never use real or Mainnet keys with this repository.
- **CI and submission:** the repository uses Luxor CI at `.luxor/workflows/ci.yml`; the GitHub Actions
  workflow was removed. Hosted Luxor CI and GitGuardian passed on PR #1 head `4a23767` on 2026-12-24,
  and PR #1 merged into `main` as `eb96d57` on 2026-12-24; local `pnpm verify` passes. The owner
  still needs to optionally publish a demo video (a three-minute shot list is in
  [docs/demo-script.md](docs/demo-script.md); no video URL is recorded in this repository) and
  submit the DoraHacks entry.

## 📄 License

MIT. See [LICENSE](LICENSE). Orbit is for Stellar Testnet evaluation only in this repository.
