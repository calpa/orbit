# Architecture

The Node 24 CLI calls the TypeScript SDK. Schemas parse decimal prices, bound integer units and select Testnet assets. SQLite serializes reservations across local processes. The rails package uses Stellar exact authorization and the Stellar SDK for escrow. The channel package wraps Stellar MPP with an atomic SQLite store. The provider adapts Node HTTP to Fetch requests and listens on loopback.

## Purchase sequence

1. Discover a quote at a supplied URL. The SDK accepts the first v2 exact Testnet offer for its configured asset. Operators allowlist beneficiary addresses and channel IDs. Review endpoint URLs independently before sending prompts.
2. Create a job, then reserve each item before signing. Pending obligations count against the job and every UTC day until resolved. A later rejection leaves earlier purchases intact. Local caps cover purchase principal. Fees, funded channel capacity and storage rent are separate operator expenses.
3. The provider verifies and settles before backend work. SQLite claims a unique transaction ID before dispatch. The buyer checks the RPC transfer event. The ledger retains returned usage and output. Service failure after payment can still cost money.
4. A scripted specialist uses a second signing identity in the demo process. SHA-256 of the receipt ID gives the escrow ID. Terms and delivery commit to UTF-8 task and review text. The buyer automatically accepts a successful scripted delivery. The script chooses ten and twenty minutes from its local clock.
5. Live inference opens one OpenAI-compatible generation stream capped by the job budget. The first MPP request opens a downstream SSE stream. Each further nonempty delta waits for a paid claim on the same channel. A dedicated channel, one active writer and persistent state on both sides are assumed. Stop serving before operator close. The keyless simulation uses repeated scripted x402 requests.
6. For the USDC demonstration, Friendbot funded two accounts. Both established trustlines to the issuer returned by the configured token contract. A strict-receive path payment exchanged XLM through public Testnet liquidity. Availability and price can change. Verify the derived contract ID and bound the source amount before signing.

## Failure handling and scope

On ambiguous results, keep the reservation and inspect transaction history before any retry. Escrow submissions persist their expected hash before broadcast. A saved hash can refer to a failed transaction. Receipt lookup checks RPC inclusion and success, while x402 purchase additionally checks transfer fields. The ledger does not prove service quality, bind the response to an authorization nonce or synchronize across machines. Read-only reconciliation flags unavailable evidence and unsettled amounts. No automatic repair, channel dispute watcher, distributed identity separation or prompt encryption. Protect the database like application data. Do not use real funds.

Both refund scripts set delivery and review deadlines 60 and 75 seconds from local time. They wait for the ledger clock to reach the delivery deadline for undelivered work or the review deadline for delivered work. Each verifies the return transfer before recording zero principal spent. Published MPP could not decode the current ledger, so builds pin a tested upstream commit. See [decisions](decisions/) and [verification log](progress.md).

## Testing boundary

CI uses local tests and a simulated streaming backend. The first hosted jobs were blocked by the account's billing or spending limit. Run `pnpm verify` separately for live Testnet evidence. It reads public transaction IDs from the build log without using a signing key.

The CLI captures environment settings once per invocation. Restart long-running processes after changing policy. Escrow uses an explicit role address checked against the task before host authorization and publishes Transition events. For x402, polling backs off for about 30 seconds on missing transactions. Use settle with a receipt ID for later verification. Missing or mismatched evidence keeps principal reserved. See [ledger migrations](decisions/003-ledger.md).

[Sponsored recovery](decisions/006-sponsored-recovery.md) uses schema version 3. The submissions table holds redeemable XDR separately from printable receipts. Settlement atomically replaces the draft reference with a verified envelope hash. Release closes an unpaid line at zero after authorization expiry, a 30-second retry window, a NOT_FOUND or matching FAILED lookup and a complete history scan without a successful match. The nullable reason column records a failed hash without replacing the draft proof. Legacy proofless release requires explicit risk acceptance. RPC retention gaps block automatic recovery.

A pending x402 draft blocks further purchases through `Orbit.pay` on the same job across all payees. The SDK checks before requesting a quote and the ledger checks again inside the draft write transaction. If another draft won the race, the SDK closes its unsent reservation at zero.
