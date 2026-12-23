# Orbit

**Give an agent a task and a spending limit.** Real purchases settle on Stellar Testnet, and anyone can verify the recorded evidence.

Orbit lets agent developers give a TypeScript agent a task and a spending limit. The CLI buys inference, queries a paid word-count API and hires a scripted specialist through Soroban escrow. Every purchase has a local receipt. You can also pay a known x402 URL or stream a live model through a Stellar MPP channel.

## Evaluation paths

| Command | What it needs | What you get |
|---|---|---|
| `pnpm demo` | Nothing: no keys, no model, no network after the install | A guided simulated job with receipts, budget lines and follow-up commands |
| `pnpm setup:testnet` | Network access, Friendbot, Rust and the Stellar CLI | Fresh throwaway Testnet keys, a deployed one-way MPP channel and a mode-0600 config outside the checkout |
| `pnpm demo:testnet` | The config written by `setup:testnet` | Real Testnet x402 and escrow payments, four per-token MPP vouchers and one aggregate channel close, with explorer links |
| `pnpm verify` | Node, pnpm, Rust and network access to the Testnet RPC | Every transaction and transfer recorded in the build log re-checked against the chain; the last line says how many were verified and matched |

The escrow contract lives on Testnet and every transaction hash is in the build log: [docs/progress.md](docs/progress.md). A terminal recording of the guided Testnet path is at [docs/evidence/testnet-demo-20261223.cast](docs/evidence/testnet-demo-20261223.cast), and [docs/evidence/testnet-demo-20261223.md](docs/evidence/testnet-demo-20261223.md) lists every transaction of that run with what it was charged. This is the run of main `09c551a78c80` on 2026-12-23. Play it with `asciinema play docs/evidence/testnet-demo-20261223.cast` or open the judge-facing evidence page at [docs/index.html](docs/index.html). The recording of 2026-12-21, from before the buyer-fee retry and the close ceiling, is kept at [docs/evidence/testnet-demo.cast](docs/evidence/testnet-demo.cast).

## How to run

