# Build log

Node 24.24.0, pnpm 12.29, Rust 1.100.1, wasm32v1-none and Stellar CLI 30.1 were available. SDK 30 requires stellar contract build (plain cargo build failed). Minimal ping contract CDZRXW4WZ4ILQBZ6XBH3R253JHDRMJBWT4AFXCGBW4B2XW6HFX2EN4CL deployed on Testnet in 3cf778bbc68383d53d7c2bccd4f7db558454ca8f7a26a9b82a7a4696f61e9336.

Two new Friendbot accounts held native XLM only. scripts/probe.mjs signed a one-stroop exact payment with @x402/stellar. Coinbase verified and settled it, RPC getTransaction returned SUCCESS for 78ef968c5dbad875b7dce1bf53cca797779b1c59c4124c7c7cc4daef2dd18973. No USDC tested. Next up are escrow and channel validation.

Escrow CCPLJ23JT4F4AUX4KEHGJLBU54XOB6PQUG5SB727EGYKTLWZFVEYFJ54 deployed in 274febaf0cffb81cae8c4797d463cfa16eb44030ac8a7853642c061f7bdbbd76. cargo test -j1 passed one lifecycle matrix including both refund paths. Live invocations pending.

Upstream Stellar MPP demo at 59a6c8d9d0e46db58bc2e3cdbbd2332fbf3756b1 with one-way-channel 25dea1b303495a7a4184af7605bbb7671ff08da6 completed on Testnet. Channel CB4VLCWNVISY432K657WKYOEY2WZDHGEMUQVTOVU2QFJSC6J6O6K6MZT deployed in 334f211e8a5d13ffe46fbd113f736460c89c330f65a0cc6e00dc0e30eaffeb47. Two 0.1 XLM vouchers then a 0.3 XLM cumulative close, recipient transaction ada1b68194fecb2e0224c29a65f399736122b7dd8e477196caa6a43f0e3282ed. This validates upstream, Orbit streaming still needs testing.

## Orbit Testnet run (XLM)

scripts/smoke.ts invoked the CLI with a scripted HTTP model, scripted API and scripted specialist. Every payment was real Testnet XLM. Job 3f488b6b-33df-4652-833a-ea6396294495 spent three stroops before network fees.

| Operation      | Transaction                                                      |
| -------------- | ---------------------------------------------------------------- |
| x402 inference | 2811f70d329d69836f831d7fe8f906051813be7f8dcf7b2c97f2f20bde1dd7b2 |
| x402 API       | 131c5431e1c4d238005e07528509cd5dff1ed8eb8c8b9a0a3bc126cc6838ed29 |
| fund           | 7fd728a7eceea5154046d7656fc996560db358e0f80014127e86b01abb74eeab |
| deliver        | 3f34025bd4df6d178404920444e2a611fdb6c105bb13d92773a0ce69dc4d98c2 |
| accept         | 716087f9217117e2b9c36067b2902308e18b1ed3c7b0cd31bf25372e2cad97c2 |

Orbit receipt verified SUCCESS for all three escrow operations. Published MPP 0.7.1 failed with SDK 17 (returnValue.bytes) and its SDK 15 peer (unknown StellarValueType 3). Failed attempts left reservations pending. Pinned the upstream revision above. Orbit infer used channel CDVQD5PFR35HDXZJLUVBHXGY4HXGRSGCUWJ5EML5BFKROFTCIMEFCPKX deployed in 8dd33457644cccb88e2f39b6cececd7e83b6160025cdb215291ff4281b5ea5f8, stopped at two one-stroop vouchers, and the provider closed in 902315562ad9e33935cc7573a1077b9e00844b03459c1b52a825dc307a59e5a7. Generation used two fake one-token responses. No per-token on-chain hashes.

Vitest passed five local tests. Pending work includes live USDC, real model quality and refund on Testnet.

## Verification follow-up

On Testnet a separate fund 52164cb3975b91707d37374e9d6ddc9249fc506c7dd6584a07df246f7f92bd77 returned one stroop to the buyer after missed delivery in 33cd806a5b5c85413e50dbdf6f3cf228c66a71c864435a757f5b158955cc1ddc. The CLI reported a successful transfer. Review timeout remains unit-tested only. Both x402 transfers above matched token, payer, recipient and amount in RPC events. Orbit receipt reported SUCCESS for the MPP close.

Seven Vitest tests passed including cross-connection reservations and MPP price rejection. TypeScript and Biome passed. Rust lifecycle passed with explicit wrong-party authorization for each method.

## Current handoff

A clean git archive installed with the frozen lockfile using the local pnpm cache, ran the three-line simulated demo, typechecked and passed seven Vitest tests. pnpm verify independently returned SUCCESS for all 14 recorded Testnet transactions and matched the two purchase transfers.

Next run with funded USDC accounts and an assistant-prefill-capable model. Test the review-timeout refund on Testnet, add channel monitoring and reconcile ambiguous submissions before wider use. Confirm public access before submission.

## MLX baseline on Testnet

The local cache lacked weights. Online MLX fetched Qwen3-0.6B. With a fresh 100-stroop channel CC22AMHHA3EBPC6BA2D5335KKBNLYLBFZCTOLDI2AKYLWAG4XTYY74VP (deployment e75f8ddef6edcb2453361f10b024fa309d795776bb05b89523e2b9a3457cf4a4), ORBIT_MODEL set to Qwen/Qwen3-0.6B, ORBIT_PER_1K set to 0.0001 and ORBIT_CHUNK_PRICE set to 0.0000001, ran:

```sh
mlx_lm.server --model Qwen/Qwen3-0.6B --chat-template-args '{"enable_thinking":false}'
# Another terminal
scripts/demo.sh http://127.0.0.1:8080/v1 "Count to ten" 0.0000002
# Runs orbit serve --backend http://127.0.0.1:8080/v1 and orbit infer
pnpm close
```

Job 414f1e01-9eb0-4d7a-86fe-f179d9f3bf11 printed CountCount. Two separate real completions each reported one token and cost one stroop. Repeated text demonstrates the prefill problem. Initial close returned TRY_AGAIN_LATER during trustline setup. Retry closed in f361c34338ee59717be69674a815eb0c36cf00c6c55ffdf98d115d69f7760c5f. Eight Vitest tests passed. Keyless demo remains scripted. Next verify USDC and replace prefill.

## USDC on Testnet

Read name() from CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA and checked the issuer's derived Testnet asset contract ID. Horizon paths/strict-receive returned a direct native path. Provider trustline 8439e590b2804be36b69e50a96c4a5a97945672dc732efdb4649dddb5453527d and buyer trustline plus pathPaymentStrictReceive afca4660b536bde66ca73a5d215e6876ccb37de1286a027e12e201d0c888dc3a succeeded. Horizon effects showed 0.0004501 XLM for 0.001 USDC (0.001 XLM send maximum). No external credentials.

With ORBIT_CHANNEL unset, a separate USDC database and the same escrow, ran `pnpm smoke run --task 'Test Orbit' --budget 0.0000003 --json`. Job ec93b57e-e5fe-40ca-82f4-46cae7212435 spent three atomic units. Model, API and specialist scripted. Both x402 transfers checked against RPC. Next test continuous generation over XLM MPP.

| Operation    | Transaction                                                      |
| ------------ | ---------------------------------------------------------------- |
| USDC chat    | 24b2c5a891a2afe6c854da9ed143f5eb7ee55c80c3db5700219bd9a67873bf45 |
| USDC API     | 5b000b4330de4150f04647c728f4cf4c18ca28b4e53f43ccef7f73fb1dd24026 |
| USDC fund    | cde798167480baec0c9cb231de77fe8be8fa155f527c5593dbcd47149249f260 |
| USDC deliver | 2c886b8da64ec3cb320c5ba8b95900d55a3737f18d2f70c0eb49d4b5f253c37f |
| USDC accept  | d3c54206814980f8bd3e4a982152b49552b5e1f36cc87633a4c29277b3ed92b8 |

## One generation stream

Repeated the MLX command above and ran `scripts/demo.sh http://127.0.0.1:8080/v1 "Count to ten" 0.0000004` then `pnpm close`. Channel CASSE3RFML77C5ZPYHELYXH7RQHENMDNL57GIWSFYLOTYM7JTPF2FDGW opened in 8b446cd54aaee188bf6c57175b2e4fd4052394b62feb097d09a5785607aa01bc and closed in be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6. Job 294e9a8d-5faf-4e9c-a18a-f3fe40e9eff8 emitted "Count", "ing", " to", " ten" from one MLX POST. chunks=4, completionTokens=4, cumulative vouchers 1 through 4, cap=4 stroops. Stopped MLX.

The provider caps max_tokens before generation. One SSE response carries text and claim requests. Subsequent vouchers travel via separate MPP POSTs. Only the aggregate close settles on chain. Other backends can group tokens differently. Ten Vitest tests passed including simulated stream transport. Next reconcile all entries and monitor channel deadlines.

## Read-only operations

`pnpm orbit reconcile` returned checked=8 for XLM and checked=5 for USDC, both with empty mismatches (including provider income). `pnpm orbit channels` at ledger 6323688 showed zero balances, withdrawals of 2 and 4 and deadlines 6323649 and 6323674. Reclaim warnings tested with simulated ledger heights only. Twelve Vitest tests passed. Next exercise the review deadline on chain.

## Delivered work refunded after review expiry

Ran `pnpm exec tsx scripts/review-timeout.ts` on Testnet USDC. The scripted provider delivered before the 60-second due time. The buyer withheld acceptance, waited for a ledger timestamp at or beyond the 75-second review deadline, then invoked refund. The transfer event returned one atomic unit to the buyer. Job bf4ea2f4-f8bc-4a3d-84e7-6bba72a6916a shows reserved=1, actual=0 before fees. Reconciliation checked six USDC entries with no mismatches. Thirteen Vitest tests and the Rust lifecycle matrix passed. Next verify public setup.

| Operation           | Transaction                                                      |
| ------------------- | ---------------------------------------------------------------- |
| USDC review fund    | 9bb7fd8470ecff55eacb35221e4d8c8b5e6660f73115fc5fb67a4fda63cde929 |
| USDC review deliver | 938d08b7354c7f68b5dc581381c9c0119a2f02d7a09b07142441cdc505619aca |
| USDC review refund  | 4e97b3c4105cad9714bd98d7b0f999b91772c694951f4c05e539a91bd5a3189d |

