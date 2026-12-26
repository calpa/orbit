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

`pnpm verify` needs the Rust toolchain and network access to the Soroban RPC; the `wasm32v1-none` target is
needed only to rebuild a contract. It signs nothing and takes about two and a half minutes. Without Rust,
`pnpm verify:ts` covers everything except the Rust contract tests and the Testnet re-check.

`scripts/verify.ts` reads every 64-character hash in `docs/progress.md` and requires each one, apart from the expected-failure transaction, to be in
`scripts/transfers.ts` with its exact expected token transfers. The public Soroban RPC keeps about
seven days of history (120,960 ledgers in December 2026). Every hash inside the window must have
exact transfers (an empty list means no token transfer), and the deliberate-failure transaction must
still be `FAILED`. For an aged-out hash, `scripts/verify-window.ts` asks Horizon: a hash that was
never on chain (404) or a failed transaction fails the script. What the envelope proves is reported per
hash as a matched transfer, a call to an Orbit contract, a recorded WASM upload/deployment, or
unmatched, and the summary counts those apart. On 2026-12-27 `pnpm verify` exited 0: 59 successful
transactions inside the window verified against their recorded transfers (43 of 43 matched), 13
outside plain transfers matched on Horizon, 40 outside tied to Orbit by their envelope, 2 outside
unmatched, and the expected failure confirmed failed on Horizon (not re-checked).

## 2. On-chain evidence

- Guided Testnet run of 2026-12-23 (XLM): seven transactions, fees and contract
  `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`; listed in the README evidence table and
  at https://orbit.calpa.me/evidence.
- Enterprise upgrade run of 2026-12-27 (USDC): 27 transactions covering the DEX path payment, a fresh
  channel (`CCHEGZIFHWRF5SUSU2U55XMUVUZXVGJMHZBRTNUFFJYBLFCA5KIPJ5GN`), the on-chain SpendPolicy
  (`CAVRDZJTQAUX3QYKPLQG44XUSRIC4TGKFBDCFC5NRG4W75FNA2SU2KB7`), a real x402 + escrow + voucher demo
  with 7 policy `authorize` calls, the OpenZeppelin PolicyVault
  (`CDBKZJFTFIMGPT7QHKFV672ZLCV3DYQXOM3ITTIZMR3I2XYHAJ2UXICV`) deposit / set_policy / pay / withdraw
  path, the anchored audit export, and the Noir verifier (`CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC`)
  deployment and proof verification. Full hashes and labels are in `docs/progress.md`; every hash is
  also a key in `scripts/transfers.ts` (92 expected transfers in total).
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

```sh
stellar contract build --package policy-vault
shasum -a 256 target/wasm32v1-none/release/policy_vault.wasm
# 0d5d05a3a3ff1255437b9d75591f2d6ebbc17e41262ed0937fa1ee2a25aea0f7
```

The local `policy-vault` build reproduces the Wasm returned by `stellar contract fetch` for the
deployed contract.

The enterprise contracts (`spend-policy`, `policy-vault`) were built locally with `stellar contract
build` and deployed on Testnet, but no SEP-58 metadata archive or production Soroban Verifier
submission (https://sv.blocksmith.co) was published for them, so no source-verification record exists.
The two earlier staging submissions of the 2026-12-23 escrow archive also ended in `mismatch`; no
Arweave/Irys report has been published for Orbit.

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

CoinFabrik Scout (`cargo-scout-audit`) was not run: both 0.3.19 and 0.3.17 failed to install locally
because their `dylint-link` build pins rustc 1.92.0-nightly while `cargo-platform 0.3.5` requires Rust
1.97. This is recorded as not run, not as a clean static-analysis result.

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
the memo with the bundle head. Live anchor for the 2026-12-27 enterprise ledger (28 entries, head
`e54d257517920537e569d255632e69b553416c86b05b0c534cdfec8c1d9be838`): transaction
`97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea`. Running
`pnpm exec tsx scripts/audit-export.ts --verify <bundle> --anchor` returned `ok: true`.

## 5. Zero-knowledge spend attestation (Noir UltraHonk)

The Noir circuit in `zk/policy-attestation` takes four private `u64` amounts, four provider addresses,
four provider indices and a 32-byte salt. Public inputs are `tx_cap`, `day_cap`, a Keccak-256 allowlist
Merkle root and a receipts commitment; constraints require positive payments, the per-transaction cap,
an overflow-safe `u128` sum within the daily cap, provider membership and commitment integrity. The
sample public inputs are `tx_cap = 400000`, `day_cap = 1000000`, allowlist root
`0x564fd7199adabb645c298063e9bbb7c5b6e3a6a9263a54ddb3e26171f7ccffc2` and receipts commitment
`0xc8ca8a4f7c27cbee7194cbcf3ba8826105906f33a369e371c8a9289b2591434c`.

Toolchain: Nargo/noirc 1.0.0, bb 6.1.0, Soroban SDK 30.0.0, protocol 30, Stellar CLI 30.1.0. Artifacts
in `zk/policy-attestation/artifacts/` (SHA-256): proof `c7b66b51a81670ecdcf59bde3be6e3d31ef2dcfb1218413bfac889ca3558cc0e`,
verification key `4ecc4900a63b1d99b32f952df1e2ebcffe3e30846b2e2aaea7ac4988ac58a003`, public inputs
`6e25fd3be2fcfa2051af2d4cf1f61c619295aede4b40e21668757d772a762995`, `vk_hash`
`3168834a1c11a9c9a996baed874c961d49bf92de12619ccd9c9ff7b9c3aa3cbf`.

Verifier contract `CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC` was deployed in
`5a88bed4c75f0f58622d14493babe79833d34b89d29fbf1e8190e29f066aa81f` (ledger 6455769) and accepted a
proof in `0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d` (ledger 6455780), both
SUCCESS via RPC; `vk_bytes()` matches the artifact byte for byte. This is flavour 1
(**UltraKeccakZKFlavor**, bb target `evm`), a genuine zero-knowledge flavour that hides the witness.
Reproduce with `node zk/scripts/check-testnet.ts`; `nargo test` passed 9 tests and the Vitest adapter
passed 4. Changing `tx_cap` to 400001 made both local verification and Testnet simulation reject the
proof (contract error 9208). Caveat: the published sample proves four synthetic receipts only; it does
not prove settlement, ledger completeness or the deployed SpendPolicy state.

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
- The ZK sample proves synthetic receipts only, and no Soroban Verifier source-verification record has
  been published for Orbit's contracts.