Use Node 24 and Corepack with Git available. The lockfile pins pnpm and an upstream Stellar MPP build. Initial installation needs network access.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm demo
```

**The demo is fully simulated.** It starts a temporary HTTP model and provider, uses a fake facilitator and simulates escrow. The keyless `pnpm demo` needs no MLX server or model weights. Expect three lines, each reserving and spending one atomic unit, followed by the exact commands for inspecting the job and receipts. Data stays in demo.sqlite by default.

```sh
pnpm demo stats
pnpm demo job show JOB_ID
pnpm demo receipt LINE_ID
pnpm demo infer --task "Hello" --budget 0.0000002
pnpm verify
```

The last command requires stable Rust and Cargo. It runs TypeScript, Biome, Vitest and the locked Rust tests before it independently queries Stellar Testnet RPC for the [recorded transactions](docs/progress.md), including XLM and USDC transfer checks. No signing keys required. RPC retention and Testnet resets can make historical transactions unavailable.

## Guided Testnet demo

This is the shortest live evaluation path. It uses only Testnet and creates new throwaway keys; do not substitute Mainnet or personally meaningful keys. Channel setup needs the Stellar CLI and Rust with the `wasm32v1-none` target. Install those once with Homebrew or cargo, for example `brew install stellar-cli` or `cargo install --locked stellar-cli`, then `rustup target add wasm32v1-none`. The setup command checks these prerequisites before funding or deploying anything.

```sh
pnpm setup:testnet
pnpm demo:testnet
```

`setup:testnet` funds two fresh accounts with Friendbot, builds the pinned upstream one-way channel contract, deploys a small 100-stroop channel, and atomically writes `~/.config/orbit/testnet.env` with mode 0600. Secrets are never printed. Before funding it creates a hidden recovery file; if setup fails after funding, the error names that file so the throwaway keys remain available for recovery. Use `--output PATH`, `--db PATH`, `--no-channel`, `--channel-max-fee STROOPS` or `--force` when needed. The preflight inspects the Rust toolchain rustup selects; when `RUSTUP_TOOLCHAIN` is set, install `wasm32v1-none` for that toolchain. Right after the channel is deployed, setup simulates closing it: if that close would cost more than the ceiling, it exits with code 1 before any payment and says what the close would cost now, the ceiling, and how long to wait or how to raise it. Each fresh buyer gets an isolated ledger by default, so repeated rehearsals do not mix caps, vouchers or receipts.

`demo:testnet` treats that file as the authoritative managed configuration, clearing stale channel settings from the shell before it starts a scripted local OpenAI-compatible backend and provider. It then performs real Testnet settlement. It buys one inference call and one API call through x402, funds/delivers/accepts one escrow hire, streams four scripted deltas through cumulative MPP vouchers, and closes the channel once for the aggregate amount. Service output is scripted; settlement is real. Expect network fees and a few stroops of Testnet XLM to move. The command prints Stellar Expert links for every transaction.

The public facilitator sponsors each x402 fee while it fits the ceiling the facilitator applies. When a Testnet fee exceeds that ceiling, Orbit says so and retries the payment once with the buyer paying the fee from its own balance. The ledger line and the receipt record who paid and how many stroops were charged. The channel close has a ceiling of its own, `ORBIT_CHANNEL_MAX_FEE_STROOPS`: 10,000,000 stroops unless it is set, and 50,000,000 in the configuration `setup:testnet` writes, because Testnet's rent put one close at 47,417,639 stroops on 2026-12-23 and back near 60,000 the same night. The demo prints what every transaction was charged and who paid it, escrow and channel close included. The run of main `09c551a78c80` on 2026-12-23 took 20.97 seconds in setup and 52.79 in the demo; its seven transactions were charged 269,501 stroops in all, listed in [the record](docs/evidence/testnet-demo-20261223.md). See the [build log](docs/progress.md).

The generated file uses shell `export` lines, so it can be loaded directly for inspection:

```sh
source ~/.config/orbit/testnet.env
pnpm orbit stats
pnpm orbit channels
pnpm orbit reconcile
```

For a custom provider, real model backend, manual channel configuration or recovery drills, use the detailed settings below.

## Evidence and limitations

| Feature | Status |
|---|---|
| x402 provider, API and chat | Verified on Testnet with XLM and USDC, sponsored by Coinbase. Scripted backend and API |
| x402 fee paid by the buyer | Verified on Testnet with XLM on 2026-12-23, once the sponsored fee exceeded the facilitator's ceiling: [inference](https://stellar.expert/explorer/testnet/tx/6d04e254d964102379f3fb805cecb7d2458a3f4132f79c566944ad0dbfe83386) and [API](https://stellar.expert/explorer/testnet/tx/d3f5747b46944ae0179f2b5a614de77e68bc22ef7ca940f55eece34ed8d09678), each with the buyer as the fee source |
| Escrow | Testnet XLM and USDC fund, deliver and accept. XLM missed-delivery refund and USDC review-timeout refund |
| MPP | One real MLX stream and one guided scripted stream, each with four reported tokens and cumulative XLM vouchers. Inspect the [MLX close](https://stellar.expert/explorer/testnet/tx/be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6) or [guided close](https://stellar.expert/explorer/testnet/tx/58269582e70bef7ba8a912d76a2cd2adcbfaacc23ee0ece30c2f341ef67773d9) |
| Local ledger and caps | SQLite, Vitest and CLI demo |
| Operations | Read-only reconciliation, channel snapshots, recipient close monitoring and buyer close-start/reclaim checked on Testnet |
| Service discovery | Inspect a supplied URL. No registry |
| Production operations | No Mainnet, hosted watcher or independent specialist deployment |

Escrow contract [CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF](https://stellar.expert/explorer/testnet/contract/CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF). Inspect the [inference payment](https://stellar.expert/explorer/testnet/tx/2811f70d329d69836f831d7fe8f906051813be7f8dcf7b2c97f2f20bde1dd7b2), [previous escrow release](https://stellar.expert/explorer/testnet/tx/f8b74f7f77be9e64728676ec6da96ae21464ed76f648d85c092c08df60ab5804), [channel close](https://stellar.expert/explorer/testnet/tx/902315562ad9e33935cc7573a1077b9e00844b03459c1b52a825dc307a59e5a7), [buyer reclaim](https://stellar.expert/explorer/testnet/tx/8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561) and [automatic dispute close](https://stellar.expert/explorer/testnet/tx/789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541).

## Testnet purchases

The guided path above writes these settings automatically. This section is the reference for custom integrations. Use two separate Friendbot-funded Testnet accounts. See [.env.example](.env.example) for names. Export only the variables you need. Keep secrets outside the checkout in environment variables or a mode 0600 file. Never use Mainnet keys. Use a new ledger for each asset and mode. Values supplied to the CLI are decimal token amounts with up to seven places. Reports show atomic units. One XLM is ten million stroops.

| Environment names | Meaning |
|---|---|
| ORBIT_SECRET_KEY, ORBIT_PROVIDER_SECRET | Buyer and provider/specialist signing keys. The buyer key administers its channel; the provider key closes voucher channels |
| ORBIT_PROVIDERS | Comma-separated allowed payment addresses and channel IDs. Empty denies all. For smoke tests put the specialist address first |
| ORBIT_ASSET, ORBIT_ESCROW | Token contract and deployed task contract. Select the native XLM contract below to reproduce the run |
| ORBIT_TX_CAP, ORBIT_DAY_CAP, ORBIT_STOP | Per-item and UTC daily principal limits, default 0.1 and 1. Emergency stop when set to 1 |
| ORBIT_DB, ORBIT_RPC_URL, ORBIT_URL | SQLite file, Testnet verification and escrow RPC, provider origin. Defaults to orbit.sqlite, SDF Testnet and loopback port 4020 |
| ORBIT_HIRE_PRICE, ORBIT_MODEL | Specialist price, default one atomic unit, and model identifier |
| ORBIT_PAY_TO, ORBIT_BACKEND, ORBIT_BACKEND_KEY, ORBIT_PER_1K, PORT | Provider recipient, OpenAI-compatible base ending in /v1, optional bearer key, decimal completion price per thousand and optional listen port |
| ORBIT_CHANNEL, ORBIT_CHUNK_PRICE | Dedicated one-way XLM channel and expected decimal price per step |
| ORBIT_COMMITMENT_SECRET, ORBIT_COMMITMENT_PUBLIC, ORBIT_MPP_SECRET | Buyer commitment signing key, corresponding public Stellar address and server challenge secret |
| ORBIT_BUYER | Public buyer address for reconciliation or legacy settlement without a buyer key |
| PAY | Recipient for the standalone legacy probe only |
| ORBIT_SIMULATE | Set internally by the demo. Leave unset for Testnet |

Native XLM contract is `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`. Default Testnet USDC contract is `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`. USDC requires balances and trustlines.

For the shortest live path configure both account secrets, the provider allowlist, XLM asset and escrow address. Leave channel settings unset. This command uses a scripted backend and **spends Testnet funds** plus escrow network fees.

```sh
pnpm smoke run --task "Test Orbit" --budget 0.0000003 --json
```

For a separate provider, configure its recipient, asset, backend and price, then run `pnpm provider`. Use a backend that returns usage.completion_tokens. The proxy accepts model, messages and max_tokens at /v1/chat/completions. It charges requested completion capacity rounded up and records actual tokens separately. A backend failure or early stop can still incur the quoted cost. The CLI requests one token. Use the following in a second terminal.

```sh
pnpm orbit inspect http://127.0.0.1:4020/api
pnpm orbit pay http://127.0.0.1:4020/api --max-cost 0.0000001
pnpm orbit run --task "Review this brief" --budget 0.01 --json
pnpm orbit job show JOB_ID
pnpm orbit receipt LINE_ID
pnpm orbit stats
```

`JOB_ID` is the job identifier printed at the top of the `pay`, `run` or demo output. `LINE_ID` is the `id` field of an entry under `lines` in `pnpm orbit job show JOB_ID`; use that line identifier, not one of its transaction refs, for `receipt`, `settle` and `release`.

### Recover a pending x402 purchase

Orbit polls for about 30 seconds after a receipt. If the transfer is still missing, use the printed line ID with the same Testnet database and asset. For older receipts, set ORBIT_BUYER to the original buyer address or use the original signing configuration.

```sh
pnpm orbit settle LINE_ID
pnpm orbit release LINE_ID
pnpm orbit receipt LINE_ID
```

`orbit receipt` also reports which route paid the fee, the facilitator or the buyer, and the stroops it was charged; `orbit stats` sums the fees the buyer paid under `fees`. They are outside the budget caps.

Use `settle` even if the response was lost or malformed. Orbit saves the signed draft before sending it. Protect the SQLite file and backups because the signature can still be redeemed. The facilitator changes the transaction hash. Orbit finds the matching signed authorization, then verifies the submitted hash, payer, recipient, asset and amount. Repeating settlement is harmless. Recovery cannot restore lost output. While a signed draft is pending, the SDK refuses another `pay` on that job and prints both recovery commands. After settlement or release, a new purchase can spend again within the remaining budget. Each standalone `orbit pay` creates a new job, so rerunning it can charge you again. Recover the original line first.

Use `release` to give up an unpaid reservation. It settles confirmed payments instead. For new purchases, wait at least 30 seconds and until the authorization expires on chain. An early check leaves the line pending. Release requires complete RPC history covering the authorization window. Orbit skips failed transactions and checks for a later success. If only failed attempts match after expiry, `settle` points to `release`, which records the failed hash in the receipt reason. A failed attempt was verified on Testnet. The failed-then-successful retry was tested with a fake RPC. Older hash-only receipts can still settle but lack expiry evidence. For legacy lines with no proof, `pnpm orbit release LINE_ID --force` frees the budget even though the signature could still be redeemed. Check history first.

With the two Testnet account secrets, `pnpm exec tsx scripts/lost-response.ts` spends one real Testnet stroop through the facilitator. An in-process provider strips the response header to simulate loss. The script recovers the payment in a temporary in-memory ledger. Malformed responses and legacy force release are tested locally.

### Channel inference with a real model

The guided demo uses a scripted SSE backend so evaluation does not depend on model weights. For a real model, deploy a fresh [one-way channel](https://github.com/stellar-experimental/one-way-channel/tree/25dea1b303495a7a4184af7605bbb7671ff08da6) using the Stellar CLI. Build the channel package with `stellar contract build --package channel`. Use its channel.wasm with constructor arguments for native token, funded buyer, raw hex commitment public key, provider recipient, deposit in stroops and refund waiting period. Use a separate commitment keypair. The recorded channel is closed.

Configure ORBIT_CHANNEL on both sides. Include its ID in ORBIT_PROVIDERS. Set ORBIT_PAY_TO to the recipient, ORBIT_ASSET to native XLM, ORBIT_MODEL to the backend model name, ORBIT_PER_1K to 0.0001 and ORBIT_CHUNK_PRICE to 0.0000001 for one stroop per chunk. Set ORBIT_COMMITMENT_PUBLIC and ORBIT_COMMITMENT_SECRET to the separate commitment keypair and ORBIT_MPP_SECRET to a random challenge secret. Use a persistent ORBIT_DB. The local walkthrough runs both sides on one machine.

Start an OpenAI-compatible backend with streaming chat completions. On Apple silicon with MLX installed, the first `mlx_lm.server` run downloads about 1.5 GB of Qwen3-0.6B weights unless already cached.

```sh
mlx_lm.server --model Qwen/Qwen3-0.6B --chat-template-args '{"enable_thinking":false}'
```

In another terminal, with the settings above exported, run the live demo. This spends Testnet XLM. Substitute your Ollama, MLX or vLLM base URL and model name as needed. Only MLX was tested as a real model server; a scripted SSE backend was used for monitor verification.

```sh
scripts/demo.sh http://127.0.0.1:8080/v1 "Count to ten" 0.0000004
pnpm close
pnpm orbit channels
pnpm orbit reconcile
```

The script starts and stops Orbit’s provider. Stop the model separately. To run manually, use `pnpm orbit serve --backend http://127.0.0.1:8080/v1` and `pnpm orbit infer --task "Count to ten" --budget 0.0000004` in separate terminals. While serving, the recipient watcher follows channel close events and automatically submits the latest cumulative voucher. Startup retries initial watcher state reads up to ten times, fifteen seconds apart, and does not open paid routes until the watcher is initialized; exhausted retries fail startup. Close submissions use the same retry count. ORBIT_PROVIDER_SECRET is therefore required whenever ORBIT_CHANNEL is set. Stop serving before manually closing with `pnpm close`. If the buyer has invoked close-start, keep serving until the automatic close is confirmed. Use a fresh channel after close.

