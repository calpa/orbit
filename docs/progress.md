# Build log

Node 24.24.0, pnpm 12.29, Rust 1.100.1, wasm32v1-none and Stellar CLI 30.1 were available. SDK 30 requires stellar contract build (plain cargo build failed). Minimal ping contract CDZRXW4WZ4ILQBZ6XBH3R253JHDRMJBWT4AFXCGBW4B2XW6HFX2EN4CL deployed on Testnet in 3cf778bbc68383d53d7c2bccd4f7db558454ca8f7a26a9b82a7a4696f61e9336.

Two new Friendbot accounts held native XLM only. scripts/probe.mjs signed a one-stroop exact payment with @x402/stellar. Coinbase verified and settled it, RPC getTransaction returned SUCCESS for 78ef968c5dbad875b7dce1bf53cca797779b1c59c4124c7c7cc4daef2dd18973. No USDC tested. Next up are escrow and channel validation.

Escrow CCPLJ23JT4F4AUX4KEHGJLBU54XOB6PQUG5SB727EGYKTLWZFVEYFJ54 deployed in 274febaf0cffb81cae8c4797d463cfa16eb44030ac8a7853642c061f7bdbbd76. cargo test -j1 passed one lifecycle matrix including both refund paths. Live invocations pending.

Upstream Stellar MPP demo at 59a6c8d9d0e46db58bc2e3cdbbd2332fbf3756b1 with one-way-channel 25dea1b303495a7a4184af7605bbb7671ff08da6 completed on Testnet. Channel CB4VLCWNVISY432K657WKYOEY2WZDHGEMUQVTOVU2QFJSC6J6O6K6MZT deployed in 334f211e8a5d13ffe46fbd113f736460c89c330f65a0cc6e00dc0e30eaffeb47. Two 0.1 XLM vouchers then a 0.3 XLM cumulative close, recipient transaction ada1b68194fecb2e0224c29a65f399736122b7dd8e477196caa6a43f0e3282ed. This validates upstream, Orbit streaming still needs testing.

## Orbit Testnet run (XLM)

scripts/smoke.ts invoked the CLI with a scripted HTTP model, scripted API and scripted specialist. Every payment was real Testnet XLM. Job 3f488b6b-33df-4652-833a-ea6396294495 spent three stroops before network fees.

| Operation | Transaction |
|---|---|
| x402 inference | 2811f70d329d69836f831d7fe8f906051813be7f8dcf7b2c97f2f20bde1dd7b2 |
| x402 API | 131c5431e1c4d238005e07528509cd5dff1ed8eb8c8b9a0a3bc126cc6838ed29 |
| fund | 7fd728a7eceea5154046d7656fc996560db358e0f80014127e86b01abb74eeab |
| deliver | 3f34025bd4df6d178404920444e2a611fdb6c105bb13d92773a0ce69dc4d98c2 |
| accept | 716087f9217117e2b9c36067b2902308e18b1ed3c7b0cd31bf25372e2cad97c2 |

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

| Operation | Transaction |
|---|---|
| USDC chat | 24b2c5a891a2afe6c854da9ed143f5eb7ee55c80c3db5700219bd9a67873bf45 |
| USDC API | 5b000b4330de4150f04647c728f4cf4c18ca28b4e53f43ccef7f73fb1dd24026 |
| USDC fund | cde798167480baec0c9cb231de77fe8be8fa155f527c5593dbcd47149249f260 |
| USDC deliver | 2c886b8da64ec3cb320c5ba8b95900d55a3737f18d2f70c0eb49d4b5f253c37f |
| USDC accept | d3c54206814980f8bd3e4a982152b49552b5e1f36cc87633a4c29277b3ed92b8 |

## One generation stream

