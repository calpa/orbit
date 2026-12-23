## How to run

**Prerequisites (versions checked on 2026-12-23):**

- Node.js 24.x, tested with **Node 24.24.0** (`package.json` `engines.node: "24.x"`).
- pnpm **12.29.0** via Corepack (`package.json` `packageManager: "pnpm@12.29.0"`).
- Git and network access to Stellar Testnet (Friendbot, Horizon, Soroban RPC) for the live path;
  network access is also needed for the first install.
- Stable Rust/Cargo, tested with **1.100.1**, and the `wasm32v1-none` target (`rustup target add
  wasm32v1-none`). Needed by `pnpm verify` (locked Rust test) and by `setup:testnet` (channel build).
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
- `pnpm verify`: runs `pnpm check` (TypeScript), `pnpm lint` (Biome), `pnpm test` (Vitest; 134 tests
  in 10 files at this commit), `cargo test --locked -j1` (Rust escrow lifecycle), then
  `tsx scripts/verify.ts`. The independent verifier queries Testnet RPC without signing keys, prints
  `Verified expected failure
  c7eb5a4b210b0bc3bb1113057f7a0dee6441be1d8f7475c6bcdbc5b755f448a1`, prints `SUCCESS <hash>` per
  transaction, and ends with `<N> successful transactions verified plus one expected failure, <M>
  of <T> transfers matched` (80 and 72 of 72 at this commit). Historical evidence can become
  unavailable if Testnet RPC retention drops it.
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
  stats|channels|reconcile`). The default run spends 3 stroops of principal (inference, API, escrow)
  plus the channel close and network fees; the 2026-12-23 run exited 0 in 47 seconds.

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
commands. It takes about 2.3 seconds in the recorded clean-archive rehearsal (installation 1.591 s
reusing a local store, `pnpm verify` 126.114 s; not a cold-network download measurement).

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
or real model, see the detailed configuration in `docs/architecture.md`, `docs/decisions/` and
`docs/progress.md`.
