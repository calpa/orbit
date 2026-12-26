# Orbit — DoraHacks submission text

## What it is

- Public repository: https://github.com/calpa/orbit
- Hosted evidence page: https://orbit.calpa.me/ (source in `site/`)

We built Orbit as open-source economic infrastructure for autonomous TypeScript agents on Stellar. An operator gives an agent a task and a spending limit. Orbit reserves money before each purchase, pays for inference and API calls through x402, streams model output through Stellar MPP payment-channel vouchers, hires a specialist through a Soroban escrow contract, and writes local receipts that can be reconciled against public chain evidence.

Orbit is not a hosted payment service. It is a CLI and SDK that operators run themselves. The buyer controls caps and receipts; the provider controls its own service endpoint. Every real payment in the recorded evidence is on Stellar Testnet.

## Who it is for

Orbit is for TypeScript agent developers who need three things today:

1. a hard local spending limit for an agent task;
2. task-level cost attribution across model tokens, paid APIs and specialist work; and
3. settlement evidence that a third party can check without trusting the agent’s database.

The keyless demo is suitable for any evaluator. The guided live path now automates throwaway Testnet keys, channel deployment and environment configuration; it uses scripted service output so judges do not need model weights or a local model server. A custom real-model path remains documented for advanced evaluators.

## How to run it

