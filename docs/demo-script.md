# Two-terminal walkthrough (3 minutes)

> **Historical shot list (optional video).** No public demo video URL is recorded in the repository;
> the committed 73.8 s terminal recording at `docs/evidence/testnet-demo-20261223.cast` is the
> submitted evidence. This two-terminal walkthrough is kept for reference.

## Preparation before recording

Use a fresh funded Testnet XLM channel with about a 100-stroop deposit and a short refund waiting period. `pnpm setup:testnet` automates the keys, channel deployment and environment file; this script additionally needs a persistent ledger (`--db`) shared by both terminals and a real model server rather than the scripted backend. The channel must not already be closing. Export the documented environment in both terminals from a file outside the checkout; keep keys, shell history and environment output off screen. Use one persistent ledger for this local two-process walkthrough, a one-stroop chunk price and the native XLM asset. Both terminals start at the repository root.

Start the real local model server before recording and wait until it answers requests:

```sh
mlx_lm.server --model Qwen/Qwen3-0.6B --chat-template-args '{"enable_thinking":false}'
```

Have the [Testnet explorer](https://stellar.expert/explorer/testnet) ready in a browser. Confirm with `pnpm orbit channels` that the new channel is funded and has no deadline. Do not record a reused closed channel. If a command fails, show the failure or restart with a fresh channel; never present a cached run as live.

## Shot list

| Final video time | Terminal and exact action | Judging question | Say |
|---|---|---|---|
| 0:00–0:15 | Terminal B: `pnpm orbit channels` | Working product | “This is a funded Testnet channel. Its deposit is capacity, while this job will have a smaller four-stroop limit.” |
| 0:15–0:30 | Terminal A: `pnpm orbit serve --backend http://127.0.0.1:8080/v1`; leave it running | Working product | “The provider gates a real local model stream with Stellar MPP vouchers. The serving process also watches for buyer close-start events.” |
| 0:30–1:10 | Terminal B: `pnpm orbit infer --task "Count to ten" --budget 0.0000004`; show the stream and job summary | Innovation | “One generation stream is metered as it arrives. Each nonempty chunk creates a new cumulative voucher; these vouchers are not separate on-chain payments. Compare chunks with completion tokens.” |
| 1:10–1:25 | Terminal B: `pnpm orbit stats`, then `pnpm orbit channels` | Market fit | “The operator can see spend, pending obligations and remaining channel capacity. The budget and receipts are local controls; settlement evidence is public.” |
| 1:25–1:45 | Terminal B: `pnpm orbit close-start`; keep Terminal A serving and wait for the watcher’s confirmed-close message | Innovation | “Now the buyer starts the dispute path. Because the provider is still serving, its watcher should submit the latest cumulative voucher before the buyer can reclaim the deposit.” |
| 1:45–2:10 | Terminal B: `pnpm orbit channels`, then `pnpm orbit reconcile`; open the watcher’s printed close hash in the explorer | Working product | “The close is the aggregate settlement. We check the withdrawal, returned balance and local receipts against Testnet instead of trusting the database.” |
| 2:10–2:35 | Terminal B: `pnpm verify`; use a visible jump cut over the test execution, then show the final verification lines from this same run | Code quality | “Without signing keys, the verifier runs local checks and compares every documented hash with exact chain transfer events.” |
| 2:35–3:00 | Show the README's “What is unfinished or mocked” table, the transaction table under What runs today and the channel-administration rows in `docs/progress.md` | Working product and market fit | “The same log separates live Testnet evidence from simulation. The watcher runs only while this provider process runs; there is no hosted watcher, registry, independent specialist deployment or Mainnet claim.” |

After recording, stop Terminal A with Ctrl-C and stop the MLX server. Do not run manual `pnpm close` in this recording because the point is automatic recipient settlement after buyer close-start.

## Editing rules

- Keep the final video at or below three minutes.
- Jump cuts may remove waiting time inside a single recorded command, including `pnpm verify`, but do not splice output from another run into that command.
- Do not obscure transaction hashes, job IDs, chunk counts or the final verification count when they are the evidence being discussed.
- Do not show secrets or the environment file path. If a secret appears, discard the take.
- Do not claim that individual chunks are on-chain transactions. Only the channel open, close-start, close and refund operations have transaction hashes.
- If the real model cannot start, do not substitute the scripted SSE backend without saying so on screen; scripted output proves payment timing, not model quality.