Repeated the MLX command above and ran `scripts/demo.sh http://127.0.0.1:8080/v1 "Count to ten" 0.0000004` then `pnpm close`. Channel CASSE3RFML77C5ZPYHELYXH7RQHENMDNL57GIWSFYLOTYM7JTPF2FDGW opened in 8b446cd54aaee188bf6c57175b2e4fd4052394b62feb097d09a5785607aa01bc and closed in be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6. Job 294e9a8d-5faf-4e9c-a18a-f3fe40e9eff8 emitted "Count", "ing", " to", " ten" from one MLX POST. chunks=4, completionTokens=4, cumulative vouchers 1 through 4, cap=4 stroops. Stopped MLX.

The provider caps max_tokens before generation. One SSE response carries text and claim requests. Subsequent vouchers travel via separate MPP POSTs. Only the aggregate close settles on chain. Other backends can group tokens differently. Ten Vitest tests passed including simulated stream transport. Next reconcile all entries and monitor channel deadlines.

## Read-only operations

`pnpm orbit reconcile` returned checked=8 for XLM and checked=5 for USDC, both with empty mismatches (including provider income). `pnpm orbit channels` at ledger 6323688 showed zero balances, withdrawals of 2 and 4 and deadlines 6323649 and 6323674. Reclaim warnings tested with simulated ledger heights only. Twelve Vitest tests passed. Next exercise the review deadline on chain.

## Delivered work refunded after review expiry

Ran `pnpm exec tsx scripts/review-timeout.ts` on Testnet USDC. The scripted provider delivered before the 60-second due time. The buyer withheld acceptance, waited for a ledger timestamp at or beyond the 75-second review deadline, then invoked refund. The transfer event returned one atomic unit to the buyer. Job bf4ea2f4-f8bc-4a3d-84e7-6bba72a6916a shows reserved=1, actual=0 before fees. Reconciliation checked six USDC entries with no mismatches. Thirteen Vitest tests and the Rust lifecycle matrix passed. Next verify public setup.

| Operation | Transaction |
|---|---|
| USDC review fund | 9bb7fd8470ecff55eacb35221e4d8c8b5e6660f73115fc5fb67a4fda63cde929 |
| USDC review deliver | 938d08b7354c7f68b5dc581381c9c0119a2f02d7a09b07142441cdc505619aca |
| USDC review refund | 4e97b3c4105cad9714bd98d7b0f999b91772c694951f4c05e539a91bd5a3189d |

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

| Operation | Testnet hash |
|---|---|
| Review fund | 84c8f524700b9e0c9a6fbe1d17f2fa7b7d641f560ca6eaaf591fb14508d90c6e |
| Review deliver | 83febfbbf8dbd2ce555adabe626548301fb1e6848bc831e7f2e4254c5592ce1c |
| Review refund | 528df7423b3812df8774ea21ed9a8d391f9347e1bfe6919dfb89442a182d2916 |

| Operation | Testnet hash |
|---|---|
| Chat | 89800c1dc4f723787b776df2f9c463c8cfabd527a2c3fa8c3ade10877d4d7129 |
| API | 65e2734c81d8bf9817cdcb05fe1f47a74b60e054b9b787337f33818ab63ba93f |
| Fund | 8aa3b52be7e6a9566c18f521a5b691be1af235897158944288f392a04f8fbdaf |
| Deliver | 68e96f4a759413de903ec3d31946dc42a43cc8d1f14a04e2892087266d782d12 |
| Accept | a1c484ab45814cf7ebec9a8d9c4464bf7a724cbcf88edf671c106c6fd9a03435 |

## XLM rerun

Scripted Testnet services spent three stroops before fees. Reconciliation returned zero mismatches across five XLM and six USDC entries.

| Operation | Testnet hash |
|---|---|
| Chat | 1cd9686c7206b81d8fb39c8d1a8d894269dd0cce56fb0b9f79dc920e7a44cdbc |
| API | da86177956fbfeab51d0d7438d502a2aecdfac17173fda6449847fe9038d4cc2 |
| Fund | 8e61d9fcf3b0e348c2d756a156b48816d2ed74108e7f8f7f80f0b18e2101b2b2 |
| Deliver | 2430e20d415b46833d5c4e3eceb6be5d0bfa0470f9a7f5f45cf677dd0ad38207 |
| Accept | f8b74f7f77be9e64728676ec6da96ae21464ed76f648d85c092c08df60ab5804 |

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

