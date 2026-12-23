# Guided Testnet run of main `09c551a78c80` on 2026-12-23

This is the run of main `09c551a78c80` on 2026-12-23. The two guided commands ran once, in that order, from a clean checkout of that commit, with new throwaway keys, Friendbot funds and Testnet only. The first attempt succeeded: no command was retried and no transaction failed. No secret and no home path appears in the recording or in this file.

## What ran

| | |
| --- | --- |
| Commit | `09c551a78c80` |
| Started | 2026-12-23 08:50:35 HKT (00:50:35 UTC) |
| Environment | Node 24.24.0, pnpm 12.29.0, Rust 1.100.1, `wasm32v1-none`, Stellar CLI 30.1.0 |
| Setup command | `pnpm setup:testnet --output /tmp/orbit-evidence-demo.env --db /tmp/orbit-evidence-demo.sqlite` |
| Setup result | exit code 0 after 20.97 seconds |
| Demo command | `pnpm demo:testnet --env /tmp/orbit-evidence-demo.env` |
| Demo result | exit code 0 after 52.79 seconds |
| Buyer | `GDXE3JHRV3YMWB2QM6W3YSRFLINVLLBHD23PERMSVLHDOQKFTXGNTSSX` |
| Provider | `GCMCB7MSJPKGLDJOU32NJNJKFASHAKDENO6VXHUK6KEKGESX2ODYZT4D` |
| Channel | `CCGDAGGBJIHFSYB4Y7YXKN6QKNNQ2GX7MO3DGASTHDQLTS6OHBCUZ7LU` |
| Job | `fa5e3e13-d14d-4561-a6af-99c25133b480`: spend 0.0000003 XLM, pending lines 0 |
| Stream | 4 chunks, 4 completion tokens, 4 cumulative vouchers |
| Recording | [testnet-demo-20261223.cast](testnet-demo-20261223.cast) |

The two paths under `/tmp` are the run's configuration and ledger. They were chosen so that the recording shows no home directory; the defaults are `~/.config/orbit/testnet.env` and a ledger under `~/.local/state/orbit/`.

Setup funded both accounts through Friendbot, built the pinned one-way channel contract from the cached source checkout, deployed the channel and simulated a close before any payment: `Closing the channel would now cost about 29445 stroops, within the close ceiling of 50000000`. The demo then bought one inference call and one API call through x402, funded, delivered and accepted one escrow hire, streamed four scripted deltas as four cumulative vouchers, and closed the channel once.

Play the recording with `asciinema play docs/evidence/testnet-demo-20261223.cast`. Pauses longer than two seconds are capped in playback; the event times stored in the file are the real ones.

## Every transaction as Horizon returns it

Each row is what `https://horizon-testnet.stellar.org/transactions/<hash>` returns for one transaction of the run, in the order the ledgers accepted them. Amounts and fees are in stroops; one XLM is 10,000,000 stroops. The fee limit is Horizon's `max_fee`.