If a close lands but confirmation is lost, the next automatic or manual `pnpm close` attempt reads channel state and scans Testnet channel events for the final close payout. A verified payout restores the income entry and close receipt in one idempotent SQLite transaction. This recovery needs the local cumulative voucher record and, when no confirmed close hash was stored, RPC event history that still covers the close.

One SSE stream carries text to stderr. Each additional delta needs a separate signed MPP request. Only the aggregate close settles on chain. The job budget caps max_tokens at the number of affordable chunks, up to 4096. The first voucher pays for startup even on empty output. Voucher line tokens count nonempty deltas. Compare chunks and completionTokens in the job summary. Token grouping can vary, and a backend without usage returns a null count. The backend must accept stream_options.include_usage and end with [DONE].

### Close or reclaim a channel

These buyer commands administer the channel named in ORBIT_CHANNEL, or the supplied channel ID. ORBIT_SECRET_KEY must belong to the channel funder.

```sh
pnpm orbit close-start [CHANNEL]
pnpm orbit reclaim [CHANNEL]
```

`close-start` invokes the contract’s waiting period. It moves no tokens and, once a deadline is already visible, exits without another transaction. `reclaim` invokes `refund` after the deadline and returns every remaining unit to the buyer. Before the deadline it exits with the deadline and remaining ledgers. Reclaim is a last resort because it removes unsettled funds that the recipient might otherwise claim; a live recipient watcher is the protection against that outcome. Both commands record submitted or successful transaction refs in the local ledger. Testnet only.