| Operation | Testnet hash |
|---|---|
| Upload | 17911cf918d6d4940d07414e16d33c2f26e07fe0f87e387040e38de6bf1801ff |
| Deploy | 9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777 |

## Reproducible missed delivery

Ran `pnpm exec tsx scripts/missed-delivery.ts` on the new Testnet escrow with XLM. The scripted runner skipped delivery and waited for the ledger timestamp to reach the 60-second due time. The buyer recovered one stroop. Job 38fc5999-d29d-412c-bfd7-5745ba85fd29 recorded reserved=1 and actual=0 before fees. Reconciliation checked one entry with zero mismatches.

| Operation | Testnet hash |
|---|---|
| XLM fund | 82ee254fcb920f72bfca5fd7b200ca71e023c13a83982acf4ef7cf560faf8330 |
| XLM refund | 3cf62bce1a43a4dbc03f1184f74fe40acf883a899f09e71627daf1d608b8d021 |

Local `pnpm verify` passed TypeScript, Biome, 19 Vitest tests and the Rust lifecycle matrix. Testnet returned **49 transactions verified, 42 of 42 transfers matched**. The review-timeout and acceptance evidence is from earlier deployments. Hosted CI billing remains the last reported blocker. Next rerun hosted checks once available.

## Escrow mutation checks

Local cargo test --locked -j1 passed the lifecycle matrix. Removing the stored delivery and allowing Released refunds each failed it independently. The test reads through the existing storage getter and funds a second task before the attempted refund. No production contract change or redeployment. Next verify sponsored recovery.

## Sponsored hash probe

Two live one-stroop XLM submissions through the facilitator succeeded. The second signed draft (593db153…abdf2) returned NOT_FOUND. Its inner transaction became c74b02ea…46676 with a new source and time bounds. The signed Soroban authorization XDR was identical. The fee-bump envelope below is the RPC proof. Recovery needs to find that envelope even without a header.

| Probe | Testnet envelope |
|---|---|
| First submission | 14484fc0d0c981c2d3432b37c46665a8844e6549fb5c17c83f0cc2a61c39cfc6 |
| Hash comparison | a71346847b1bf6be82bb85191e02b9dfcdf7d5bcdf1f31d721324620df9913b0 |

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

| Operation | Transaction |
|---|---|
| Channel open, 100 stroop deposit | 5ac1292d22c7ff48361f919cb611193945e1d830c2928239b08f1cdc92f02660 |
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

| Operation | Testnet hash |
|---|---|
| Channel open | 0e1c32874b3c46a04f12f3f70ff10e1b1e7cd1fee30b33ff4b534720a948bcaa |
| Buyer close-start | 93a163bac88d85aeb92edd512d12ccd08d4c0c6520d170388ff6205e6a464b32 |
| Buyer reclaim refund | 8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561 |

### Recipient monitor during dispute

Channel CB5HRYGLYXQE26K4SUL4CKJXCCWH3RNREDEPRA2VVPN24H2PXLV5POT3 used a twenty-ledger refund waiting period. A live `pnpm orbit serve` process was connected to a scripted SSE backend, not a real model. The buyer ran one inference job that produced two chunks and two cumulative one-stroop vouchers. While the provider was still serving, the buyer invoked close-start. The recipient watcher saw the close event at ledger 6356280 and automatically submitted the latest cumulative voucher. The close transferred 2 stroops to the provider and returned 98 stroops to the buyer. `pnpm orbit reconcile` checked three entries with no mismatches.

| Operation | Testnet hash |
|---|---|
| Channel open | 7b1c2bf49e014f7398cbb1f819a71cb846147ad735e0c90477ad6ff5d320bc26 |
| Buyer close-start | 793db4b6c1c2977b53646d769e377ea3e41b356d7fbbb96dc602faa8bccae03f |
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