## Public setup

Added contributor rules, MIT license, empty environment template, CI and a two-terminal walkthrough. The keyless demo remains simulated. Clean-clone and hosted workflow checks pending. Visibility stays with the owner.

## Verification handoff

Cloned the pushed feature branch into a clean directory, enabled Corepack, installed with the frozen lockfile and ran the README demo. It spent 1+1+1 simulated units and the two-unit simulated infer emitted HiHi. A second clean clone with a fresh project store downloaded workspace packages and passed install, demo, typecheck, lint and tests. The upstream prepare step reused nested dependencies.

Final local checks passed with scripts included in typechecking, clean Biome output, 14 Vitest tests (including simulated overproduction) and one Rust lifecycle matrix. `pnpm verify` returned SUCCESS for 28 transactions and matched four x402 transfers, both MLX channel payouts and the USDC review refund. The live model and Orbit provider are stopped. Other model servers and a live reclaim warning remain untested.

GitHub Actions runs 50422672532 and 50422673852 did not start their test steps. GitHub reported account billing or spending limits. Next resolve that account issue, rerun CI and have the owner confirm visibility before submission.

## Typed escrow

Rust lifecycle passed with typed errors, authorization failures, balances and all four Transition events checked locally. Testnet upload 7c77ce7dabe5f26b4522f9eb593eb471fb25a4f58e0ea2d6b18fb6bd64d4c1d2, deployment 091d7f17340208e011ad3a7750f59bf5b784cf4d34ac99599d4fc93ae6fd493f, new contract CCFJUMGXFC4D2Q6TVAQBWPCZEPMJMT7EH7WHYCNVRAJ7UYAV3KKXHQ6P. Use this ABI with the updated client. Scripted review test in progress.

## Quote boundary

15 Vitest tests passed locally including malformed quotes and simulated HTTP purchases. Demo receipts use an injected UUID verifier. Live providers require a transaction hash. Configuration is captured at startup. Next exercise recovery and repeat live purchases.

## Recovery and USDC

18 Vitest tests passed including a simulated third-poll confirmation, pending recovery, mismatch, replay and a version-zero ledger upgrade. Testnet USDC review refund returned one unit. A separate run spent three units before fees on chat, API and the new escrow. All services and specialist output were scripted. Next verify the complete transfer table.

| Operation      | Testnet hash                                                     |
| -------------- | ---------------------------------------------------------------- |
| Review fund    | 84c8f524700b9e0c9a6fbe1d17f2fa7b7d641f560ca6eaaf591fb14508d90c6e |
| Review deliver | 83febfbbf8dbd2ce555adabe626548301fb1e6848bc831e7f2e4254c5592ce1c |
| Review refund  | 528df7423b3812df8774ea21ed9a8d391f9347e1bfe6919dfb89442a182d2916 |

| Operation | Testnet hash                                                     |
| --------- | ---------------------------------------------------------------- |
| Chat      | 89800c1dc4f723787b776df2f9c463c8cfabd527a2c3fa8c3ade10877d4d7129 |
| API       | 65e2734c81d8bf9817cdcb05fe1f47a74b60e054b9b787337f33818ab63ba93f |
| Fund      | 8aa3b52be7e6a9566c18f521a5b691be1af235897158944288f392a04f8fbdaf |
| Deliver   | 68e96f4a759413de903ec3d31946dc42a43cc8d1f14a04e2892087266d782d12 |
| Accept    | a1c484ab45814cf7ebec9a8d9c4464bf7a724cbcf88edf671c106c6fd9a03435 |

## XLM rerun

Scripted Testnet services spent three stroops before fees. Reconciliation returned zero mismatches across five XLM and six USDC entries.

| Operation | Testnet hash                                                     |
| --------- | ---------------------------------------------------------------- |
| Chat      | 1cd9686c7206b81d8fb39c8d1a8d894269dd0cce56fb0b9f79dc920e7a44cdbc |
| API       | da86177956fbfeab51d0d7438d502a2aecdfac17173fda6449847fe9038d4cc2 |
| Fund      | 8e61d9fcf3b0e348c2d756a156b48816d2ed74108e7f8f7f80f0b18e2101b2b2 |
| Deliver   | 2430e20d415b46833d5c4e3eceb6be5d0bfa0470f9a7f5f45cf677dd0ad38207 |
| Accept    | f8b74f7f77be9e64728676ec6da96ae21464ed76f648d85c092c08df60ab5804 |

Local CI parity passed with 18 Vitest tests and one Rust matrix. Testnet verifier reported 43 transactions verified, 38 of 38 transfers matched including swap legs and channel refunds. Hosted billing remains outside the checkout.

## Missed delivery on the new escrow

A one-off Testnet runner skipped delivery after funding one stroop in f35d1d3b9048550de4ee153d5938c62f8d67e4d23e68700cd0370c52ac08c6f2. Refund 793a0ea2250c0cfe81992951edd3fcc38db88e4a99ce41394bc1db026b2da780 succeeded after the delivery deadline. Reconciliation checked one entry without mismatches. 19 Vitest tests passed including both refund proof sequences. SDK pay now returns the charge as amount in place of n.

## Submission checks

Frozen install and keyless demo passed with three simulated one-unit charges. Local `pnpm verify` passed TypeScript, Biome, 19 Vitest tests and the Rust lifecycle matrix. Testnet returned **45 transactions verified, 40 of 40 transfers matched**. A separate negative check changed the first expected amount in memory and verification failed on that hash.

On a disposable copy of the USDC ledger, simulated a pending API line by clearing its completion. Two `pnpm orbit settle` calls against live RPC returned settled and total spend remained three units. Third-poll timing used a fake RPC. No fresh live MLX or MPP run in this round. Hosted run 50447593379 still reported account payment or spending limits. Next resolve billing and rerun hosted CI.

## Receipt polling

Three recovery tests passed locally. A fake RPC returned NOT_FOUND, TRY_AGAIN_LATER and then a matching transfer for one signature. The SDK declares TRY_AGAIN_LATER for submissions only. The lookup case is defensive and was simulated.

## Funding deadline errors

The Rust lifecycle matrix passed locally with expired and current due times returning DeadlinePassed and equal or reversed future deadlines returning BadDeadlines. The error cases were tested locally. Stellar CLI uploaded and deployed the rebuilt contract on Testnet at CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF. The prior deployments above remain historical evidence.

| Operation | Testnet hash                                                     |
| --------- | ---------------------------------------------------------------- |
| Upload    | 17911cf918d6d4940d07414e16d33c2f26e07fe0f87e387040e38de6bf1801ff |
| Deploy    | 9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777 |

## Reproducible missed delivery

Ran `pnpm exec tsx scripts/missed-delivery.ts` on the new Testnet escrow with XLM. The scripted runner skipped delivery and waited for the ledger timestamp to reach the 60-second due time. The buyer recovered one stroop. Job 38fc5999-d29d-412c-bfd7-5745ba85fd29 recorded reserved=1 and actual=0 before fees. Reconciliation checked one entry with zero mismatches.

| Operation  | Testnet hash                                                     |
| ---------- | ---------------------------------------------------------------- |
| XLM fund   | 82ee254fcb920f72bfca5fd7b200ca71e023c13a83982acf4ef7cf560faf8330 |
| XLM refund | 3cf62bce1a43a4dbc03f1184f74fe40acf883a899f09e71627daf1d608b8d021 |

Local `pnpm verify` passed TypeScript, Biome, 19 Vitest tests and the Rust lifecycle matrix. Testnet returned **49 transactions verified, 42 of 42 transfers matched**. The review-timeout and acceptance evidence is from earlier deployments. Hosted CI billing remains the last reported blocker. Next rerun hosted checks once available.

## Escrow mutation checks

Local cargo test --locked -j1 passed the lifecycle matrix. Removing the stored delivery and allowing Released refunds each failed it independently. The test reads through the existing storage getter and funds a second task before the attempted refund. No production contract change or redeployment. Next verify sponsored recovery.

## Sponsored hash probe

Two live one-stroop XLM submissions through the facilitator succeeded. The second signed draft (593db153…abdf2) returned NOT_FOUND. Its inner transaction became c74b02ea…46676 with a new source and time bounds. The signed Soroban authorization XDR was identical. The fee-bump envelope below is the RPC proof. Recovery needs to find that envelope even without a header.

| Probe            | Testnet envelope                                                 |
| ---------------- | ---------------------------------------------------------------- |
| First submission | 14484fc0d0c981c2d3432b37c46665a8844e6549fb5c17c83f0cc2a61c39cfc6 |
| Hash comparison  | a71346847b1bf6be82bb85191e02b9dfcdf7d5bcdf1f31d721324620df9913b0 |

## Lost response reproduction

The in-process provider in scripts/lost-response.ts deliberately stripped payment-response after live facilitator settlement. Line f45c833d-705d-4440-bc41-63c1477883cf held one pending stroop and a second reservation hit Budget exceeded. Settlement found Testnet envelope 09d0f4e1c759fc47364fbf7d0e60399a9c002b833e02478553c17e390a50515f and verified the one-stroop transfer. Pending fell to zero, spend became one and release returned settled. A paid stroop still counts against the job cap.

24 Vitest tests passed locally. Fake RPC and facilitator responses cover missing and malformed headers, transport loss, expiry, incomplete history, on-chain release attempts and forced legacy release. Next run full verification.

A separate one-off run simulated a second 402 without forwarding the signed request. Live Testnet RPC passed authorization expiry ledger 6327309. Release of 11324511-b67b-45aa-acc7-ce26f22542c7 returned released with spend and pending both zero. A new one-stroop reservation succeeded in the same capped job. There is no submitted transaction for this case.

Local pnpm verify passed TypeScript, Biome, 24 Vitest tests and the Rust lifecycle matrix. **52 transactions verified, 45 of 45 transfers matched** on Testnet. The escrow deployment is unchanged. Recovery still depends on retained RPC history. Next check hosted CI availability.

## Review follow-up

Checked all three balances immediately after the rejected refund, the stored asset and exact WrongState for repeat refunds. Local Rust lifecycle passed. Tests use load inside the contract environment, so the deployed ABI stays unchanged. Hosted run 50452181342 was blocked before tests by account payments or spending limits. Next rerun hosted checks once billing permits.

## Paginated recovery

