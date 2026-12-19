# Two-terminal walkthrough (2 minutes 40 seconds)

Before recording, install dependencies including Rust for verification and start a streaming model in the background. Use a fresh funded Testnet XLM channel, matching environment settings in both terminals and one persistent ledger for this local walkthrough. Use a one-stroop chunk price. Keep keys, shell history and environment output off screen. Have the [Testnet explorer](https://stellar.expert/explorer/testnet) ready.

| Time | Show | Say |
|---|---|---|
| 0:00–0:20 | Terminal A, `pnpm orbit channels` | “An agent has a funded channel. The deposit is its capacity. We’ll give this job a smaller limit of four stroops.” |
| 0:20–0:40 | A, `pnpm orbit serve --backend http://127.0.0.1:8080/v1` | “This local provider gates one live model stream with Stellar payment vouchers.” |
| 0:40–1:15 | Terminal B, `pnpm orbit infer --task "Count to ten" --budget 0.0000004` | “Watch the text stop. Each chunk costs one stroop. Compare the number of chunks with the model’s reported completion tokens. The provider can redeem the latest cumulative voucher.” |
| 1:15–1:40 | B, `pnpm orbit stats`. A, stop the provider with Ctrl-C and run `pnpm close` | “The buyer reserved each payment before signing. Now the provider closes the channel once.” |
| 1:40–2:10 | B, `pnpm orbit channels` and `pnpm orbit reconcile`. Open the printed close hash in the explorer. | “Check the withdrawal, remaining balance and any mismatches. A pending voucher is an obligation until settlement.” |
| 2:10–2:40 | A, show the USDC and review-timeout rows in the build log. B, `pnpm verify` | “The same CLI can pay a scripted API through x402 and hire a scripted specialist through escrow. These recorded transactions use Testnet funds. Anyone can check them without signing keys.” |

For an optional recovery shot, use the Testnet x402 ledger in Terminal B. Run `pnpm orbit settle LINE_ID` twice on an API receipt and show `pnpm orbit stats`. Explain that a confirmed receipt cannot increase spending twice. A missing transfer remains pending. Use an actual API line, since channel vouchers settle through the aggregate close.

If RPC is slow, show the pending state and cut to verified output after confirmation. Never present a cached run as live. Stop the model after recording.