Use Node 24, Corepack, Git and stable Rust for verification. After cloning the repository, the documented evaluation path is:

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm demo
```

The demo needs no keys, no model and no network after installation. It is fully simulated and spends three one-unit lines, printing human-readable follow-up commands rather than raw JSON. The README then documents:

```sh
pnpm demo stats
pnpm demo job show JOB_ID
pnpm demo receipt LINE_ID
pnpm demo infer --task "Hello" --budget 0.0000002
pnpm verify
```

`pnpm verify` uses network access to Stellar Testnet RPC but no signing keys. It typechecks and lints the workspace, runs the tests, then compares every hash in the build log with the exact transfer events expected in `scripts/transfers.ts`.

For the live guided path, the documented commands are:

```sh
pnpm setup:testnet
pnpm demo:testnet
```

The first command creates two fresh throwaway Friendbot-funded accounts, builds and deploys the pinned one-way channel contract, and writes shell-exportable mode-0600 configuration outside the checkout. The second performs real Testnet x402 and escrow settlement, streams four scripted inference deltas through cumulative MPP vouchers and closes the channel. A terminal recording is committed at `docs/evidence/testnet-demo-20261223.cast`, and the judge-facing evidence page is live at https://orbit.calpa.me/ (source in `site/`). This is the run of main `09c551a78c80` on 2026-12-23: setup exited 0 in 20.97 seconds after pricing the close at 29,445 stroops, and the demo exited 0 in 52.79 seconds. Its seven transactions, each with what it was charged, are recorded in `docs/evidence/testnet-demo-20261223.md` and in the build log. The recording of 2026-12-21 is kept beside it; a run that night had stopped at the channel close during a Testnet rent surge, which is why setup now prices the close before any payment.

In our clean-archive rehearsal of this head, `corepack enable` took 0.245 seconds, installation took 0.856 seconds while reusing the local pnpm store, `pnpm demo` took 2.405 seconds and `pnpm verify` took 148.547 seconds. The installation timing is not a cold-network download measurement.

## What is verified on Testnet

Current verification passes TypeScript, Biome (73 files), 211 Vitest tests in 21 files and 13 locked Rust tests (escrow, spend-policy, policy-vault). `pnpm run audit:local` scanned 198 files with no findings; `pnpm audit` reports no known vulnerabilities (transitive `axios` is overridden to `1.22.0`). Hosted Luxor CI and GitGuardian passed on PR #1 head `4a23767` on 2026-12-24 (merged as `eb96d57`). On 2026-12-27 `pnpm verify` exited 0: 59 successful transactions inside the public Soroban RPC's roughly seven-day retention window verified against their recorded transfers (43 of 43 transfers matched), 13 outside plain transfers matched on Horizon, 40 outside tied to Orbit by their envelope, 2 outside unmatched, and the expected failure confirmed failed on Horizon. Aged-out hashes remain checkable on Horizon and stellar.expert, and a hash that was never on chain or failed fails the script.

Enterprise upgrade evidence (2026-12-27) adds 27 new public Testnet transactions recorded in [docs/progress.md](progress.md): a USDC DEX path payment, SpendPolicy (`CAVRDZJTQAUX3QYKPLQG44XUSRIC4TGKFBDCFC5NRG4W75FNA2SU2KB7`) deployment, initialization and 7 confirmed `authorize` calls, an OpenZeppelin PolicyVault (`CDBKZJFTFIMGPT7QHKFV672ZLCV3DYQXOM3ITTIZMR3I2XYHAJ2UXICV`) deposit / set_policy / pay / withdraw path, a 28-entry audit bundle anchored in `97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea`, and the Noir UltraHonk verifier (`CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC`) deployment `5a88bed4c75f0f58622d14493babe79833d34b89d29fbf1e8190e29f066aa81f` and proof `0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d`. The ZK sample proves four synthetic receipts only (`docs/zk.md`).

Representative public evidence. The guided rows without a date are from the run of 2026-12-21:

| Claim                                              | Testnet evidence                                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Current Soroban escrow contract                    | `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`, deployed in `9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777` |
| XLM x402 inference payment                         | `2811f70d329d69836f831d7fe8f906051813be7f8dcf7b2c97f2f20bde1dd7b2`                                                                         |
| USDC x402 chat payment                             | `24b2c5a891a2afe6c854da9ed143f5eb7ee55c80c3db5700219bd9a67873bf45`                                                                         |
| XLM escrow accept                                  | `f8b74f7f77be9e64728676ec6da96ae21464ed76f648d85c092c08df60ab5804`                                                                         |
| USDC review-timeout refund                         | `4e97b3c4105cad9714bd98d7b0f999b91772c694951f4c05e539a91bd5a3189d`                                                                         |
| Four-token MLX stream aggregate channel close      | `be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6`                                                                         |
| Buyer reclaim after close-start deadline           | `8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561`                                                                         |
| Automatic recipient close during buyer close-start | `789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541`                                                                         |
| Guided fresh channel deployment                    | `3e391367338a435af7c75080940eeda011ad216dbd491899af30bc8dab1b9154`                                                                         |
| Guided x402 inference payment                      | `d153a2c8e248cfe61810d337c88b43d3e4d235c5cefff15b11465cb3aaee6e0e`                                                                         |
| Guided escrow accept                               | `95077ea16b2391e895294c26a02f5a794ad665560883dbdab00f3e5e02e9605f`                                                                         |
| Guided four-voucher aggregate close                | `58269582e70bef7ba8a912d76a2cd2adcbfaacc23ee0ece30c2f341ef67773d9`                                                                         |
| Guided close priced before any payment, 2026-12-23 | `2dc390706dfde17db46b5a5f6d901b8a5571479f1f5fc7f9a07ecbbfa97d35ec`                                                                         |
| Guided x402 inference, fee paid by the buyer       | `6d04e254d964102379f3fb805cecb7d2458a3f4132f79c566944ad0dbfe83386`                                                                         |
| Guided x402 API call, fee paid by the buyer        | `d3f5747b46944ae0179f2b5a614de77e68bc22ef7ca940f55eece34ed8d09678`                                                                         |

The four-token MLX stream used one OpenAI-compatible generation request, four reported completion tokens and four cumulative one-stroop vouchers. Only the aggregate close settled on chain. In the automatic-dispute evidence, the buyer started closing a channel while the provider was serving; the recipient watcher detected the close event at ledger 6356280 and settled the latest cumulative voucher, transferring 2 stroops to the provider and 98 stroops back to the buyer. The serving process now refuses to expose paid channel routes before its watcher is initialized. If a close lands but confirmation is lost, recovery scans channel close and withdraw events, then writes income and the close receipt idempotently. A read-only scan of this closed channel recovered the same close hash, amount and ledger from public Testnet events.

The latest guided run is the one in the recording above, of main `09c551a78c80` on 2026-12-23. `docs/evidence/testnet-demo-20261223.md` lists all seven of its transactions with what each was charged.

| Claim | Testnet evidence |
| --- | --- |
| Channel deployment | `e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c` |
| x402 inference payment, the fee sponsored by the facilitator | `defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c` |
| Escrow accept | `00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1` |
| Four-voucher aggregate close, priced before any payment | `d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60` |

## What is simulated or limited

- `pnpm demo` is simulated: its model, facilitator and escrow are local test doubles.
- The smoke-test backend, word-count API and specialist output are scripted. The standalone `pnpm specialist` process and provider `/specialist` route are reference paid services, not model-backed marketplace participants.
- `contracts/spend-policy` is deployed on Testnet (`CAVRDZJT…KB7`) and wired into x402, voucher and escrow payments when `ORBIT_SPEND_POLICY` is set; the owner key signs each authorization. `contracts/policy-vault` is deployed on Testnet (`CDBKZJFT…XICV`) on a vendored OpenZeppelin v0.8.0 compatibility build; neither Orbit contract has an independent audit. `pnpm demo:testnet --backend URL` wires an external OpenAI-compatible backend into the guided flow, but that flag was not exercised with a real model in this verification environment.
- Real model quality was tested with MLX and Qwen/Qwen3-0.6B. The channel-dispute monitor test used a scripted SSE backend to make timing deterministic; it proves payment handling and settlement timing, not model quality.
- Service discovery inspects a supplied URL and validates a local JSON registry (`pnpm orbit services PATH`); there is no hosted public registry.
- The recipient watcher runs inside `pnpm orbit serve` and as a standalone `pnpm orbit watch` process, but there is no hosted or supervised watcher. A reference paid `/specialist` provider route, a separate `pnpm specialist` process, and the optional `ORBIT_SPECIALIST_URL` buyer path exist, but output is still scripted and there is no model-backed specialist marketplace.
- The public facilitator sponsors each x402 fee only while it fits an unpublished ceiling. Testnet fees exceeded it from 2026-12-22, and the guided payments of that night settled through a retry with the buyer paying the fee. In the run of main `09c551a78c80` each x402 fee was 10,495 stroops and the facilitator paid it. The ledger and each receipt record which route paid.
- The pinned MPP build refuses a close whose simulated fee exceeds its ceiling. That ceiling is the setting `ORBIT_CHANNEL_MAX_FEE_STROOPS`, 10,000,000 stroops unless set and 50,000,000 in the guided Testnet configuration, and `setup:testnet` prices a close right after deploying a channel. On 2026-12-23 Testnet's rent put one close at 47,417,639 stroops for some hours, and a run of that night ended with its four vouchers unsettled on chain. In the run of main `09c551a78c80` setup priced the close at 29,445 stroops and it landed at 22,749.
- There is no Mainnet deployment, production custody model, distributed identity separation, encrypted prompt handling, service-quality proof or security audit. The upstream one-way channel is explicitly unaudited; the OpenZeppelin compatibility build is not independently audited.
- The MCP server's paid calls were tested with mocks (no live paid MCP session). CoinFabrik Scout could not be installed (upstream rustc pin mismatch) and is not claimed clean. No SEP-58 archive or Soroban Verifier source-verification record has been published for Orbit's contracts; staging rebuilds of the older escrow archive mismatched. The ZK verifier uses UltraKeccakZKFlavor (flavour 1), which hides the witness for the synthetic-receipt sample only.
- Historical evidence depends on Testnet RPC retention. Close recovery without a stored confirmed hash also depends on event retention and local cumulative voucher state. Testnet resets can invalidate old transactions and channel configuration.

## Built with

Orbit uses Node 24, TypeScript, pnpm workspaces, SQLite, Stellar Testnet, `@x402/stellar`, the public Coinbase x402 facilitator, a pinned `@stellar/mpp` channel build, the upstream one-way channel contract, Rust Soroban contracts (escrow, spend-policy, policy-vault with vendored OpenZeppelin Stellar Contracts v0.8.0), a Noir UltraHonk circuit with `rs-soroban-ultrahonk`, the MCP TypeScript SDK and a Vue 3 evidence site. Model serving uses an OpenAI-compatible streaming endpoint; MLX was the tested real backend.

## What is next

The important product work is a model-backed specialist process and hosted supply/reputation, a hosted registry and operator-managed watcher, broader model-backend compatibility tests, security review and a careful decision about whether any Mainnet deployment is appropriate. We are not claiming those items as complete in this submission.