The original fake advanced oldestLedger with each page. The corrected review confirmed that this synthetic failure did not reproduce real RPC behavior. All 10 recovery tests passed afterward, including refusal when the first page starts too late. A one-off run of scripts/lost-response.ts limited Testnet RPC responses to one transaction per page to exercise cursors. After simulated header loss, settle followed 44 cursor requests and verified a real one-stroop XLM transfer in 088978d25fbc84e4ae897c872a668429784f9745704d39ad22a74ecfe046e1e6. Line b1fb0e48-637d-447f-b2da-80703b4c8c92 went from one pending to zero. The normal page limit remains 200. Next guard same-job retries.

## Same-job purchase retries

With a simulated lost response and budget for two purchases, the second pay stopped before quote or signature. Settlement counted one payment and a third pay succeeded. Two overlapping calls sent only one signed request in a separate local test. Standalone CLI purchases create independent jobs.

Local pnpm verify passed TypeScript, Biome, 28 Vitest tests and the Rust lifecycle matrix. Testnet returned **53 transactions verified, 46 of 46 transfers matched**. No contract change or redeployment. Next check hosted CI availability.

## Failed authorization recovery

A one-off Testnet runner rebuilt a signed one-stroop XLM draft with the recipient as transaction source and reduced the instruction budget to one. Transaction c7eb5a4b210b0bc3bb1113057f7a0dee6441be1d8f7475c6bcdbc5b755f448a1 failed at ledger 6327716. Both commands waited before expiry at 6327726. At 6327729 settle reported the failure and recommended release. Release saved the hash on line 9bce883b-8179-417f-989a-66bfad446aff and reduced pending from one to zero with zero principal spent. Network fees are separate.

All 16 recovery tests passed locally, including a later success after failure with a fake RPC only. Next check pagination and draft reconciliation.

## Pagination recheck

All 17 recovery tests passed, including a three-page fake RPC with the same node retention floor on every page. Commit 97d7a97 remains in place. Next check pending draft reporting.

## Pending draft reconciliation

An unlocated pending draft now reports only "draft not yet located". The fake RPC test confirmed zero transaction lookups and zero history scans during reconciliation.

Local `pnpm verify` passed TypeScript, Biome, 34 Vitest tests and the Rust lifecycle matrix. Testnet RPC verified 53 successful transactions and one expected failure, with 46 of 46 transfers matched. No contract change or redeployment. Next check hosted CI availability.

## Two-terminal walkthrough recording

Recorded the README walkthrough with two terminals on 2026-12-19 from 18:52 to 18:55 HKT: a new funded Testnet XLM channel, a separate ledger and a local `mlx_lm.server` serving Qwen/Qwen3-0.6B behind `pnpm orbit serve --backend http://127.0.0.1:8080/v1`. The provider terminal ran `serve` and `pnpm close`. The buyer terminal ran `infer`, `stats`, `channels`, `reconcile` and `pnpm verify`. Every payment was real Testnet XLM.

| Operation                           | Transaction                                                      |
| ----------------------------------- | ---------------------------------------------------------------- |
| Channel open, 100 stroop deposit    | 5ac1292d22c7ff48361f919cb611193945e1d830c2928239b08f1cdc92f02660 |
| Channel close, cumulative voucher 4 | a9bc5f296b2bcb444c382070d41e8f46e7d33c8a5e91a590e5f0698e748395b2 |

Channel CAI2QVN3TGFDTLUQFPRHGMQLIZDMIBXKQJGWWWWN6SPWNKJD67QMBAYJ opened with a 100-ledger refund waiting period. `pnpm orbit infer --task "Count to ten" --budget 0.0000004` ran job e02bbbd5-f37b-4e10-9769-d9fe01af0391 as four one-token chunks with four cumulative vouchers. Each voucher reserved and spent one stroop, so chunks=4, completionTokens=4 and cap=4 stroops. `pnpm orbit stats` showed spend 4 and pending 0. The provider then closed the channel once at ledger 6330798. `pnpm orbit channels` showed balance 0 and withdrawn 4, and `pnpm orbit reconcile` checked five entries, the four vouchers and the close, with no mismatches.

RPC events checked after the recording show the open moving 100 stroops from the buyer to the channel, and the close moving 4 stroops to the provider and 96 back to the buyer. `pnpm verify` in the recording passed with 53 successful transactions and 46 of 46 transfers matched, before these two were added to the evidence table. In the video the keystrokes were typed by a script at human pace; every command and its output came from that live session.

## Clean archive rehearsal

On 2026-12-21 HKT, exported `origin/main` at e2a93e397cf7c566f808a00caef4242fc862b45f with `git archive` into a fresh directory and followed the README path with Node 24.24.0 and pnpm 12.29.0. Timings were: `corepack enable` 0.070 s, `pnpm install --frozen-lockfile` 1.591 s, `pnpm demo` 2.266 s, `pnpm demo stats` 0.901 s, `pnpm demo job show JOB_ID` 0.909 s, `pnpm demo receipt LINE_ID` 0.903 s, `pnpm demo infer --task "Hello" --budget 0.0000002` 0.945 s and `pnpm verify` 126.114 s. Installation reused workspace packages from the local pnpm store, so it is not a cold-network download measurement.

Every step exited zero. The simulated run created job 8b0697a2-f959-42a4-a6ed-6f81eb1bad89 and spent three one-unit lines. The simulated infer run emitted `HiHi`. Verification passed TypeScript, Biome, 34 Vitest tests and the Rust lifecycle matrix, then reported **55 successful transactions verified plus one expected failure, 49 of 49 transfers matched**. Next implement and prove channel dispute monitoring and reclaim.

## Channel administration and live dispute monitoring

On 2026-12-21 HKT, tested buyer administration and recipient monitoring against fresh Testnet one-way channels built from the pinned upstream commit. Both channels used a 100-stroop native XLM deposit. No production keys were used.

### Buyer reclaim path

Channel CAA743WRLMJ33B3SIS3SLX4R4XTWEJEF6PKW3QOWSTED47Q4KELJ6B4Y used a five-ledger refund waiting period. Repeating `close-start` after the deadline was visible printed `already-closing` and sent no transaction. Calling `reclaim` before deadline ledger 6356236 exited nonzero with the remaining ledgers. After the deadline it recovered all 100 remaining stroops and the channel reached balance 0, withdrawn 0.

| Operation            | Testnet hash                                                     |
| -------------------- | ---------------------------------------------------------------- |
| Channel open         | 0e1c32874b3c46a04f12f3f70ff10e1b1e7cd1fee30b33ff4b534720a948bcaa |
| Buyer close-start    | 93a163bac88d85aeb92edd512d12ccd08d4c0c6520d170388ff6205e6a464b32 |
| Buyer reclaim refund | 8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561 |

### Recipient monitor during dispute

Channel CB5HRYGLYXQE26K4SUL4CKJXCCWH3RNREDEPRA2VVPN24H2PXLV5POT3 used a twenty-ledger refund waiting period. A live `pnpm orbit serve` process was connected to a scripted SSE backend, not a real model. The buyer ran one inference job that produced two chunks and two cumulative one-stroop vouchers. While the provider was still serving, the buyer invoked close-start. The recipient watcher saw the close event at ledger 6356280 and automatically submitted the latest cumulative voucher. The close transferred 2 stroops to the provider and returned 98 stroops to the buyer. `pnpm orbit reconcile` checked three entries with no mismatches.

| Operation                 | Testnet hash                                                     |
| ------------------------- | ---------------------------------------------------------------- |
| Channel open              | 7b1c2bf49e014f7398cbb1f819a71cb846147ad735e0c90477ad6ff5d320bc26 |
| Buyer close-start         | 793db4b6c1c2977b53646d769e377ea3e41b356d7fbbb96dc602faa8bccae03f |
| Automatic recipient close | 789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541 |

The monitor is real but narrow: it protects only the configured channel while `pnpm orbit serve` remains running. There is no hosted watcher, independent deployment or Mainnet operation. The scripted backend proves payment handling and settlement timing, not model quality.

Local `pnpm verify` passed TypeScript, Biome, 41 Vitest tests and the Rust lifecycle matrix. Testnet RPC verified **61 successful transactions plus one expected failure, with 54 of 54 transfers matched**. Next open the pull request and prepare the submission text and timed demo script.

## Submission package draft

On 2026-12-21 HKT, drafted `docs/submission.md` in the first person plural with the verified counts, representative contract and transaction evidence, simulation boundaries and next steps copied from this log. Revised `docs/demo-script.md` into a three-minute two-terminal shot list whose live path uses a real local MLX server and buyer close-start followed by automatic recipient close. The script labels jump cuts, prohibits cached output and ties each shot to a judging question. No new chain claim was added in this step. Next perform final consistency review, rerun required checks and update the pull request.

## Hosted CI remains blocked

Pull request 6 at commit 9dea7d7108877eb8f77060f47e999a75119f39a3 triggered hosted runs 50688293845 and 50688299435. Both failed within seconds before any runner name or test step was assigned. This is consistent with the earlier account billing or spending-limit blocker, not with a test failure. Local `pnpm check`, `pnpm lint`, `pnpm test` and `cargo test --locked -j1` passed immediately before the commit. No evidence table change was made. Next leave hosted CI as an owner account decision and perform the final repository consistency review.

## Pull-request review hardening

On 2026-12-21 HKT, addressed the first review of pull request 6. The serving path now initializes the channel monitor before opening paid routes. Initial channel-state reads retry up to ten times, fifteen seconds apart; if they stay unavailable, startup fails instead of accepting unprotected vouchers. A unit test covers a rejected first read, recovery, watcher startup and a later close event, while another proves the listener is not opened when initialization fails.

Close recovery now treats a null retry result as ambiguous. If the upstream helper cannot return a hash because the close already landed, Orbit reads channel state and uses a stored confirmed close hash when available. Otherwise it scans channel contract events for a withdraw correlated with the final close event, falling back to verifying that an ambiguous withdraw transaction invoked `close` on the same channel. Income and the close receipt are written together in one idempotent SQLite transaction. Against the already closed watched Testnet channel CB5HRYGLYXQE26K4SUL4CKJXCCWH3RNREDEPRA2VVPN24H2PXLV5POT3, the recovery scan returned automatic close `789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541`, amount 2 stroops, ledger 6356282. This was a read-only chain proof using a scratch in-memory ledger with a manually seeded two-stroop cumulative record; it created no new transaction. Automatic recovery still requires local cumulative state and, when no confirmed hash was stored, RPC event retention covering the close.