| Step | Transaction | Ledger | Created (UTC) | Fee charged | Fee limit | Paid by | What moved |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Channel deployment | [`e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c`](https://stellar.expert/explorer/testnet/tx/e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c) | 6392679 | 00:50:52 | 149,759 | 175,663 | buyer | 100 from buyer to the channel |
| x402 inference | [`defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c`](https://stellar.expert/explorer/testnet/tx/defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c) | 6392682 | 00:51:07 | 10,495 | 15,564 | facilitator | 1 from buyer to provider |
| x402 API call | [`d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd`](https://stellar.expert/explorer/testnet/tx/d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd) | 6392684 | 00:51:17 | 10,495 | 15,564 | facilitator | 1 from buyer to provider |
| Escrow fund | [`c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63`](https://stellar.expert/explorer/testnet/tx/c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63) | 6392685 | 00:51:22 | 59,039 | 81,275 | buyer | 1 from buyer to the escrow contract |
| Escrow deliver | [`f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e`](https://stellar.expert/explorer/testnet/tx/f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e) | 6392686 | 00:51:27 | 8,319 | 23,673 | provider | nothing: a state change only |
| Escrow accept | [`00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1`](https://stellar.expert/explorer/testnet/tx/00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1) | 6392687 | 00:51:32 | 8,645 | 23,480 | buyer | 1 from the escrow contract to provider |
| Channel close | [`d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60`](https://stellar.expert/explorer/testnet/tx/d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60) | 6392690 | 00:51:47 | 22,749 | 29,444 | provider | 4 from the channel to provider, then 96 from the channel to buyer |

The seven transactions were charged 269,501 stroops in all: 217,443 by the buyer, 31,068 by the provider and 20,990 by the facilitator.

### Operations, signatures and effects

| Step | Operation Horizon shows | Signatures | Effects Horizon shows |
| --- | --- | --- | --- |
| Channel deployment | `invoke_host_function` with `HostFunctionTypeHostFunctionTypeCreateContractV2`, source the buyer | 1 | buyer debited 0.0000100 XLM; the channel credited 0.0000100 XLM |
| x402 inference | a fee-bump transaction whose inner transaction is `invoke_host_function` with `HostFunctionTypeHostFunctionTypeInvokeContract`: `transfer` on the native asset contract, buyer to provider, 1 stroop | 1 on the fee bump, 1 on the inner transaction | buyer debited 0.0000001 XLM; provider credited 0.0000001 XLM |
| x402 API call | the same shape as the inference payment | 1, 1 | buyer debited 0.0000001 XLM; provider credited 0.0000001 XLM |
| Escrow fund | `invoke_host_function`: `fund` on the escrow contract, source the buyer | 1 | buyer debited 0.0000001 XLM; the escrow contract credited 0.0000001 XLM |
| Escrow deliver | `invoke_host_function`: `deliver` on the escrow contract, source the provider | 1 | none |
| Escrow accept | `invoke_host_function`: `accept` on the escrow contract, source the buyer | 1 | the escrow contract debited 0.0000001 XLM; provider credited 0.0000001 XLM |
| Channel close | `invoke_host_function`: `close` on the channel with the amount 4 and a 64-byte signature, source the provider | 1 | the channel debited 0.0000004 XLM and the provider credited the same; the channel debited 0.0000096 XLM and the buyer credited the same |

The escrow contract is `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`. In the two x402 payments neither the fee bump's fee source, `GC5OLUZ4WANPN6VT7YGTK2SRMZG762KOVKJXHWIO4K57UBASO2FMNRET`, nor the inner transaction's source, `GC6CSXBV4C6RL3HEDTW57KXYXSSXKAWKGYDEOSATXM3XNKXSR2VRYN3K`, is one of the run's two accounts; the ledger records both lines as paid by the facilitator, so the buyer-fee retry was not used.

This is the close's lookup, with the command that produced it:

```sh
curl -s https://horizon-testnet.stellar.org/transactions/d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60 \
  | jq '{id, successful, ledger, created_at, fee_charged, max_fee, fee_account, source_account, operation_count}'
```

```json
{
  "id": "d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60",
  "successful": true,
  "ledger": 6392690,
  "created_at": "2026-12-23T00:51:47Z",
  "fee_charged": "22749",
  "max_fee": "29444",
  "fee_account": "GCMCB7MSJPKGLDJOU32NJNJKFASHAKDENO6VXHUK6KEKGESX2ODYZT4D",
  "source_account": "GCMCB7MSJPKGLDJOU32NJNJKFASHAKDENO6VXHUK6KEKGESX2ODYZT4D",
  "operation_count": 1
}
```

For an x402 payment the same lookup shows the facilitator as `fee_account` and the inner transaction's source as `source_account`; `inner_transaction.max_fee` is 15464 under the fee bump's limit of 15564.

### Friendbot funding

Before any of these, Friendbot created both accounts in ledger 6392677 at 00:50:42 UTC with 10,000 XLM each: [`2231322e56c03e3b2714166c421c9dc8042f0bdeeaa1a6a07fdf5b6c33195f0d`](https://stellar.expert/explorer/testnet/tx/2231322e56c03e3b2714166c421c9dc8042f0bdeeaa1a6a07fdf5b6c33195f0d) for the buyer and [`e6f3e71222861325563002c5922a66da3b6b49adc998e4069047918df59ea0f0`](https://stellar.expert/explorer/testnet/tx/e6f3e71222861325563002c5922a66da3b6b49adc998e4069047918df59ea0f0) for the provider, paying both 100-stroop fees itself. These are Friendbot's transactions, not Orbit's, and `pnpm verify` does not list them.

## The local ledger against the chain

The demo's three inspection commands ran on the run's ledger afterwards, with no mismatch:

| Command | Result |
| --- | --- |
| `pnpm orbit stats` | spend 7, tokens 5, transactions 7, pending 0, fees 0, income 6 |
| `pnpm orbit channels` | the channel at balance 0 with 4 withdrawn and its deadline at ledger 6392690, the close's ledger |
| `pnpm orbit reconcile` | checked 10, mismatches none |

`fees` is 0 because the facilitator paid both x402 fees. The seven stroops of spend are the inference call, the API call, the escrow hire and the four vouchers.

## Independent verification

`scripts/transfers.ts` lists the seven transactions with the transfers `pnpm verify` requires of each, and the build log names them. No transaction of this run is expected to fail. The one expected failure is the deliberately broken draft of the build log's Failed authorization recovery section, `c7eb5a4b210b0bc3bb1113057f7a0dee6441be1d8f7475c6bcdbc5b755f448a1`, which failed before any transfer.

## Earlier recording

[testnet-demo.cast](testnet-demo.cast) is the recording of 2026-12-21. It predates the buyer-fee retry and the close ceiling, and its transactions stay in the build log.