### Inspect and reproduce settlement

`pnpm orbit channels` reads configured and locally recorded channels, including closed channels and channels known only from a close-start or reclaim administration record. Balances and withdrawals are atomic units. A warning appears once a funded channel has a reclaim deadline. Run this periodically: the recipient watcher exists only inside a live `pnpm orbit serve` process. There is no hosted background watcher.

`pnpm orbit reconcile` checks all local spending lines and income against RPC. Use ORBIT_BUYER or the buyer signing key, ORBIT_PAY_TO for income and ORBIT_ESCROW for hires. Missing evidence, pending reservations, simulated entries and unsettled channel totals are reported for investigation. No balances are changed. Check chain history before retrying.

To reproduce a missed delivery, use the Testnet XLM settings above with a fresh ORBIT_DB and the current ORBIT_ESCROW. Run `pnpm exec tsx scripts/missed-delivery.ts`. It locks one stroop, skips delivery and waits for the ledger to reach the 60-second deadline. It prints both transaction hashes and verifies the refund. Network fees apply.

For USDC, create trustlines for both accounts to the issuer returned by the Testnet token contract’s name method. Verify the derived asset contract ID. The [recorded swap](docs/progress.md#usdc-on-testnet) used a direct strict-receive path from native XLM. Check current liquidity and bound the send amount. With a separate USDC ledger, funded buyer and channel unset, run the smoke command above. To reproduce the review refund, run `pnpm exec tsx scripts/review-timeout.ts`. It locks one atomic unit, delivers scripted work and waits for the review deadline before submitting a refund. Network fees apply.

## SDK and tests

From TypeScript in this workspace with tsx, use the same configuration as the CLI.

```ts
import { Orbit } from "./packages/sdk/index.ts"
import { parse } from "./packages/schemas/index.ts"

const orbit = new Orbit()
const job = await orbit.run("Review this brief", parse("0.01"))
console.log(job.lines)
```

```sh
pnpm check
pnpm lint
pnpm test
rustup target add wasm32v1-none
cargo test --locked -j1
CARGO_BUILD_JOBS=1 stellar contract build
```

Tested with Rust 1.100 and Stellar CLI 30.1. See [architecture](docs/architecture.md), [decisions](docs/decisions/) and [progress](docs/progress.md) for recovery limitations, trust boundaries and transaction hashes.

See the [two-terminal demo script](docs/demo-script.md). Orbit is distributed under the [MIT License](LICENSE).
