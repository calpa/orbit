# How to verify Orbit independently

This guide lists the checks a judge, auditor or operator can run, from cheap local gates to on-chain
checks and third-party verifiers. Commands assume Node 24, pnpm 12.29 and a clean checkout; no step
needs Orbit's private keys.

## 1. Local gates

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm verify:ts      # tsc, Biome, Vitest, local secret audit: no network, no Rust
pnpm verify         # full gate: adds the locked Rust tests and the read-only Testnet verifier
pnpm demo           # keyless, fully simulated demo; local accounting, not chain evidence
```

`pnpm verify` needs Rust with the `wasm32v1-none` target and network access to the Soroban RPC, signs
nothing, and takes about two and a half minutes. Without Rust, `pnpm verify:ts` covers everything
except the Rust contract tests and the Testnet re-check.

`scripts/verify.ts` reads every 64-character hash in `docs/progress.md` and requires each one to be in
`scripts/transfers.ts` with its exact expected token transfers. The public Soroban RPC keeps about
seven days of history (120,960 ledgers in December 2026): older hashes print `OUTSIDE_RETENTION` and
are skipped, while every hash inside the window must have exact transfers (an empty list means no
token transfer) and the deliberate-failure transaction must still be `FAILED`.

## 2. On-chain evidence

- Guided Testnet run of 2026-12-23 (XLM): seven transactions, fees and contract
  `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`; listed in the README evidence table and
  at https://orbit.calpa.me/evidence.
- Enterprise upgrade run ([fill date: USDC guided run with on-chain SpendPolicy and PolicyVault]):
  [fill table summary and links; every hash is also a key in `scripts/transfers.ts` and appears in
  `docs/progress.md`].
- `pnpm witness --json` reads the public stellar.expert API for each configured contract
  (`ORBIT_ESCROW`, `ORBIT_SPEND_POLICY`, `ORBIT_POLICY_VAULT`, `ORBIT_ZK_VERIFIER`) and prints creator,
  wasm hash, invocations, events and errors plus the explorer URL. Testnet endpoints are free and
  keyless (anonymous limit 30 requests/minute); the testnet transaction endpoint
  `/explorer/testnet/tx/<hash>` is also keyless. This is an independent second index, not the
  authoritative verifier.
- Key-bound Wasm hash check (keyless):

  ```sh
  stellar contract fetch --id <CONTRACT_ID> --rpc-url https://soroban-testnet.stellar.org \
    --network-passphrase "Test SDF Network ; September 2015" --out-file contract.wasm
  shasum -a 256 contract.wasm
  ```

  The SHA-256 must equal the `wasm` field from stellar.expert and the `wasm_hash` reported by the
  Soroban Verifier preflight.

## 3. Contract source and build verification

Orbit builds were made with `stellar-cli 30.1.0` (`cliver 30.1.0#91ab0ef3...`) and Rust 1.100.1
(`rsver 1.100.1`). The deployed escrow Wasm records only `cliver` and `rsver`; it was deployed before
SEP-58 metadata was added, and the verifier classifies it as `cli-legacy` (a composed, upstream-pinned
build environment rather than an official trusted image). A staging submission of the 2026-12-23
archive was queued and rebuilt a different byte count (`rebuilt 54ff8cdf...` vs deployed `ed8aaf13...`,
original 17,097 vs 17,193 bytes), so no source-verification record exists for that Wasm. The local
build from the same workspace reproduces the deployed hash exactly:

```sh
rustup target add wasm32v1-none
stellar contract build --package task-escrow
shasum -a 256 target/wasm32v1-none/release/task_escrow.wasm
# ed8aaf1307fc8887a671a2e18465729efcda32aaafaa4fec9096fe093b6ca2e6
```

[fill after the enterprise build: whether new contracts were built with SEP-58 metadata (`bldimg` =
`docker.io/stellar/stellar-cli@sha256:e52b73bd1ddd4509663ce0ce9f962801361076af62e6a474dab2f271f49c6ca5`,
`source_sha256`, `source_uri`, `bldopt`), archive asset URL and sha256, Soroban Verifier production
submission (https://sv.blocksmith.co) job id/status, `recipe_source`, `image_trust_level`, report URL
and sha256, or the exact reason no verified record was published.]

Useful commands from the SEP-58 recipe:

```sh
stellar contract info meta --wasm <file.wasm>     # inspect embedded cliver/rsver/source_* metadata
stellar contract build archive -o orbit-src.tar.gz # clean tree only; prints source_sha256
```

Note: SCVS report records are written to Irys and cannot be withdrawn; the staging and production
services are separate verifiers. Always run a dry submission on staging first and publish only after
the rebuild matches.

OpenZeppelin: `policy-vault` pins `stellar-access = "=0.8.0"` and
`stellar-contract-utils = "=0.8.0"` (see `Cargo.lock`); the library's audit PDFs and commit ranges
live in https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits. That audit covers the
library, not Orbit's application code.

CoinFabrik Scout (`cargo-scout-audit`): [fill: command and findings, or note that both 0.3.19 and
0.3.17 failed to install locally because their `dylint-link` build pins rustc 1.92.0-nightly while
`cargo-platform 0.3.5` requires Rust 1.97; static analysis was not run].

## 4. Audit bundle (hash chain)

```sh
pnpm audit:export --out audit.json       # or: pnpm orbit audit-export --out audit.json
pnpm audit:export --verify audit.json    # recomputes the SHA-256 chain; exit 1 on any tamper
```

The bundle contains canonical JSON entries for jobs, lines, proof events, income and policy checks,
each with `prev` and `hash` (`sha256(prev + "\n" + canonical({seq,type,id,data}))`). The `head` is the
last entry hash (or a deterministic empty-ledger head). Edits, deletions, reordering and head changes
are rejected by `verifyAudit`. Bearer authorization drafts (`submissions`) are excluded by design.

On-chain anchor: `pnpm orbit audit-export --anchor` submits a Stellar transaction whose memo carries
the first 28 hex characters of the head (ManageData value carries the full 64-character head) and
records the transaction hash in the bundle. `verifyAuditAnchor` fetches the transaction and compares
the memo with the bundle head. [fill: anchor tx hash for the evidence ledger.]

## 5. Zero-knowledge spend attestation (Noir UltraHonk)

[fill after ZK work: circuit statement, public/private inputs, Nargo/bb versions, proof artifact
hashes, verifier contract id, proof transaction hash, reproduction commands, and the non-ZK flavour
caveat (witness is not hidden).]

## 6. MCP server

```sh
pnpm -s mcp    # stdio MCP server; see docs/mcp.md for client config and tools
```

Typed tools (`orbit_stats`, `orbit_policy`, `orbit_pay`, `orbit_infer`, `orbit_run`,
`orbit_receipt`, `orbit_audit_export`, `orbit_audit_verify`) call the same SDK and ledger policy
enforcement. The server has no arbitrary shell tool and never prints secrets.

## 7. What cannot be verified here

- Orbit's own contracts and client have not received a third-party audit; the upstream one-way
  channel contract is unaudited. A source-verification verdict would not be an audit either.
- Testnet only; no Mainnet deployment or production custody model exists.
- Guided Testnet demo service output is scripted; keys, payments, vouchers, contracts and closes are
  real Testnet actions. `pnpm demo` is fully simulated.
- The public Soroban RPC retention window means older historical hashes can only be checked on
  Horizon (https://horizon-testnet.stellar.org) and stellar.expert.
