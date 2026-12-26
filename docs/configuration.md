# Configuration and environment variables

Names and meanings only — no secret values are stored in this repository. `.env.example` lists the
common variable names with empty values.

## What the guided path writes

`pnpm setup:testnet` generates throwaway keys and funds the Testnet accounts through Friendbot.
By default it deploys a pinned one-way channel and a fresh SpendPolicy contract. It writes the
configuration to **one mode-0600 file outside the checkout** (`~/.config/orbit/testnet.env` by
default). The following variables are generated automatically.

`ORBIT_SECRET_KEY`, `ORBIT_PROVIDER_SECRET`, `ORBIT_PROVIDERS`, `ORBIT_ASSET`, `ORBIT_ESCROW`,
`ORBIT_PAY_TO`, `ORBIT_TX_CAP`, `ORBIT_DAY_CAP`, `ORBIT_HIRE_PRICE`, `ORBIT_MODEL`, `ORBIT_PER_1K`,
`ORBIT_DB`, `ORBIT_CHANNEL_MAX_FEE_STROOPS` and `ORBIT_SPEND_POLICY` (unless disabled).
When a channel is deployed, the file also includes `ORBIT_CHANNEL`, `ORBIT_CHUNK_PRICE`,
`ORBIT_COMMITMENT_SECRET`, `ORBIT_COMMITMENT_PUBLIC` and `ORBIT_MPP_SECRET`.

Never put real or Mainnet keys in that file. `pnpm demo:testnet --env PATH` selects another generated
file.

### setup:testnet flags

`--output PATH`, `--db PATH`, `--no-channel`, `--channel-max-fee STROOPS`, `--deposit ATOMIC_UNITS`,
`--waiting-period LEDGERS`, `--force`. Each fresh buyer gets an isolated SQLite ledger by default,
so repeated rehearsals do not mix caps, vouchers or receipts.

- `--asset xlm|usdc` selects the payment and channel token. XLM is the default. USDC setup adds
  buyer and provider trustlines and buys 0.001 Testnet USDC for the buyer with at most 0.01 XLM.
  Setup stops if either trustline or the DEX path payment fails. The channel deposit defaults to
  100 atomic units of the selected token. Network fees are always in XLM.
- `--no-policy` skips building, deploying and initializing SpendPolicy. By default, setup initializes
  it with the buyer as owner, the generated caps, and the provider and any deployed channel as
  allowed addresses. Changing the local variables later does not update the contract.

The USDC setup and SpendPolicy flows ran end to end on public Testnet on 2026-12-27; the run and its
transaction hashes are in [progress.md](progress.md). DEX liquidity and price on the public pool can change.

## Policy variables (set by the operator)

| Variable | Meaning / default |
|---|---|
| `ORBIT_TX_CAP` | Per-item principal cap in decimal token units (default `0.1`); guided setup writes `0.000001`. |
| `ORBIT_DAY_CAP` | UTC daily principal cap in decimal token units (default `1`); guided setup writes `0.00001`. |
| `ORBIT_SPEND_POLICY` | Optional SpendPolicy contract ID. When set, the SDK requires confirmed Testnet authorization for each live payment line after local checks. Simulated payments use local checks only. |
| `ORBIT_STOP` | Emergency stop when set to `1`. |
| `ORBIT_PROVIDERS` | Comma-separated allowed payment addresses and channel IDs. Empty denies all. |
| `ORBIT_DB` | SQLite ledger path (CLI default `orbit.sqlite`). Guided setup defaults to a fresh per-buyer database at `$XDG_STATE_HOME/orbit/<buyer>.sqlite` (i.e. `~/.local/state/orbit/<buyer>.sqlite`), outside the checkout. |

Caps cover purchase principal only. The SDK authorizes the quoted payee for x402, the channel for
each voucher and the provider for escrow. The SDK supplies the UTC day as `YYYYMMDD`. These are
separate transactions, so a confirmed authorization consumes daily capacity even if the payment later
fails. A timed-out authorization may still land. Receipts keep confirmed policy references separate
from transfer proofs. Buyer-paid x402 fees appear in `stats`. Policy transaction fees are additional.

`orbit policy` simulates the two read-only views using an existing Testnet account from `ORBIT_BUYER`
or the public address derived from `ORBIT_SECRET_KEY`. It returns caps and spend in atomic units as
strings, with `daily` set to `null` before the first authorization.

## Full reference

| Variable | Meaning / default |
|---|---|
| `ORBIT_SECRET_KEY` | Buyer signing key; administers the buyer's channel. Generated throwaway key in guided setup. |
| `ORBIT_PROVIDER_SECRET` | Provider/specialist signing key; closes the voucher channel. Generated throwaway key in guided setup. |
| `ORBIT_ASSET` | Token contract. Guided setup defaults to native XLM `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`; Testnet USDC is `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`. |
| `ORBIT_ESCROW` | Deployed task-escrow contract; guided setup writes `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`. |
| `ORBIT_RPC_URL` | Testnet RPC endpoint; blank falls back to the SDF Testnet default. A file-provided value is honored. |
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
| `ORBIT_CHANNEL` | Dedicated one-way channel contract ID for the selected asset. |
| `ORBIT_CHUNK_PRICE` | Expected decimal price per streamed step (guided `0.0000001`). |
| `ORBIT_COMMITMENT_SECRET` / `ORBIT_COMMITMENT_PUBLIC` | Buyer commitment signing keypair for MPP vouchers; public address is derived from the secret. Generated throwaway pair in guided setup. |
| `ORBIT_MPP_SECRET` | Server challenge secret for MPP. Generated random value in guided setup. |
| `ORBIT_CHANNEL_MAX_FEE_STROOPS` | Channel close fee ceiling in stroops. Unset or `0` uses the pinned MPP build default `10,000,000`; guided setup writes `50,000,000`. |
| `ORBIT_BUYER` | Public buyer address for policy queries, reconciliation or legacy settlement without a buyer key. |
| `ORBIT_POLICY_VAULT`, `ORBIT_ZK_VERIFIER` | Optional contract IDs that `pnpm witness` adds to its stellar.expert report. |
| `PAY` | Recipient for the standalone legacy probe only. |
| `ORBIT_SIMULATE` | Internal demo flag; leave unset for Testnet (setup and demo refuse simulation mode for the live path). |

For architecture and failure boundaries see [architecture.md](architecture.md) and
[decisions/](decisions/).
