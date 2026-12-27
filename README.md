# 🛰️ Orbit

[![Tests: 211 Vitest](https://img.shields.io/badge/tests-211%20Vitest-6E9F18?logo=vitest&logoColor=white)](tests)
[![Rust: 13 tests](https://img.shields.io/badge/Rust-13%20tests-B7410E?logo=rust&logoColor=white)](contracts)
[![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-7D00FF?logo=stellar&logoColor=white)](https://stellar.expert/explorer/testnet/contract/CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF)
[![CI: Luxor](https://img.shields.io/badge/CI-Luxor-0ea5e9)](.luxor/workflows/ci.yml)

Orbit is an open-source CLI and TypeScript SDK for autonomous agents on Stellar. An operator sets the
spending caps; the agent buys inference, paid API calls and specialist work through x402, MPP payment
channels or Soroban escrow, and every purchase leaves a receipt anyone can verify.

**Enterprise upgrade (2026-12-27):** on-chain SpendPolicy authorization before every payment, an
OpenZeppelin-based PolicyVault for custody, a USDC guided path, an MCP server, tamper-evident audit
exports anchored on Testnet, stellar.expert independent witness checks and a Noir UltraHonk ZK
attestation verifier — all live on public Stellar Testnet.

## Why Orbit

- **Reserve before signing.** Pending obligations count against per-transaction caps, the UTC day,
  the provider allowlist and emergency stop before any payment signature is created.
- **On-chain policy.** When `ORBIT_SPEND_POLICY` is set, x402 payments, vouchers and escrow hires call
  `SpendPolicy.authorize(owner, provider, amount, day)` first, wait for `SUCCESS`, and record the
  policy transaction hash in the ledger.
- **Custody that survives a compromised agent key.** `PolicyVault` holds SEP-41 funds. The owner key
  controls policy, pause, operator rotation and withdrawal; the operator hot key can only pay
  allowlisted providers inside per-transaction and UTC-day caps.
- **Independent receipts.** `pnpm verify` re-checks every recorded Testnet hash without signing
  keys, matching exact transfer events inside the Soroban RPC window and asking Horizon for aged-out
  hashes (a missing or failed hash fails the script). `pnpm witness` reads stellar.expert.

## What is real, what is not

| Item | Status |
|---|---|
| Testnet contracts | `task-escrow` (`CDJXXCUO…EWBF`), `spend-policy` (`CAVRDZJT…KB7`) and `policy-vault` (`CDBKZJFT…XICV`) deployed and exercised on public Testnet; `policy-vault` is built on vendored OpenZeppelin Stellar Contracts v0.8.0 (`Ownable` + `Pausable`). |
| USDC path | `pnpm setup:testnet --asset usdc` adds USDC trustlines, funds the buyer through a classic DEX path payment and runs the demo in USDC. Live 2026-12-27 run recorded in [docs/progress.md](docs/progress.md). |
| On-chain SpendPolicy | Wired into the TypeScript payment path; the 2026-12-27 USDC run recorded 7 confirmed `authorize` calls. Testnet only; the owner key signs each authorization. |
| Audit export | Deterministic canonical JSON hash chain with excluding submission drafts; the 2026-12-27 ledger (28 entries) is anchored on Testnet in ManageData tx `97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea` and `--verify --anchor` returned `ok: true`. |
| MCP server | `pnpm mcp` exposes 8 typed tools over stdio through the same SDK and ledger policy. Paid calls were exercised with mocked tests, not a live paid MCP session. |
| Noir UltraHonk | Verifier `CDR6N6E5…HCHHIC` deployed with UltraKeccakZKFlavor (flavour 1) accepted a proof in `0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d`. The sample proves four synthetic receipts only; no settlement or completeness proof. See [docs/zk.md](docs/zk.md). |
| Guided output | Inference text, word-count API response and specialist review are scripted; keys, x402 settlement, Soroban calls, vouchers and channel closes are real Testnet actions. `pnpm demo` is fully simulated. |
| Real model | Historical local MLX `Qwen/Qwen3-0.6B` stream only; `--backend URL` is wired but no model quality is claimed. |
| Source verification | No SEP-58 archive or Soroban Verifier production record has been published for Orbit's contracts; staging submissions of the older escrow archive mismatched. Scout static analysis could not be installed (upstream rustc pin mismatch) and is not claimed clean. |
| Audits | No third-party audit of Orbit's own contracts; the upstream one-way channel is unaudited; the OpenZeppelin compatibility build is not independently audited. |
| CI | Luxor CI at `.luxor/workflows/ci.yml` (install, check, lint, Vitest, Rust tests). GitHub Actions was removed. |

## How to run

| Path | Command | What it does |
|---|---|---|
| Keyless simulation | `pnpm demo` | Local ledger, budgets and receipts; no keys or network after install. |
| Guided Testnet (USDC) | `pnpm setup:testnet --asset usdc` then `pnpm demo:testnet` | Fresh Friendbot keys, USDC trustlines and DEX path payment, channel, SpendPolicy initialization, real x402 + escrow + vouchers + close. |
| Guided Testnet (XLM) | `pnpm setup:testnet` then `pnpm demo:testnet` | Same flow defaulting to native XLM. |
| TypeScript gate | `pnpm verify:ts` | Typecheck, Biome, Vitest and local secret audit; no Rust or network. |
| Full gate | `pnpm verify` | Adds locked Rust tests and the read-only Testnet evidence verifier. Takes about two and a half minutes. |
| Inspect and export | `pnpm witness`, `pnpm audit:export --out audit.json`, `pnpm mcp` | stellar.expert witness, hash-chained audit bundle and stdio MCP server. See [docs/mcp.md](docs/mcp.md) and [docs/audit-export.md](docs/audit-export.md). |

**Prerequisites** (tested 2026-12-27): Node.js 24.x (24.24.0), pnpm 12.29.0 via Corepack, Rust/Cargo
1.100.1 with `wasm32v1-none`, and Stellar CLI 30.1.0 for the live path and full `verify`. Nargo 1.0.0
and bb 6.1.0 are only needed to rebuild the ZK proof (see [docs/zk.md](docs/zk.md)).

`pnpm setup:testnet` writes `~/.config/orbit/testnet.env` by default and prints the next command. No
secret is typed or printed; the guided path uses throwaway Friendnet keys only. Never put real or
Mainnet keys in that file. `ORBIT_SPEND_POLICY` turns on on-chain authorization; `--no-policy` skips
the SpendPolicy deployment for older Testnet runs.

Setup also deploys a probe channel, from the same contract, holding 2 stroops with a throwaway key,
and reads the close fee on it: the RPC that simulates a close reads the commitment's signature, and
the payment channel's own key signs nothing until a voucher is paid. The probe deployment is covered
by tests only and has not yet been run on Testnet.

## Evidence

Enterprise run of 2026-12-27 (USDC, on-chain SpendPolicy, PolicyVault, audit anchor, Noir): 27 new
public Testnet transactions; full list with roles in [docs/progress.md](docs/progress.md) and the
interactive page at https://orbit.calpa.me/evidence.

| Step | Transaction | Result |
|---|---|---|
| USDC path payment | [`87a782c8…ab88`](https://stellar.expert/explorer/testnet/tx/87a782c85613a8d5d0b5c62632792649d75fe477f0f622d4d77c75cdecf5ab88) | Buyer funded with 10,000 base units (0.001 USDC) through the DEX |
| SpendPolicy initialize | [`180b38e8…8540`](https://stellar.expert/explorer/testnet/tx/180b38e85d67fc00eaf758ab155c5bc438071b984fc5e326ce1e75c287e08540) | Caps 10 / 100 base units, provider + channel allowlist |
| Policy authorize · x402 inference | [`21690861…2529`](https://stellar.expert/explorer/testnet/tx/2169086189be4ac765b2be6e9d0e167f70d51a6863650cb4ac3e9f837be42529) | 1 base unit authorized on chain |
| x402 inference | [`fcffa282…48ef`](https://stellar.expert/explorer/testnet/tx/fcffa282ae8afa53c509e6d3574cac2aa408eba19ce1166783293dba27a248ef) | 1 base unit buyer → provider |
| Escrow fund | [`797e9209…11a7`](https://stellar.expert/explorer/testnet/tx/797e92096ce40c0ba26db575a07171c72b8bde26cbc4d29d159973f2180111a7) | 1 base unit buyer → escrow |
| Escrow accept | [`7587eb61…65e3`](https://stellar.expert/explorer/testnet/tx/7587eb616296d59a8c54517e49ae67465aac71473a0f1abe963fb18f41e465e3) | 1 base unit escrow → provider |
| Channel close | [`2c25ee8d…f3dc`](https://stellar.expert/explorer/testnet/tx/2c25ee8dd7d176cfe531653b5661029ff153043e2b91d7069b78e084a817f3dc) | 4 base units to provider, 96 base units to buyer |
| PolicyVault deposit | [`6ed551cb…3afa`](https://stellar.expert/explorer/testnet/tx/6ed551cbcbd6cb4315c293ffcb01a5a653ebb4f5c615b02af765542433913afa) | 5,000 base units (0.0005 USDC) into vault `CDBKZJFT…XICV` |
| PolicyVault operator pay | [`27ac61b3…28dc`](https://stellar.expert/explorer/testnet/tx/27ac61b37ff1cf4015ef6e863d081e4bd11265343dd0064ee5601c63e72a28dc) | 100 base units to an allowlisted provider |
| PolicyVault owner withdraw | [`0cdaf0fb…b848`](https://stellar.expert/explorer/testnet/tx/0cdaf0fb23af52b789e0c5ae4470a76080004dbe48d51abbbbfeb4759701b848) | 4,900 base units back to owner |
| Audit anchor | [`97ff2e35…68ea`](https://stellar.expert/explorer/testnet/tx/97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea) | 28-entry audit head anchored in ManageData |
| Noir verify_proof | [`0d595a23…240d`](https://stellar.expert/explorer/testnet/tx/0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d) | UltraHonk ZK proof accepted |

USDC amounts in the table are atomic base units (7 decimals: 1 base unit = 0.0000001 USDC).

Contracts: `task-escrow` `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF` (deploy
`9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777`), `spend-policy`
`CAVRDZJTQAUX3QYKPLQG44XUSRIC4TGKFBDCFC5NRG4W75FNA2SU2KB7`, `policy-vault`
`CDBKZJFTFIMGPT7QHKFV672ZLCV3DYQXOM3ITTIZMR3I2XYHAJ2UXICV`, `Noir verifier`
`CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC`. The earlier 2026-12-23 XLM guided
run (seven transactions) is preserved in [docs/progress.md](docs/progress.md) and on the evidence
page.

`pnpm verify` on the integrated branch passed TypeScript, Biome (73 files), 211 Vitest tests in 21
files, 13 locked Rust tests and the local secret audit, then ran the read-only Testnet verifier
(exit 0): **59** successful transactions inside the Soroban RPC retention window verified against
their recorded transfers (**43 of 43** transfers matched), **13** outside plain transfers matched on
Horizon, **40** outside tied to Orbit by their envelope, **2** outside unmatched, and the expected
failure confirmed failed on Horizon (not re-checked). Zero-signing-key verification details,
including aged-out Horizon checks and the audit export verifier, are in
[docs/verification.md](docs/verification.md) and the full log in
[docs/progress.md](docs/progress.md#enterprise-upgrade-usdc-on-chain-spendpolicy-policyvault-audit-anchor-and-noir).

## How it works

Orbit has three Stellar payment rails behind one budgeted loop:

- **x402** (`exact` scheme on Stellar) for inference and metered API calls.
- **MPP one-way payment channel** for streaming cumulative vouchers settled in one close.
- **Soroban task escrow** for hire → deliver → accept/refund.

The local SQLite ledger reserves pending principal against caps before any signature; settlements
are idempotent and keyed by unique proof references. An optional on-chain SpendPolicy check runs
before each payment signature. The separate PolicyVault contract custodies funds under
owner-controlled policy; it is not wired into the client's payment path.
Details, failure boundaries and decision records are in [docs/architecture.md](docs/architecture.md)
and [docs/decisions/](docs/decisions/) (ADRs 001–014). Security and non-claims are in
[docs/security.md](docs/security.md).

## Repository map

| Path | Contents |
|---|---|
| `apps/` | CLI (`orbit`, `policy`, `stats`, `reconcile`, `report`, `doctor`, `services`, `audit-export`), provider, specialist, demo. |
| `packages/` | `sdk/` (Orbit client, audit, witness, audit-export), `rails/` (x402, channel, escrow, policy), `core/` (SQLite ledger v5), `schemas/`, `setup/`, `mcp/`. |
| `contracts/` | `task-escrow`, `spend-policy`, `policy-vault` (vendored OpenZeppelin v0.8.0 compatibility build under `vendor/`). |
| `zk/` | Noir policy-attestation circuit, pinned UltraHonk artifacts, Testnet evidence and check scripts. |
| `scripts/`, `tests/`, `examples/` | setup/demo Testnet, verify + verify-window, transfers evidence, witness, audit export, secret scan; 21 Vitest files (211 tests); budgeted agent example. |
| `site/` | Vue 3 + Vite evidence site deployed as Cloudflare Worker `orbit-site` at https://orbit.calpa.me. |
| `docs/` | Architecture, security, verification, ZK, MCP, audit export, decisions (001–014), progress build log, submission and judge pack. |

## Judging rubric — where to look

| Criterion | Evidence | Details |
|---|---|---|
| **Working product (30)** | Keyless `pnpm demo`, guided `pnpm setup:testnet --asset usdc` + `pnpm demo:testnet`, and `pnpm verify`; 211 Vitest + 13 Rust tests; live USDC / PolicyVault / ZK evidence | [judging-notes §1](docs/judge-pack/judging-notes.md) |
| **Trust and controls (25)** | On-chain SpendPolicy, OpenZeppelin-based PolicyVault, tamper-evident audit export anchored on Testnet, independent stellar.expert witness, Noir UltraHonk verifier | [docs/security.md](docs/security.md), [docs/verification.md](docs/verification.md) |
| **Code quality (20)** | Strict TypeScript, Biome, 211 Vitest tests in 21 files, 13 Rust tests, 14 ADRs, idempotent ledger, read-only verifier | [judging-notes §4](docs/judge-pack/judging-notes.md) |
| **Honesty and limits (15)** | Explicit non-claims: no third-party audit, no published SCVS record, Scout not run, ZK sample synthetic, shared ECDSA test keys, no Mainnet | [README §What is real](#what-is-real-what-is-not), [docs/security.md](docs/security.md) |
| **Reproducibility (10)** | `pnpm verify` without signing keys; recorded runs and fees in `docs/progress.md`; `node zk/scripts/check-testnet.ts`; `pnpm audit:export --verify` | [docs/verification.md](docs/verification.md) |

## Known limits

- **Testnet only** — no Mainnet deployment, production custody model or SLOs.
- **No third-party audit** of Orbit's own contracts; the upstream one-way channel is unaudited; the
  OpenZeppelin compatibility build is not independently audited.
- **Source verification** — no SEP-58 metadata archive or Soroban Verifier verified record has been
  published; staging rebuilds of the older escrow archive mismatched. Scout static analysis was not run.
- **ZK sample** — proves four synthetic receipts only; no settlement, ledger completeness or deployed
  SpendPolicy state proof.
- **Storage TTL** — none of the Orbit contracts extends entry TTL; untouched Testnet entries may need
  restoration.
- **RPC retention** — the public Soroban RPC keeps about seven days of history. Older hashes are
  checked on Horizon and stellar.expert; `scripts/verify-window.ts` fails on a missing or failed hash.
- **Scripted guided output** — inference/API/specialist outputs are scripted; only keys, payments,
  contracts and closes are live Testnet actions.

## License

MIT. Built for Stellar Hacks: Full Orbit (2026).