The review's smaller correctness items are also pinned: `close-start` and `reclaim` command mapping, the simulation guard, administration hash persistence before broadcast, rejection of non-PENDING broadcast status, reclaim exactly one ledger early, listing channels known only from administration records, the default ten close retries and receipt recovery for a zero-balance closed channel and zero-payout close receipt recording without income. Mutation checks were run locally by temporarily reversing each named review defect: the watcher-startup, close-recovery, CLI-mapping, hash-ordering and reclaim-boundary mutations each made its targeted test fail, and the restored tree then passed.

Local `pnpm verify` passed TypeScript, Biome, 58 Vitest tests and the Rust lifecycle matrix. Testnet RPC verified **61 successful transactions plus one expected failure, with 54 of 54 transfers matched**. No evidence table change or new Testnet spend was needed. Next update the pull-request description and final submission result.

## Second review hardening

On 2026-12-21 HKT, addressed the second pull-request review and the automated follow-up findings at head 5a712964770829721f1a5ebf591164ba24b38195. Close-payout recovery now walks bounded 10,000-ledger event windows because a short or empty sparse RPC page is not proof that the requested range ended. The scan also includes the latest ledger by using an exclusive end bound one ledger after it. Provider startup validates pricing before watcher startup and stops the watcher if listener construction or an asynchronous bind fails, so a failed provider does not keep polling without a listener.

New regression tests pin two mutation survivors named by the reviewer: a FAILED channel-administration transaction rejects instead of being treated as landed, and separate monitor tests show that a non-close channel event does not start settlement while a close event does. The administration test preserves the intentional pre-broadcast hash audit record but requires the error path rather than a returned confirmation. The monitor retry defaults now come from exported constants rather than duplicated literals, and the default-attempt test uses the same constant. The architecture notes record the intended behavior after retry exhaustion and after about 60 seconds of administration polling: the monitor stops spending and waits for another close event or operator action, while administration reports `Check pending` rather than guessing either chain outcome.

Mutation checks were run locally by temporarily reversing each named defect. The FAILED-is-landed mutation, close-on-any-event mutation, stop-after-first-event-window mutation and missing listener-error cleanup mutation each made its targeted test fail; the restored tree then passed. The read-only Testnet recovery scan was repeated against channel CB5HRYGLYXQE26K4SUL4CKJXCCWH3RNREDEPRA2VVPN24H2PXLV5POT3 and again returned `789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541`, amount 2 stroops, ledger 6356282. No new Testnet transaction or spend was created.

Local `pnpm verify` passed TypeScript, Biome, 64 Vitest tests and the Rust lifecycle matrix. Testnet RPC verified **61 successful transactions plus one expected failure, with 54 of 54 transfers matched**. No evidence table change was needed. Next update the pull request and final result for the second review.

## Provider bind failure hardening

On 2026-12-21 HKT, addressed the automated review finding that a channel-enabled standalone provider could stop its watcher after an occupied-port error yet still exit successfully because `serve` resolved before Node finished binding. `serve` now resolves only after the listener emits `listening`. A synchronous listener setup failure or asynchronous startup error stops the watcher and rejects, so the command failure handler prints the error and sets a nonzero status. The CLI no longer performs a redundant second listening wait.

The regression test `serve stops its monitor when the listener fails during startup` now requires both rejection and watcher cleanup. Temporarily replacing the bind wait with a no-op made that test fail with exit 1; restoring the wait made it pass. Local `pnpm verify` then passed TypeScript, Biome, 64 Vitest tests and the Rust lifecycle matrix. Testnet RPC verified **61 successful transactions plus one expected failure, with 54 of 54 transfers matched**. No new transaction, evidence table change or spend was needed. Next push the fix and check the automated re-review.

## Review follow-up regression tests

On 2026-12-21 HKT, after pull request 6 was squash-merged as `c62f87c4`, added the two follow-up regression tests requested by the second reviewer on branch `test/review-followups`. The production behavior was already correct in both cases, so no implementation fix was needed. `channel monitor rejects when every initial state read fails` proves that exhausted initialization retries reject before any watcher or close attempt is registered. `serve stops its monitor when listener construction throws` pins the synchronous listener-construction cleanup already present in the merged provider startup path.

Each mutation was checked locally. Replacing the exhausted-state failure with a no-op stop function made the first test fail with exit 1. Removing watcher cleanup from the synchronous listener-construction error path made the second test fail with exit 1. The restored tree passed both targeted tests. Local `pnpm verify` then passed TypeScript, Biome, 66 Vitest tests and the Rust lifecycle matrix. Testnet RPC verified **61 successful transactions plus one expected failure, with 54 of 54 transfers matched**. No new transaction, evidence table change or spend was needed. Pull request 7 was opened without merging it. Hosted run `50695415268` then failed in 20 seconds with zero steps and no logs, consistent with the existing account billing or spending-limit blocker rather than a test failure. Next review the pull request and resolve the hosted CI account blocker.

## Guided Testnet setup and demo

On 2026-12-21 HKT, added a guided live evaluation path on branch `feat/demo-and-setup`. `pnpm setup:testnet` now creates two throwaway Friendbot-funded Testnet accounts, builds the pinned upstream one-way channel contract, deploys a fresh 100-stroop channel, writes shell-exportable mode-0600 configuration outside the checkout and gives each fresh buyer an isolated SQLite ledger. `pnpm demo:testnet` loads that configuration, starts scripted local inference/API backends, performs real x402 and escrow settlement, streams four scripted deltas through cumulative MPP vouchers and closes the channel. Service output is scripted; settlement is real Testnet XLM.

A fresh recorded rehearsal used buyer `GAG5XKO2FU4YHE5M66UIB5EC2YGAUIIACTNOYCZZB2KZSIJ77VYG6T4P`, provider `GCYK3QA5E6QWEAUUCESMDXGLWZZ2EO7PQA7QZEGPTVNPGQRDYYZSGQM2` and channel `CAJIGUHLLG7LEQAGEO6JOR54Z3BJCA7HCAIHIMQCEQQWK632GRQE6VY6`. Its public evidence is:

- channel constructor deposit `3e391367338a435af7c75080940eeda011ad216dbd491899af30bc8dab1b9154` — 100 stroops from buyer to channel;
- x402 inference payment `d153a2c8e248cfe61810d337c88b43d3e4d235c5cefff15b11465cb3aaee6e0e` — 1 stroop from buyer to provider;
- x402 API payment `0d83df7307882b24e3453f49367a26dc5f87fe8f45e88dc379a0167a59d8867b` — 1 stroop from buyer to provider;
- escrow fund `783fe5f5a5f26f02dfaed1921d27be84e68f8c089edaee7c9420fc5503fed4e8` — 1 stroop from buyer to the current escrow contract;
- escrow delivery `1d2f2e506028f4cb571e2ea355db12b565f4a4e84ac04bbeb3f58a62242e19d6` — state transition with no token transfer;
- escrow acceptance `95077ea16b2391e895294c26a02f5a794ad665560883dbdab00f3e5e02e9605f` — 1 stroop from escrow to provider;
- aggregate channel close `58269582e70bef7ba8a912d76a2cd2adcbfaacc23ee0ece30c2f341ef67773d9` — 4 stroops from channel to provider and 96 stroops returned to buyer.

