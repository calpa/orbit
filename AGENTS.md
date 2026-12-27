# Orbit: rules for every agent working in this repository

Orbit is an open-source economic infrastructure platform for autonomous AI agents, powered by Stellar.
Through a single CLI and SDK, agents discover AI services, purchase inference by the token, consume paid
APIs, hire specialist agents, and settle payments within a human-defined budget. It combines x402 payments,
MPP payment channels, and Soroban smart contract escrow, with independently verifiable settlement and
task-level cost attribution. Give your agent a mission and a budget; Orbit handles the rest.

This repository is intended for public review.

## Non-negotiables

- **Never fabricate.** No invented transaction hashes, contract IDs, benchmark numbers or "integrated"
  claims. Anything that is simulated, mocked or not yet run on Testnet must be labelled as such in the
  code, the README and `docs/progress.md`. Judges confirm only what they can run.
- **Financial correctness first.** Every state transition of money (budget reservations, payments,
  escrow fund/deliver/accept/refund, refunds after a deadline) has an automated test. Ledger writes are
  idempotent: replaying the same event never double-counts.
- **Secrets never enter the repository.** Testnet private keys come from environment variables or a file
  outside the repository (mode 0600). The README documents variable names only.
- **No `Co-authored-by` trailers** in commits. No personal names, host names or private paths anywhere.
- **English** throughout: code, comments, docs, commit messages (Conventional Commits).
- **Small commits**, pushed as you go, on a feature branch; open a pull request to `main`; do not merge.
- Keep `docs/progress.md` current after each milestone: what works and was verified (with transaction
  hashes or test output), what is simulated, what is blocked, what is next.
- Record decisions and blockers in `docs/architecture.md` and `docs/decisions/`.

## What judges need (from the hackathon page)

- A public repository with full source and a clear README: what it does, who it is for, how to run it;
  anything unfinished or mocked is said so.
- Something that runs on Stellar, Testnet or Mainnet, with contract IDs or a few transaction hashes.
- A "How to run" section: setup steps, environment variables (no secrets), the one command that starts
  the demo. A live link is a bonus. A demo video is optional.

## How to run

The README's [How to run](README.md#how-to-run) section is the only copy of the run steps: prerequisites, every command and what each prints. The environment variable reference lives in [docs/configuration.md](docs/configuration.md). Change them there and link to them; do not add a second copy to another file.

The commands an agent needs to check a change, from the repository root with Node 24:

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm verify
```

- `pnpm verify` runs TypeScript, Biome, Vitest, the locked Rust test and the independent Testnet check. It needs stable Rust with the `wasm32v1-none` target and network access to the Testnet RPC, takes about two and a half minutes and signs nothing.
- `pnpm demo` is the keyless simulated run. It needs no keys or network after the install and proves nothing about the chain.
- `pnpm setup:testnet` and `pnpm demo:testnet` are the live path. They create Testnet accounts and spend Testnet funds, so run them only when the task is about the guided path, then record what they produced in `docs/progress.md` and `scripts/transfers.ts`.

`pnpm verify` reads every 64-character hash in `docs/progress.md` and requires each one to be listed in `scripts/transfers.ts`. A hash added to the build log without its expected transfers fails verification.
