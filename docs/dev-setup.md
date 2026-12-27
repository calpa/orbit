# Development setup

What is installed on the development machine, how it was installed, and what
went wrong. Versions were checked on 2026-12-19. The machine is an Apple Silicon
Mac with 16 GB of RAM.

## Versions

| Tool | Version | Installed with | Checked with |
| --- | --- | --- | --- |
| Stellar CLI (`stellar`, formerly `soroban-cli`) | 30.1.0, with stellar-xdr 30.0.0 | `brew install stellar-cli` | `stellar --version` |
| Rust | rustc and cargo 1.100.1, rustup 1.29.3 | already present | `rustc --version`, `cargo --version` |
| WebAssembly target | `wasm32v1-none` | `rustup target add wasm32v1-none` | `rustup target list --installed` |
| Soroban SDK | `soroban-sdk` 30.1.0 (crates.io, published 2026-12-18) | pinned by `stellar contract init` | crates.io API |
| Node.js and npm | 26.15.0 and 11.21.3 | already present | `node --version` |
| x402 packages | `@x402/core`, `@x402/stellar`, `@x402/express`, `@x402/fetch` 2.34.0 | npm | `spike/x402/package.json` |
| Stellar JS SDK | `@stellar/stellar-sdk` 17.5.0 | npm | `spike/x402/package.json` |

The CLI (30.1.0), the SDK (30.x) and protocol 30 line up. The x402 packages
implement version 2 of the x402 specification and need Node 22.23.4 or newer.
The repository itself targets Node 24.x (tested 24.24.0) and pnpm 12.29.0 via Corepack; see the
README prerequisites.

## Install

```bash
brew install stellar-cli          # bottled, 137 MB, about a minute
rustup target add wasm32v1-none   # not installed by default
```

Homebrew poured the bottle without building from source. No `cargo install` was
needed, so nothing competed for memory with a contract build.

## Create, build and test a contract

```bash
stellar contract init . --name policy   # run at the repository root
stellar contract build                  # about 30 s for the sample contract
cargo test                              # about 50 s cold, including dependencies
```

`stellar contract init <dir> --name <name>` creates a Cargo workspace in `<dir>`
with the contract at `<dir>/contracts/<name>`, plus `Cargo.toml`, `AGENTS.md`,
`README.md` and `.gitignore`. Passing a sub-directory puts the workspace there and
nests the contract one level deeper (`contracts/contracts/<name>`), so run it at
the root.

`stellar contract build` writes `target/wasm32v1-none/release/<name>.wasm` and
already optimizes it (the sample came out at 583 bytes). Do not replace it with
`cargo build --target wasm32v1-none`: the CLI applies flags and metadata the
network expects. `stellar contract optimize` still works but is deprecated in
favour of `stellar contract build --optimize`.

## Deploy to testnet

Checked with the sample contract on 2026-12-19:

```bash
stellar contract upload --wasm target/wasm32v1-none/release/policy.wasm \
  --source-account <key> --network testnet
stellar contract deploy --wasm-hash <hash> --source-account <key> --network testnet
stellar contract invoke --id <contract id> --source-account <key> --network testnet -- hello --to world
```

- `upload` printed only the wasm hash, `dbafc31afc83ac36ee48ef6c2e94682dacec6f1e51bd687a80033e6f91ea7266`, with "Skipping install because wasm already installed": the sample wasm was already on testnet, so no transaction was sent.
- `deploy` sent `a39f048af8103233c4268a6c7da5a4159c0ab6fcf7faa5cfb6983b2b672f8c56` and created contract `CC2N5JUJ3ZVSHHG3ZXMZPNE6QHKCIDFJK6VM2VX4DATAI44OPDATHXGN`.
- `invoke` returned `["Hello","world"]` without sending a transaction: "Simulation identified as read-only. Send by rerunning with `--send=yes`". A read-only call is simulated unless `--send=yes` is given.

## Pitfalls

1. **The CLI warns on every command.** `settings.dotenv_parent_resolution is not
   set, so .env files are loaded from parent directories`. It stops after adding
   this to `~/.config/stellar/config.toml` (or `$XDG_CONFIG_HOME/stellar/config.toml`):

   ```toml
   [settings]
   dotenv_parent_resolution = false
   ```

2. **The CLI loads `.env` files from parent directories** until that setting is
   made. Keep keys out of any `.env` inside a repository checkout. This repository
   keeps testnet keys in `~/.secrets/orbitguard.env` (mode 600), outside the
   checkout, and the scripts in `spike/x402` read that file themselves.

3. **The SDK 30 migration notes change contract habits.** They ship inside the
   crate (`soroban-sdk/src/_migrating/`):
   - only `#[contracterror]` enums can be passed to `panic_with_error!`, not `#[contracttype]` enums;
   - `#[contract]` types cannot have fields or generics, state goes to `env.storage()`;
   - hand-written event types cannot be published, use `#[contractevent]`;
   - protocol 30 adds muxed contract addresses (`W…`) next to muxed accounts (`M…`).

4. **`env.crypto().ed25519_verify` panics on a bad signature.** There is no
   boolean variant, so a contract cannot map a failed check to its own error
   code. A contract that verifies agent signatures gets a host failure instead.

5. **`ed25519-dalek` is needed for tests that sign.** The SDK only verifies. The
   SDK's own tests use `ed25519-dalek` 2.x; add it as a dev-dependency.

6. **The JS SDK's XDR objects are plain objects in 17.x.** Variant members are
   properties (`operation.body.invokeHostFunctionOp`), not accessor methods, and
   `scValToNative` returns BigInt for `i128`. Code written against older examples
   fails with "is not a function" or "Do not know how to serialize a BigInt".

7. **Testnet USDC is hard to get without a browser.** Circle's faucet needs an
   interactive browser. The scripts sell XLM on the testnet order book instead;
   see `spike/x402/README.md`.

## Running the x402 spike

See `spike/x402/README.md`. In short:

```bash
cd spike/x402
npm install
npm run setup
npm run buy-usdc
npm run spike -- hosted
```