The terminal recording is committed at `docs/evidence/testnet-demo.cast`, and a judge-facing evidence page was committed at `docs/index.html` (since moved to https://orbit.calpa.me/). No secret was printed in the recording. The first recording attempt exposed a real reliability defect: the facilitator/provider could return an invalid paid response before any transaction was broadcast, causing the guided job to stop even though the signed payload was still recoverable. `Orbit.pay` now retries a failed paid response once with exactly the same signed payload; it never signs a second payment for that retry. The regression test was red before the fix and green after it, while the overlapping-payment test now pins that repeated attempts use one payload rather than merely counting HTTP requests. The retry remains bounded by the existing draft settlement and release recovery path when both attempts fail.

Setup now checks for the Stellar CLI and Rust `wasm32v1-none` target before funding accounts, and the deployer secret is passed to the Stellar CLI through process environment rather than as a command-line argument. A separate full setup command after that change completed successfully and produced channel `CCIJ65OSV274AV4AVMDK5C6V7GMPHF2ISKNJEI2JCP55UXIHFLDSZN2S`; that environment was only a setup smoke test and is not part of the evidence table. Local `pnpm verify` passed TypeScript, Biome, 74 Vitest tests and the Rust lifecycle matrix. Testnet RPC verified **68 successful transactions plus one expected failure, with 61 of 61 transfers matched**.

## Guided demo review hardening

On 2026-12-21 HKT, automated review of pull request 8 found eight guided-path edge cases. The follow-up makes an explicitly selected environment file authoritative for managed Orbit keys, replacing stale wallet or ledger values and clearing absent channel or inherited RPC settings while preserving independent emergency-stop and simulation state. Setup now validates output and ledger destinations before funding, rejects directories and direct or parent symlinks into the checkout, writes a hidden mode-0600 recovery configuration before Friendbot funding and atomically publishes the final configuration after deployment. If deployment succeeds but final publication fails, the recovery file is refreshed with the channel ID instead of stranding the deposit without keys.

The scripted streaming backend now honors `max_tokens`, so a one-stroop stream budget completes after one paid delta instead of overproducing and aborting before close. One direct backend test and one streaming-provider integration test cover that path. Setup prints the correct `--env` argument for custom output paths, and setup/demo inspection commands shell-quote paths containing spaces. The keyless demo still prints the guided summary for a new run, but `job show` and explicit `--json` now preserve the full saved job output.

A live `--no-channel` smoke setup using an output path containing a space completed successfully, wrote mode-0600 configuration, printed a copyable quoted next command and removed its recovery file. Passing an existing directory as output failed before any funding. That smoke test created only throwaway Friendbot-funded accounts; no payment evidence or transfer-table entries were added. A second automated review pass then noted that a custom `ORBIT_RPC_URL` written into the selected file was silently dropped, and that the initial recovery file lacked the voucher-signing commitment keys if both later writes failed. File-provided RPC endpoints are now honored as managed configuration with a regression test, and the initial recovery file always carries the commitment keys so a deployed channel remains fully operable even in that double-failure case. A final review pass noted that a blank `ORBIT_RPC_URL=` line, as shown in the example environment, passed an empty URL to the RPC client; the SDK configuration now normalizes blank values back to the SDF Testnet default with a regression test. Final local `pnpm verify` passed TypeScript, Biome, 83 Vitest tests and the Rust lifecycle matrix. Testnet RPC verified **68 successful transactions plus one expected failure, with 61 of 61 transfers matched**.

## Setup money-step review tests

On 2026-12-22 HKT, the first human review of pull request 8 required automated tests for the money steps in `scripts/setup-testnet.ts`. The flow is now exported as `setupTestnet` with the command runner, fetcher, secret writer and cache injectable, and `tests/setup-flow.test.ts` pins four moments: the pre-funding recovery file carries the voucher commitment keys, the deployer secret reaches the Stellar CLI through process environment, preflight checks complete before any Friendbot funding, and a failed final publication leaves a recovery file naming the deployed channel. Each test was verified red against its named mutation and green on the real flow.

Four review notes were fixed in the same round: the x402 retry loop now covers only the network and receipt-validation step, with ledger writes once after the retry boundary so a failed write is never retried as a payment; the preflight error and README state that rustup inspects the toolchain selected by `RUSTUP_TOOLCHAIN`; `assertSecretOutputOutside` requires an explicit repository argument; and environment values containing `!` are refused because they cannot be written safely for interactive shells.

One follow-up finding from the same round: `import.meta.main` only exists in Node 24.2 and later, so command entrypoints guarded by it silently exited on earlier runtimes advertising only Node 24. Entry detection now compares the real invoked path against the module URL, which is version-independent, and a smoke test spawns both guided commands and checks their usage output. The fix was verified manually on Node 22.14.0, a runtime without the feature: the path-based guard prints usage while the `import.meta.main` guard exits silently.

## PDCA polish round

On 2026-12-22 HKT a self-directed improvement round audited the judge experience. Findings and outcomes: the submission text still cited 83 tests although the suite had grown, and a missing guided-demo environment file produced a raw ENOENT rather than guidance. `readEnvFile` now explains that the file is absent and names `pnpm setup:testnet` or `--env PATH`, with a regression test. The recording script notes that `pnpm setup:testnet` automates channel preparation. Most importantly, the exported setup flow was smoke-tested live end-to-end after its refactor: fresh Friendbot funding, pinned channel build and deployment, guided demo with real x402 and escrow settlement, four vouchers, one aggregate close, then reconcile reporting 10 checked receipts with zero mismatches. Those smoke transactions used throwaway keys and are not part of the evidence tables. The suite is now 89 Vitest tests in 7 files.

The second review of pull request 8 noted that the recovery-hint write after a paid x402 response could be deleted with the suite still green, although the recovery path reads that hint to locate the facilitator transaction directly. The new test `a paid response stores the transaction hash as the recovery hint` drives `Orbit.pay` against a fake paid response and asserts the stored draft hint equals the transaction hash; deleting the write turns it red (`expected null to be` the hash) while the real code passes.

## Production-hardening PDCA round

On 2026-12-22 HKT a production-readiness round audited dependencies and network behavior. Findings and outcomes: `pnpm audit` reported a high-severity memory-exhaustion denial of service in `ws` below 8.23 (GHSA-37g9-w4hg-h9qr), reached transitively through the payment-channel dependencies; `pnpm-workspace.yaml` now overrides `ws` to 8.23.2 and the audit is clean. The payment-required probe, the payment-bearing x402 fetch and the MPP stream request had no timeout, so a hanging server could stall a payment job forever; each now carries a bounded default signal (30 seconds for the probe, 120 seconds for the payment fetch and stream, coherent with the serving caps) with a caller-supplied signal always winning. Two regression tests in `tests/recovery.test.ts` assert the probe and payment-bearing fetch carry live timeout signals; each was verified red when its timeout line was removed and green on the real code, with byte-clean restore. The channel stream timeout is not separately unit-tested because the streaming harness replaces the voucher client wholesale; coherence with the 90-second serving cap is documented in `docs/architecture.md` instead. Ledger concurrency and log hygiene were audited and needed no change: the ledger already sets a five-second busy timeout and no secret material is logged. The suite is now 92 Vitest tests in 7 files.

## Paid-fetch deadline round

On 2026-12-22 HKT the third review of pull request 8 found two defects in the paid x402 fetch, both made reachable by the fixed deadline of the previous round. A body that could not be read after a valid receipt was turned into a null output, so the job finished with the charge and no result and the CLI reported a successful purchase. And the 120-second buyer deadline was shorter than the provider's own sequential budget of 90 seconds for facilitator verification, 90 seconds for settlement and 60 seconds for backend inference, so a response the provider still delivered in time could be cut off, after which the same-payload retry is rejected as an already credited transaction and the output cannot be fetched again.

The default deadline is now derived from the quote: twice its `maxTimeoutSeconds` plus those three provider deadlines and 60 seconds of transport headroom, which is 7 minutes for the standard 60-second quote and never below 5 minutes. The provider timeouts are named constants in the rails package, so the deadline follows any change to them. A caller-supplied signal still passes through unchanged, and no default is created when one is given. After a valid receipt the purchase is treated as paid and is never retried: a body that cannot be read raises an error that points at `orbit settle` and leaves the reservation pending for that command, which confirms the transfer and closes the line with the charge recorded. It cannot bring the output back, so the error says the output is unavailable instead of promising it. In simulated mode, where receipts cannot be settled, the line is released instead. A body that arrives but is not JSON, such as the provider's own 502 text, still settles within the call and reports the provider failure.

Five regression tests in `tests/recovery.test.ts` cover the round, and the suite is now 97 Vitest tests in 7 files. `the voucher fetch carries a timeout signal` pins the line the reviewer found missing, through a stubbed fetch that answers a bare 402. `the paid fetch deadline outlasts the provider's declared budget` checks that the deadline exceeds the provider's sequential budget and grows with the declared budget. `a caller signal replaces the derived deadline` checks that a caller-supplied signal reaches the paid fetch unchanged and that no default is created. `a paid body that cannot be read is an error, not a null output` delivers the receipt, cuts the body with a 10 ms caller signal in both ledger modes, checks that nothing is bought twice and that `orbit settle` then closes the line. `a paid body that is not JSON still settles and reports the failure` guards the boundary between an unreadable body and a non-JSON one.

Each change was verified red against its mutation in a clean export, one at a time, with the file restored and compared by hash afterwards: removing the body-read fix fails the unread body test, replacing the derived deadline with 120 seconds fails the deadline test, removing the voucher timeout signal fails the voucher test, replacing the caller signal with the default fails the caller signal test, and treating every non-JSON body as unreadable fails the non-JSON test. Typechecking, lint and the Vitest suite pass on each of the three commits, and the locked Rust test passes; no Rust source changed. Nothing in this round was run against Testnet: the new behaviour is buyer-side timeout and error handling, exercised against stubbed responses, a mocked quote probe and a mocked chain. The recorded transactions in this log are unchanged, and the read-only verifier still reports 68 successful transactions plus one expected failure, with 61 of 61 transfers matched.

## Fee-ceiling fallback round

On 2026-12-22 HKT, from 22:04, every x402 purchase in the guided Testnet demo failed. The public facilitator answered the sponsored payment with `invalid_exact_stellar_payload_fee_exceeds_maximum`: the fee it derived from the simulation, 75999 stroops in the traced run, was above the 50000-stroop ceiling it applies to the fees it sponsors. Nothing was broadcast, so the lines stayed pending for `orbit settle`. The ceiling is the reference facilitator's default in `@x402/stellar` 2.34.0 and is not published on its `supported` endpoint.

The provider now offers each payment twice, with the fee sponsored and with the buyer paying it. The SDK takes the sponsored offer first and retries once with the buyer paying the fee only for that refusal, from verification or from a settlement that stopped before broadcasting, or when its own simulation of the signed draft already exceeds the ceiling. The retry reuses the sponsored authorization unchanged, so there is still one signature to redeem, and the buyer signs and pays for an envelope whose source is the buyer. The provider verifies that envelope and broadcasts it itself, because no public facilitator settles it. The draft row is replaced in place, so `orbit settle` and `orbit release` are unchanged. A refused buyer-fee payment ends with an error that names `orbit settle`. Schema version 4 records the route and the stroops charged on each line, read from the submitted envelope at settlement; `orbit receipt` repeats them and `orbit reconcile` reports a line whose record disagrees with its transaction. See [the decision](decisions/009-buyer-paid-fee.md).

A guided run on 2026-12-23 HKT with fresh Friendbot-funded keys settled both x402 payments through the retry and then stopped at the channel close:

- x402 inference payment `6d04e254d964102379f3fb805cecb7d2458a3f4132f79c566944ad0dbfe83386`: 1 stroop from buyer to provider, the buyer the fee source, 95580 stroops charged;
- x402 API payment `d3f5747b46944ae0179f2b5a614de77e68bc22ef7ca940f55eece34ed8d09678`: 1 stroop from buyer to provider, the buyer the fee source, 96729 stroops charged;
- escrow fund `81de4e6e38e088e6d7904608e81c11a248596a5190b025496b6622a50fbae65f`, deliver `a3e1e15a8f98db68f1fb09f9afe445efe2d49ac48eb748505c821e3f2eb3f7e1` and accept `21df70b4b63c4bfcecb1ec70ad7ba32b8c0e4f8262a19c15f7072bb4e9711bb3`;
- four cumulative vouchers streamed, and the close refused before signing: the pinned MPP build derives a close fee of 47417639 stroops and refuses anything above its 10000000-stroop ceiling. That run's vouchers are unsettled until the channel is closed. Testnet resource fees in this run were far above those of the earlier guided run: the escrow fund was charged 202522770 stroops.

The run's ledger records both x402 lines as paid by the buyer, 192309 stroops of fees under `stats`, and reconciliation matched the fee records to the two transactions; its one mismatch is the unsettled channel.

The suite is now 116 Vitest tests in 8 files, and `pnpm verify` passes on a clean export: TypeScript, Biome, Vitest, the locked Rust test and the independent check of 73 recorded transactions with 65 of 65 transfers matched. Each change was verified red against its mutation in a clean export, one at a time, with the file restored and compared by hash afterwards, and the unmutated export passed before and after. Never starting the retry fails `a fee-ceiling refusal retries once with the buyer paying the fee`. Starting it again after a lost connection fails the same test, which counts one signature per route. Removing the simulation check fails `a simulated fee above the ceiling skips the sponsored request`. Starting the retry on any other refusal fails `only the fee-ceiling refusal starts the buyer-fee retry: another verification refusal`, and treating a settlement that had broadcast as retryable fails its broadcast case. Recording the wrong route on the line, leaving it out of the receipt, sending a buyer-fee payment to the facilitator, leaving the sponsored draft in place and dropping the reconciliation check each fail the test that pins that line.

## Second review round

A second review on another machine mutated the buyer-fee path and found four changes the suite did not notice. Each has a test now, and each test has a mutation of its own, red on a clean export with the control green before and after:

- A settle that is never confirmed answers with its hash: `getTransaction` answers `NOT_FOUND` throughout and the poll's wait is a recorder, so the answer carries the broadcast hash with `settle_exact_stellar_transaction_unconfirmed` after one send and 41 lookups. Dropping the hash from that answer fails `a settle that is never confirmed answers with its transaction hash`.
- A simulation that succeeds without the payer's transfer: seven near misses, no event, another payer, another payee, another amount, another contract, a system event and a diagnostic event, are each refused with `invalid_exact_stellar_payload_no_transfer_events` by `verify` and by `settle`, with nothing sent or looked up. Removing the check fails `a successful simulation without the payer's transfer is refused before anything is broadcast`.
- An envelope paying one stroop less or one more is refused with `invalid_exact_stellar_payload_wrong_amount` before any simulation. A comparison that tolerates one stroop fails `the settler refuses an envelope paying one stroop less without simulating or broadcasting` and its case for one more.
- The buyer's own draft: the real `signBuyerFee` runs against an RPC that refuses the signed draft, and nothing of the buyer-fee route reaches the provider or the facilitator, whether the sponsored fee was already above the ceiling or the facilitator refused it. A retry that cannot even be prepared reports the RPC's own error. Removing the signer's check fails the first two cases; ignoring a failed retry fails the other two.

The evidence page says next to the recording that this head's `pnpm demo:testnet` exited with code 1 at step 3 on 2026-12-23, and that the recording is from 2026-12-21.

The suite is now 123 Vitest tests in 8 files, and `pnpm verify` passes on a clean export: TypeScript, Biome, Vitest, the locked Rust test and the independent check of 73 recorded transactions with 65 of 65 transfers matched.

## Close ceiling round

The fee-ceiling round stopped at the channel close because the pinned MPP build refuses to sign a close above `maxFeeBumpStroops`, and its own default, 10,000,000 stroops, was the only value Orbit used. The cause was Testnet's rent, the refundable part of a Soroban transaction's resource fee: between 01:35 and 02:11 HKT on 2026-12-23 transactions that write persistent entries cost about 400 times their 2026-12-21 level across the network, and the rent was back to normal by 02:46 HKT. The same close cost 103,037 stroops on 2026-12-21, 47,417,639 in the simulation that was refused, and 61,376 when the two channels of that night were closed by hand at 03:01 HKT. What changed:

- The close ceiling is the setting `ORBIT_CHANNEL_MAX_FEE_STROOPS`, the build's own 10,000,000 stroops unless it is set or zero. The guided Testnet configuration writes 50,000,000, above the 47,417,639 measured that night. The guided demo, `pnpm close` and the monitor in `pnpm provider` all hand it to the build. See [the decision](decisions/010-channel-close-fee-ceiling.md).
- `setup:testnet` simulates a close right after deploying the channel, before any payment goes through it, with a commitment for one stroop less than the deposit. Above the ceiling it exits with code 1 and names the close's fee, the ceiling and the minutes to wait, or `--channel-max-fee` to raise it. The recovery configuration keeps the channel.
- The demo prints what every landed transaction was charged and who paid it, the escrow's fund, deliver and accept and the channel close included.

A guided run with fresh Friendbot-funded keys on 2026-12-23 05:43 HKT, from this branch's checkout, completed. Setup took 17.6 seconds and printed `Closing the channel would now cost about 76525 stroops, within the close ceiling of 50000000`; the demo exited 0 in 47 seconds:

- channel deployment `5ce31c06d62fbb8954f1c94ee5a8545269019475165e2bd64c16505e9a0994a7`, charged 678,941 stroops by the buyer;
- x402 inference `4e063f9e40f872a04d1da835b62488b1111bed0b1e64da54f30fb45e27c5067d` and API `805b9c17cd49941d302d93d44630fc29b0f34e08b40ddfa791c6eacb1f92159a`, one stroop each, each charged 10,579 and sponsored by the facilitator again now that the fee fits its ceiling;
- escrow fund `98f417b3f426ee8ccccfa8a00e1450fd12aa464d9c8921514a4d697f636d8ebf` charged 245,541 by the buyer, deliver `be14d1eac745d450338b1c5f05c0586b6b7bc2bbe7fbc19ce081014ff93219dc` charged 23,481 by the provider, accept `3266a6466fa92c189620527634e7c5eef7dd0517b14da93e99cdbf9faf46e352` charged 8,645 by the buyer;
- four cumulative vouchers, then the close `2dc390706dfde17db46b5a5f6d901b8a5571479f1f5fc7f9a07ecbbfa97d35ec` charged 63,685 by the provider, paying four stroops to the provider and 96 back to the buyer.

The suite is now 134 Vitest tests in 10 files, and `pnpm verify` passes on a clean export: TypeScript, Biome, Vitest, the locked Rust test and the independent check of 80 recorded transactions with 72 of 72 transfers matched. Each new behaviour has a test with a mutation of its own, red on a clean export with the control green before and after: the setting ignored fails `the close ceiling comes from its setting and is otherwise the pinned MPP default`; the close or the monitor handing the build the default instead of the setting fails `the close and the monitor hand the ceiling to the pinned MPP build`, and the close also fails its case for a ceiling below the fee; a guided ceiling under the measured peak fails `the guided Testnet configuration raises the close ceiling` and `the close measured on 2026-12-23 passes the guided ceiling`; a setup that never stops fails `a close above the ceiling stops setup with exit code 1 and three numbers`; a close whose income is not credited fails `a close within its ceiling is signed by the recipient, sent once and recorded`; a demo without the escrow's fee lines fails `every landed transaction of the demo prints what it was charged`; a priced close that simulates `settle` fails `the fee a close would cost now is simulated, never paid`. The close tests run the pinned build's own close against its RPC client answered in process.

## Evidence rerun on main

On 2026-12-23 HKT, ran the guided path once more from a clean checkout of main `09c551a78c80`, after #8, #9 and #10 were merged, so that the committed evidence comes from a head that already contains the buyer-fee retry and the close ceiling. The run used new throwaway keys funded by Friendbot only. It succeeded on the first attempt: no command was retried and no transaction failed. Setup exited 0 in 20.97 seconds and printed `Closing the channel would now cost about 29445 stroops, within the close ceiling of 50000000`; the demo exited 0 in 52.79 seconds.

- channel deployment `e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c`, charged 149,759 stroops by the buyer;
- x402 inference `defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c` and API `d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd`, one stroop each, each charged 10,495 and sponsored by the facilitator, so the buyer-fee retry was not used;
- escrow fund `c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63` charged 59,039 by the buyer, deliver `f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e` charged 8,319 by the provider, accept `00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1` charged 8,645 by the buyer;
- four cumulative vouchers, then the close `d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60` charged 22,749 by the provider, paying four stroops to the provider and 96 back to the buyer.

The seven transactions were charged 269,501 stroops in all. `pnpm orbit reconcile` checked ten entries of the run's ledger with no mismatches. The terminal recording of this run is `docs/evidence/testnet-demo-20261223.cast`, and `docs/evidence/testnet-demo-20261223.md` records each transaction as Horizon returns it. The recording of 2026-12-21 stays at `docs/evidence/testnet-demo.cast`.

The suite is unchanged at 134 Vitest tests in 10 files, and `pnpm verify` passes on a clean export: TypeScript, Biome, Vitest, the locked Rust test and the independent check of 87 recorded transactions with 79 of 79 transfers matched. No transaction of this run is expected to fail; the one expected failure is still the deliberately broken draft recorded under Failed authorization recovery.

## Clean archive rehearsal of the evidence head

On 2026-12-23 HKT, exported this branch at `902b3cbb8e7b3ce7b8e3d9fbbea4963610e9f244`, the evidence commit on main `440d97d4ea63`, with `git archive` into a fresh directory and followed the README path with Node 24.24.0 and pnpm 12.29.0. Timings were: `corepack enable` 0.245 s, `pnpm install --frozen-lockfile` 0.856 s, `pnpm demo` 2.405 s, `pnpm demo stats` 0.916 s, `pnpm demo job show JOB_ID` 1.214 s, `pnpm demo receipt LINE_ID` 0.920 s, `pnpm demo infer --task "Hello" --budget 0.0000002` 0.970 s and `pnpm verify` 148.547 s. Installation reused workspace packages from the local pnpm store, so it is not a cold-network download measurement.

Every step exited zero. The simulated run created job `f552e1a0-d22f-48f5-95ac-d67356c436bc` and spent three one-unit lines. The simulated infer run emitted `HiHi`. Verification passed TypeScript, Biome, 134 Vitest tests in 10 files and the Rust lifecycle matrix, then reported **87 successful transactions verified plus one expected failure, 79 of 79 transfers matched**.

## Settle options

On 2026-12-23 HKT, changed `settle` in the channel package to take one options object, `settle(ledger, channel, { envelopeSigner, rpcUrl, close, recover, maxFeeStroops })`, in place of five positional parameters that had grown one at a time. Every caller moved with it: `pnpm close`, the guided demo and the recipient monitor. Nothing else changed. The defaults are the same as before, the pinned MPP build's close, Orbit's recovery scan, the default RPC and the default close ceiling, and the monitor still hands the build its own ceiling or the default.

A new test pins the call sites that pass only the signer and the ceiling. Against the pinned build's own close, with its RPC client answered in process, a close that costs more than the default ceiling but less than the one passed is signed by the recipient, sent once and recorded, and the same call without the ceiling is refused before anything is signed.

Both halves have a mutation of their own, red in this checkout with the control green before and after and the file restored and compared by hash: a close that ignores the ceiling it was given fails `settle needs only the signer and the ceiling in its options` and `the close and the monitor hand the ceiling to the pinned MPP build`; a missing default close fails the new test and `a close within its ceiling is signed by the recipient, sent once and recorded`.

The suite is now 135 Vitest tests in 10 files, and `pnpm verify` passes on a clean export: TypeScript, Biome, Vitest, the locked Rust test and the independent check of 80 recorded transactions with 72 of 72 transfers matched.

## Judge README swap

On 2026-12-23 HKT, replaced the root README with the judge-facing draft and deleted the draft and its duplicated run guide from `docs/judge-pack/`, leaving `judging-notes.md` there. The README quotes the guided run recorded under Evidence rerun on main, from a clean checkout of `09c551a78c80`: `pnpm setup:testnet` exited 0 in 20.97 seconds after pricing the close at 29,445 stroops, `pnpm demo:testnet` exited 0 in 52.79 seconds, and its seven transactions were charged 269,501 stroops, 217,443 of them by the buyer. The recording starts at 08:50:35 HKT and its events span 73.8 seconds, so the run ended at 08:51:49. The reference sections of the previous README (custom Testnet purchases and a separate provider, x402 recovery, a real-model channel, close and reclaim, reproduction scripts and the SDK) are no longer in the README. They remain in the git history at `fcb7461`; the real-model walkthrough is also in the MLX baseline and two-terminal sections of this log and in `docs/demo-script.md`. `AGENTS.md` gained a How to run section that repeats the commands and links to the README, which keeps the only copy of the run steps.

After the change, `pnpm install --frozen-lockfile` and `pnpm verify` both exited 0 on `fcb7461` plus these documentation edits: Biome checked 45 files, Vitest passed 135 tests in 10 files, the locked Rust test passed, and the independent check reported **87 successful transactions verified plus one expected failure, 79 of 79 transfers matched**. No code, evidence table or transaction changed, and the guided path was not run for this change.

## Luxor-only CI and public repository

On 2026-12-24 HKT the GitHub Actions workflow (`.github/workflows/ci.yml`) was removed; CI is configured only for Luxor at `.luxor/workflows/ci.yml`. The canonical public repository is https://github.com/calpa/orbit (migrated from the private itsuki2049/orbitguard repository). No code, evidence table or transaction changed; local `pnpm verify` remains the verified path.

## Operations, diagnostics and standalone watcher

On 2026-12-24 HKT added local operations improvements, exercised only with local tests and simulated/mock data; no Testnet transaction, contract deployment or hosted run was performed for this slice.

- `packages/channel/watch.ts` and `pnpm orbit watch [CHANNEL]` start a standalone monitor for multiple comma-separated channel IDs outside `serve`, require a live Testnet ledger and `ORBIT_PROVIDER_SECRET`, forward the close fee ceiling, clean up already-started monitors on a partial failure, and stop on SIGINT/SIGTERM. Covered by mocked monitor tests only.
- `pnpm orbit doctor` checks Node version, SQLite `quick_check`, schema version, policy caps and configured service names without printing secret values.
- `pnpm orbit report [--out PATH]` writes a self-contained HTML ledger summary from local SQLite (stats, policy, recent jobs and lines) with HTML escaping and no keys.
- `pnpm orbit services [PATH] [--kind KIND]` validates a local JSON service registry (`packages/sdk/registry.ts`, example at `services.example.json`); no hosted registry is claimed.
- The provider exposes a reference paid `/specialist?task=...` x402 route, and `ORBIT_SPECIALIST_URL` lets `Orbit.run` pay an external specialist instead of using escrow hire. Its output is explicitly scripted; it is not a model-backed specialist or marketplace.
- Added `Dockerfile`, `.dockerignore` and `.devcontainer/devcontainer.json`; JSON configuration was validated, but the image and devcontainer were not built in this environment (no Docker CLI available).

Added `tests/operations.test.ts`. Local checks after the last code edit: `pnpm check` passed, `pnpm lint` passed, `pnpm test` passed 145 tests in 13 files, and `cargo test --locked -j1` passed the Rust contract tests. The independent Testnet verifier and its transaction/transfer evidence were unchanged and were not re-run for this slice.

## Specialist process, policy contract, example and hygiene

On 2026-12-24 HKT added local-only improvements; no Testnet transaction, contract deployment, real-model run or hosted run was performed for this slice.

- `apps/specialists/` and `pnpm specialist` provide a standalone x402 `/specialist` process (default loopback port `4021` via `ORBIT_SPECIALIST_PORT`) with its own ledger/payee configuration. The provider route and standalone handler share the scripted review response; the integration test uses a separate specialist process and ledger. Output remains explicitly scripted.
- `contracts/spend-policy/` is a new Soroban contract (workspace member) with owner-auth policy updates, transaction/daily caps, provider allowlist, day rollover, emergency stop and `authorize`, plus two Rust unit tests. It is not deployed and is not wired into the TypeScript payment path; `Cargo.lock` was updated.
- `scripts/demo-testnet.ts` accepts `--backend URL` to route the guided Testnet demo to an external OpenAI-compatible `/v1` server instead of the scripted backend; `--help` was checked, but no real model was run through this new flag. Existing MLX evidence is historical.
- Added `examples/budgeted-agent.ts` (`pnpm agent`) and included examples in typecheck/lint.
- Added `scripts/audit.ts` and `pnpm run audit:local`, a secret-shaped-value scan; `tests/audit.test.ts` checks the patterns and `tests/properties.test.ts` adds deterministic ledger invariants and idempotence coverage. `pnpm verify` now runs the local audit before the independent Testnet verifier.
- Ledger `show`/`stats` return types were named and explicit so examples and tests no longer rely on inferred SQLite row shapes.

Local checks after the last code edit: `pnpm check` passed, `pnpm lint` passed 56 files, `pnpm test` passed 145 tests in 13 files, `cargo test --locked -j1` passed 3 Rust tests (1 escrow + 2 spend-policy), and `pnpm run audit:local` passed 107 files with no findings. After `pnpm audit` flagged 2 transitive `axios` advisories (1 high, 1 moderate), `pnpm-workspace.yaml` overrides `axios` to `1.22.0`; `pnpm-lock.yaml` was updated, `pnpm install --frozen-lockfile` passed, and `pnpm audit` now reports no known vulnerabilities.

After all code and documentation edits, `pnpm verify` exited 0 on 2026-12-24: TypeScript, Biome (56 files), Vitest (145 tests in 13 files), the locked Rust contract tests (3 tests), and the local secret audit passed, then the independent read-only Testnet verifier reported **87 successful transactions verified plus one expected failure, 79 of 79 transfers matched**. No new Testnet transaction was created and no evidence table entry changed.

## Hosted Luxor CI on pull request 1

On 2026-12-24 HKT, pull request 1 at head `4a237674a477815ba5755abf6485ced2bb77ea39` reported two hosted checks: GitGuardian Security Checks passed and Luxor CI passed in 1 m 28 s (run `11efa82a-f1b9-5711-99f8-ce25f368dcb6`). The hosted run covered install, typecheck, lint, Vitest and Rust tests on Node 24. Local `pnpm check`, `pnpm lint`, `pnpm test` (145 tests in 13 files) and `cargo test --locked -j1` (3 tests) were re-run on the same head and passed. No Testnet transaction, evidence table entry or contract changed. PR #1 was merged into `main` as `eb96d57` the same day.

## Evidence verifier after the Soroban RPC retention window

On 2026-12-26 HKT, `pnpm verify` on main `70e23b8` failed at `scripts/verify.ts` before checking transfers. The expected-failure transaction `c7eb5a4b210b0bc3bb1113057f7a0dee6441be1d8f7475c6bcdbc5b755f448a1` is at ledger 6327716, while the public Soroban RPC reported `oldestLedger` 6333646 with a retention window of 120,960 ledgers (about seven days), so `getTransaction` answered `NOT_FOUND`. 56 of the 88 recorded hashes (55 successful transactions and the expected failure) are older than that window; Horizon still returns all of them with HTTP 200.

`scripts/verify.ts` now treats `NOT_FOUND` from the Soroban RPC as aged out of the retention window: it skips that hash, prints `OUTSIDE_RETENTION <hash>`, and still asserts the exact transfer lists in `scripts/transfers.ts` for every transaction the RPC can still see. When the expected-failure transaction is outside the window it is reported and skipped rather than asserted; when it is inside, it must still be `FAILED`. The static check that the hashes in `docs/progress.md` and the keys of `scripts/transfers.ts` agree is unchanged.

Run from a clean checkout on 2026-12-26: TypeScript, Biome (56 files), Vitest (145 tests in 13 files), the locked Rust contract tests and the local secret audit passed; the independent verifier reported 32 successful transactions verified, 55 outside the Soroban RPC retention window, one expected failure, and 30 of 30 expected transfers matched in the verified window (79 expected transfers in total). No new Testnet transaction was created and no evidence table entry changed.

## Evidence page moved to orbit.calpa.me

On 2026-12-26 HKT the evidence page was rebuilt with Vue 3, Vue Router, Tailwind CSS 4 and Vite under `site/`, following the design system in `site/DESIGN.md` (white paper, black ink, one blue, flat 1px border cards; no gradients, glows, grids or neon). It is deployed as the Cloudflare Worker `orbit-site` with static assets and the custom domain `orbit.calpa.me`; the old GitHub Pages copy at `docs/index.html` now redirects there.

The page shows the same evidence as this build log: the 2026-12-23 guided run's seven transactions, contract `CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF`, the 145-test suite, and the retention-aware verifier result of 2026-12-26 (32 verified, 55 outside the Soroban RPC retention window, 30 of 30 in-window transfers). No Testnet transaction, evidence table entry or contract changed.

## PolicyVault local verification

On 2026-12-27 HKT, added [PolicyVault](decisions/011-policy-vault.md). Locked Rust workspace tests passed with 10 vault, 2 spend-policy and 1 escrow test. Strict workspace Clippy and formatting passed. The Stellar build produced a 21,496-byte optimized Wasm with 16 exports. A separate local test harness registered that Wasm in Soroban testutils and passed the same 10 vault tests, including unauthorized calls, rollover, failed-transfer rollback, emergency withdrawal, ownership transfer and events. Tests used a local Stellar Asset Contract and mock authorizations.

OpenZeppelin 0.8.0 requires SDK 28 upstream. Local manifests compile its unchanged Ownable, role transfer and Pausable modules with SDK 30.1.0. All 25 upstream module tests passed separately in a temporary local workspace. The vault has no independent audit, deployment, Testnet evidence or CLI integration. Next steps are review of the compatibility build and custody controls before any live use.

## Verifier aged-out integrity review

On 2026-12-27 HKT a review of the aged-out rule found a hole: a hash that was never on chain also answers `NOT_FOUND`, so it was counted as outside retention and `scripts/verify.ts` still exited 0. `scripts/verify-window.ts` now asks Horizon for every hash the RPC no longer has, and Horizon answers 404 for a hash that was never on chain and reports a failed transaction as such; either fails the script. The summary line also no longer says the expected failure was verified once it has aged out. What the envelope of an aged-out transaction proves is printed per hash and counted apart: a plain transfer whose sender, recipient and amount match the record, a call to an Orbit contract, a WASM upload or deployment the build log records, or nothing that ties it to Orbit (its transfers are not re-checked in any case outside the window). Local checks after the last code edit: TypeScript, Biome (58 files), Vitest (160 tests in 14 files) passed. From a clean checkout the independent verifier reported 32 transactions inside the window verified against their recorded transfers (30 of 30 matched), 13 plain transfers matched on Horizon, 40 tied to Orbit by their envelope, 2 not tied, and the expected failure confirmed failed on Horizon; exit 0. The same run with one fabricated hash and one fabricated transfer added to `scripts/transfers.ts` and this log exited 1 with `is not on chain: the Soroban RPC does not have it and Horizon answers 404`. No new Testnet transaction was created and no evidence table entry changed.

## Enterprise upgrade: USDC, on-chain SpendPolicy, PolicyVault, audit anchor and Noir

On 2026-12-27 HKT (00:28–00:41) the enterprise upgrade ran end to end on public Stellar Testnet.

- `scripts/setup-testnet.ts --asset usdc` passed with a fresh buyer/provider pair (`GDLWYLRU...`, `GCPZ5QUJ...`), a new channel (`CCHEGZIF...`), the USDC SAC (`CBIELTK6...`) and a DEX path payment. It deployed the upgraded on-chain SpendPolicy (`CAVRDZJT...`) and initialized it with owner, caps 10/100 atomic units and the provider + channel allowlist. Path payment: `87a782c85613a8d5d0b5c62632792649d75fe477f0f622d4d77c75cdecf5ab88`. Channel deploy + 100 base-unit fund: `1e4d8fa46e968ef41e4cd786f86df8b0cb6f314c3397c0d5781b2a79f0762d59`. SpendPolicy Wasm upload: `f140b20a72df7068e10240449f8df82e15a4d8a169e14a69e9eb65d71d7da0ed`; deploy: `f58d97ee64af89bedb2327aca0c18b212ee0d7cfed8eae4808e36d6ab201b4e4`; initialize: `180b38e85d67fc00eaf758ab155c5bc438071b984fc5e326ce1e75c287e08540`.
- `scripts/demo-testnet.ts` passed with the real x402 provider and escrow: every voucher and payment went through the on-chain SpendPolicy `authorize` first. Policy authorize transactions: x402 inference `2169086189be4ac765b2be6e9d0e167f70d51a6863650cb4ac3e9f837be42529`, x402 API `ae3679602aa852bdee29db876924f506f7a599a6e419fed4b62f127588add893`, escrow hire `188af4fec30d0d66591077f7afee3eee87cb1bafd2a229f838dbb7b14085d713`, vouchers `a42bb5d863f551b1f84559387f22c30b73e0fa1788c400f3cfdc3d8cc3adb0c8`, `6e4c541022782caf499330faf5f32bd66c9b0ba4d26ba15286a9b084b19c1aa7`, `0477537a5092290b8ee4ce9f20e5973a024b4efd7ce1cec033e85253cad31424`, `29f178270652ee12222785bbf77db78c5c0c0085a7365c65936b2205fb96c44b`. Payments and close: x402 inference `fcffa282ae8afa53c509e6d3574cac2aa408eba19ce1166783293dba27a248ef`, x402 API `64800b0e693796de6217fb26bc93e955d4a406f59d37616880d0191753f1197e`, escrow fund `797e92096ce40c0ba26db575a07171c72b8bde26cbc4d29d159973f2180111a7`, deliver `dc9c5460175474361d05d0e23c1b7abb1fe74c9ba180b6d65352dc805df2ec44`, accept `7587eb616296d59a8c54517e49ae67465aac71473a0f1abe963fb18f41e465e3`, channel close `2c25ee8dd7d176cfe531653b5661029ff153043e2b91d7069b78e084a817f3dc`. `orbit policy` reported daily `20261226` spent 7 USDC base units; `orbit reconcile` checked 10 and found no mismatches.
- PolicyVault (OpenZeppelin v0.8.0 Ownable + Pausable compatibility build, contract `CDBKZJFT...`) was deployed and exercised: Wasm upload `7ac812948f0bf7613002ba45bd143d32b6d49cdf18ed74aad1afec5d2d68bf37`, deploy `7746a950e39df73bbefcddcf3e4089315ff2e10376e8f99f86252161d6e23833`, 5,000-base-unit (0.0005 USDC) deposit `6ed551cbcbd6cb4315c293ffcb01a5a653ebb4f5c615b02af765542433913afa`, operator set_policy `3b6fa9d0afef9f934d06a84a3a53b2984d62292ba41b74b24971e91677ad935d`, operator pay 100 base units `27ac61b37ff1cf4015ef6e863d081e4bd11265343dd0064ee5601c63e72a28dc`, owner withdraw 4,900 base units `0cdaf0fb23af52b789e0c5ae4470a76080004dbe48d51abbbbfeb4759701b848`.
- The tamper-evident audit export of that run (28 entries, 7 lines, 7 policy checks) was anchored on Testnet in a ManageData transaction: `97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea`. `--verify --anchor` returned `ok: true`.
- The Noir UltraHonk verifier contract (`CDR6N6E5...`, UltraKeccakZKFlavor) was deployed in `5a88bed4c75f0f58622d14493babe79833d34b89d29fbf1e8190e29f066aa81f` and accepted a proof in `0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d`. The sample proves four synthetic receipts only; details and limitations are in `docs/zk.md`.

Local checks on the integrated branch after these runs: `pnpm check` passed, `pnpm lint` passed 73 files, `pnpm test` passed 210 tests in 21 files, `cargo test --locked -j1` passed 13 tests, and `pnpm run audit:local` scanned 198 files with no findings. `pnpm verify` exited 0: 59 successful transactions inside the Soroban RPC retention window verified against their recorded transfers (43 of 43 transfers matched); 13 outside plain transfers matched on Horizon; 40 outside tied to Orbit by their envelope; 2 outside unmatched; the expected failure confirmed failed on Horizon and was not re-checked.


## Independent review follow-up (2026-12-27)

A read-only review of the enterprise change set on `feat/orbit-glm-followup` corrected what it
could confirm from the repository and from keyless Testnet queries. No transaction was signed and
no hash in this log changed.

- Amounts in the README evidence table, the judge notes, the entries above and the site were
  labelled `USDC` where the chain moved atomic base units (USDC has 7 decimals: 10,000 base units is
  0.001 USDC). They now state base units.
- `docs/decisions/011-policy-vault.md` no longer says that `orbit policy <vault>` reads the vault. A
  read-only simulation of the vault's `policy()` view fails the CLI schema, which expects the
  `spend-policy` shape; the command reads only the contract in `ORBIT_SPEND_POLICY`.
- `docs/security.md`, `architecture.md`, `configuration.md`, `mcp.md`, ADR 014 and the header
  comment in `contracts/policy-vault/src/lib.rs` dropped statements that the USDC and SpendPolicy
  flows, the vault and its OpenZeppelin build were local-only or unverified, that builds were
  submitted to Soroban Verifier, and that `spendPolicyConfigured` has no policy option. The threat
  table now says that no Orbit client path pays from the vault.
- `docs/verification.md` records the Wasm SHA-256 that `stellar contract build --package
  policy-vault` produces and that `stellar contract fetch` returns for the deployed vault. The
  comment-only source change leaves the Wasm byte for byte identical (21,496 bytes).
- `packages/sdk/audit-export.ts` keeps a stored output literal such as `1e400` as text instead of
  failing the whole export; one Vitest test covers it. The README section `Quickstart` is now
  `How to run`, which `AGENTS.md` and three docs already linked to.
- Not changed, for a later pass: a voucher or escrow hire line whose payment step throws after the
  reservation stays pending until it is closed by hand; `decimal(0)` in `packages/schemas` throws;
  two decision records share the number 011; none of the contracts extends storage TTL.

Local checks after these edits: `pnpm check`, `pnpm lint` (73 files), `pnpm test` (211 tests in 21
files), `pnpm run audit:local` (171 files, 198 after the site build, no findings), and the site
`npm run check` and `npm run build`. Rust: `cargo test --locked -j1` (10 vault, 2 spend-policy,
1 escrow) and `cargo clippy --locked --workspace --all-targets -- -D warnings`. The read-only
`scripts/verify.ts` exited 0: 59 in window, 43 of 43 transfers, 13 plain, 40 envelope-tied,
2 unmatched. The site was not deployed.

## The close estimate signs no commitment of the payment channel

On 2026-12-27 HKT an audit finding was fixed in the code. `closingFee` in `packages/channel/index.ts`
signed a commitment of the payment channel with that channel's own key and sent the signature to the
RPC to simulate the close, before any payment went through the channel. A signature under the
channel's key for one stroop less than the deposit lets the recipient close the channel and pay
itself the deposit, so the RPC received one.

The chain simulates a close only when the channel's own key signed its commitment; the upstream
contract's `test_invalid_signature` expects any other key to fail. A fee reading that produces no such
signature therefore cannot run against the payment channel at all. `setup:testnet` now deploys a
second channel from the same pinned contract, with a fresh throwaway key and a deposit of 2 stroops,
and reads the close fee on that channel. The simulated close is the same call on the same code, token
and accounts as before; only the channel differs, and the RPC is never told the payment channel's
address. The payment channel's key signs nothing until a voucher is paid. The probe channel is left
open: its 2 stroops are not worth a close.

`closingFee` also checks the commitment bytes the RPC returns against the channel, the amount, the
network and the domain before it signs them, as the pinned MPP build does before its own signatures.

Covered by tests only. **This has not been run on Testnet**: the guided runs recorded above priced
the close the old way. The next guided run adds one deployment transaction for the probe channel, to
be recorded here and in `scripts/transfers.ts`.
