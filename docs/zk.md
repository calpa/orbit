# Orbit spend-policy attestation

**Public Stellar Testnet accepted a Noir UltraHonk ZK proof for four synthetic payments.** The proof was verified on chain on 2026-12-26 UTC. The payments are example data. No funds moved between the sample providers and buyer.

| Testnet record | Result |
| --- | --- |
| [Verifier](https://stellar.expert/explorer/testnet/contract/CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC) | `CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC` |
| [Deployment](https://stellar.expert/explorer/testnet/tx/5a88bed4c75f0f58622d14493babe79833d34b89d29fbf1e8190e29f066aa81f) | SUCCESS at ledger 6,455,769 |
| [verify_proof](https://stellar.expert/explorer/testnet/tx/0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d) | SUCCESS at ledger 6,455,780 |
| SHA-256 of `vk_bytes()` | `4ecc4900a63b1d99b32f952df1e2ebcffe3e30846b2e2aaea7ac4988ac58a003` |
| Flavour | `1` · UltraKeccakZKFlavor · bb target `evm` |

The [evidence JSON](../zk/policy-attestation/testnet-evidence.json) includes both transaction hashes, timestamps, source account, Wasm hash, inputs and [artifact checksums](../zk/policy-attestation/artifacts/SHA256SUMS). The CLI printed `null` for the successful void return. Stellar RPC reported `SUCCESS` for both transactions. Changing the first public cap from 400000 to 400001 while keeping the proof fixed failed local verification and a read-only Testnet simulation (contract error 9208).

## What the proof says

The [circuit](../zk/policy-attestation/src/main.nr) takes four private `u64` amounts in base units, four private 56-byte provider addresses in policy order, four private zero-based indices and a private 32-byte salt. Each payment selects one of those addresses. Repeat providers are allowed. Each amount must be positive and at most the transaction cap. A `u128` accumulator holds the sum of four `u64` values without overflow. The sum must fit the daily cap, which must be at least the positive transaction cap.

| Public input | Sample value |
| --- | --- |
| `tx_cap` | 400000 base units (0.04 tokens) |
| `day_cap` | 1000000 base units (0.1 tokens) |
| `allowlist_root` | `564fd7199adabb645c298063e9bbb7c5b6e3a6a9263a54ddb3e26171f7ccffc2` |
| `receipts_commitment` | `c8ca8a4f7c27cbee7194cbcf3ba8826105906f33a369e371c8a9289b2591434c` |

Each cap is a `u64`. Each digest is split into two big-endian `u128` halves, high half first, to preserve every bit. The wire format is six left-zero-padded 32-byte words in table order.

- `H` is Keccak-256, implemented with [noir-lang/keccak256 v0.1.3](https://github.com/noir-lang/keccak256/tree/f64ab3af714aa1a1e2699243037e0f11fe5bf706) and Node's `keccak-256`. SHA3-256 has different padding. The choice of application hash is independent of the proof transcript.
- A leaf is `H(address)` over the exact ASCII Stellar StrKey. For leaves A through D the root is `H(H(A || B) || H(C || D))`. Each internal preimage has 64 bytes. Rebuilding the entire depth-two tree lets all four payments share the same private allowlist.
- The commitment is `H(amounts || providers || salt)` over 288 bytes. Concatenate four 8-byte big-endian amounts, then the four selected 56-byte addresses in receipt order, then the salt. There are no separators.

## Check the published run

From the repository root, use the [workspace prerequisites](../README.md#how-to-run) and installed dependencies. The following checks need no signing key. The second command queries public Testnet, decodes both envelopes and compares the recorded Wasm hash, VK, flavour, contract, arguments and transaction hashes.

```sh
(cd zk/policy-attestation/artifacts && shasum -a 256 -c SHA256SUMS)
node zk/scripts/check-testnet.ts
```

RPC history expires. The checker tries Horizon if RPC returns `NOT_FOUND`. Horizon lacks the RPC return values. A Testnet reset can remove both histories. Local proof verification remains possible.

## Rebuild and verify locally

The run used Node 24.24.0, Nargo and noirc 1.0.0, bb 6.1.0, Stellar CLI 30.1.0, Rust 1.100.1 and Soroban SDK 30.0.0. Use Bash with Git, curl, shasum and jq. Run the following blocks in one shell. The [pinned upstream installer](https://github.com/NethermindEth/rs-soroban-ultrahonk/blob/9985e0671b7124af559d8cb02b2b0fac47064c1e/scripts/install_toolchain.sh) checks archive hashes and installs in its own cache. The first run needs network access for tools, Noir dependencies and bb's reference string.

```bash
set -euo pipefail
project="$PWD/zk/policy-attestation"
upstream="$project/target/upstream"
revision=9985e0671b7124af559d8cb02b2b0fac47064c1e
mkdir -p "$project/target"
git init -q "$upstream"
git -C "$upstream" fetch --depth 1 https://github.com/NethermindEth/rs-soroban-ultrahonk "$revision"
git -C "$upstream" checkout --detach FETCH_HEAD
test "$(git -C "$upstream" rev-parse HEAD)" = "$revision"
tools="$(bash "$upstream/scripts/install_toolchain.sh" env nargo bb)"
eval "$tools"
test "$(git ls-remote https://github.com/noir-lang/keccak256 refs/tags/v0.1.3 | cut -f1)" = f64ab3af714aa1a1e2699243037e0f11fe5bf706
(cd "$project" && "$NARGO" test)
pnpm exec vitest run zk/scripts/orbit-proof-inputs.test.ts
zk/scripts/prove.sh
cmp "$project/artifacts/vk" "$project/target/zk/vk"
cmp "$project/artifacts/public_inputs" "$project/target/zk/public_inputs"
"$BB" verify -t evm -k "$project/target/zk/vk" \
  -p "$project/artifacts/proof" -i "$project/target/zk/public_inputs"
```

Expect nine Noir tests, four adapter tests and `Proof verified successfully`. The script runs Nargo execution, writes the VK, proves and verifies with `-t evm`. This bb target selects UltraHonk with the Keccak transcript and ZK enabled. Proof bytes are randomized. The sample [Prover.toml](../zk/policy-attestation/Prover.toml) makes the public inputs reproducible.

## Use Orbit receipts

The [adapter](../zk/scripts/orbit-proof-inputs.ts) accepts the [sample JSON format](../zk/policy-attestation/receipts.json). Each row has a UTC `day`, a `provider` and a positive `actual` **string in base units**. Array order is binding. Caps use decimal token units with up to seven fractional digits, as in [Orbit configuration](configuration.md). The adapter requires exactly four distinct G or C addresses in policy order and exactly four positive payments on the selected day. It rejects invalid caps, nonmembers, excess spend and partial or oversized batches.

```bash
sample="$project/receipts.json"
providers="$(jq -r 'map(.provider) | join(",")' "$sample")"
zk/scripts/prove.sh --receipts "$sample" --day 2026-12-01 \
  --providers "$providers" --tx-cap 0.04 --day-cap 0.1
```

For an existing ledger with the policy variables set, use `zk/scripts/prove.sh --db "$ORBIT_DB" --day 2026-12-01` with the desired UTC date. The adapter opens SQLite read-only, selects `lines` by day in ascending `id` order, rejects pending rows and skips zero settlements. It counts settled principal across jobs and excludes fees. Arguments override `ORBIT_PROVIDERS`, `ORBIT_TX_CAP`, `ORBIT_DAY_CAP` and `ORBIT_DB`. Explicit JSON takes precedence over an inherited database path.

To emit only TOML, replace `zk/scripts/prove.sh` with `node zk/scripts/orbit-proof-inputs.ts` and redirect stdout to a private file. Each adapter run generates a new salt and commitment. Keep `target/Private.toml`, the witness `target/policy_attestation.gz` and any private JSON out of version control. The proof script writes fresh outputs under `target/zk/` and leaves the published artifacts intact.

## Deploy another verifier on public Testnet

This optional block spends Friendbot funds. It uses the published fixture. For a fresh proof set `data="$project/target/zk"` instead. Use a separate CLI configuration outside the checkout for the disposable account. The verifier requires protocol 30 or later.

```bash
rustup target add wasm32v1-none
(cd "$upstream" && stellar contract build --locked --package rs-soroban-ultrahonk)
wasm="$upstream/target/wasm32v1-none/release/rs_soroban_ultrahonk.wasm"
data="$project/artifacts"
umask 077
config="$(mktemp -d)"
stellar --config-dir "$config" keys generate orbit-noir --network testnet --fund
network=(--source orbit-noir --network testnet)
id="$(stellar --config-dir "$config" contract deploy --wasm "$wasm" "${network[@]}" \
  -- --vk_bytes-file-path "$data/vk" --flavour 1)"
invoke=(stellar --config-dir "$config" contract invoke --id "$id" "${network[@]}")
test "$("${invoke[@]}" --send no -- flavour)" = 1
"${invoke[@]}" --send no -- vk_bytes | jq -r . | xxd -r -p | cmp - "$data/vk"
"${invoke[@]}" --send yes -- verify_proof \
  --public_inputs-file-path "$data/public_inputs" --proof_bytes-file-path "$data/proof"
```

Record the new contract ID and the deployment and invocation hashes from the CLI. Check each hash with `getTransaction` before reporting success. Dispose of the temporary CLI identity after use.

## Trust and integration limits

The deployed flavour hides the witness in the proof. The **sample witness and salt are public** in this repository. The upstream default `evm-no-zk` (flavour 0) does not hide the witness. Both flavours share a VK. Check the exact verifier code, key and flavour before relying on an instance. The [upstream audit scope](https://github.com/NethermindEth/rs-soroban-ultrahonk/tree/9985e0671b7124af559d8cb02b2b0fac47064c1e/audits) covers an earlier release.

An auditor must independently establish the expected caps, ordered allowlist root and receipt commitment. Address syntax and uniqueness are adapter checks. The circuit sees bytes. The day filters rows off chain. Neither the day, asset, buyer, line IDs, settlement references nor policy version are authenticated by this statement. Anyone can replay a proof or prove a self-selected batch. Verification cannot establish that payments occurred or that the batch covers the entire day.

Today the adapter reads ledger data without changing Orbit's audit export or [SpendPolicy](../contracts/spend-policy/src/lib.rs). It grants no spending authority and checks no stop flag or existing daily balance. A future audit export could sign a manifest binding the policy snapshot, buyer, asset, UTC day, complete ordered settlement set and commitment. A consumer would need to authenticate that manifest, check settlement and completeness, match the public inputs and prevent replay before using the proof for enforcement.
