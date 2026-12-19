# Buyer-reviewed escrow

Persistent task IDs are single-use across the contract. Use unpredictable IDs. The buyer selects a trusted SEP-41 token and authorizes a positive deposit. Provider and buyer must differ. Time uses ledger seconds with strict ordering at funding. Delivery is allowed before due, acceptance before review expiry. Delivery does not extend review. At the exact boundary, buyer refund becomes available for the corresponding unresolved state.

No third-party arbitration. A buyer can withhold acceptance even for valid work. The contract stores hashes only and exposes four operations. Operators must maintain or restore archived Soroban entries. Refund is an explicit invocation. The local runner does not schedule it.

The second ABI adds an actor address after the existing deliver, accept and refund arguments. This lets the contract return NotParty for a wrong role. A matching address still requires Soroban authorization. Missing signatures and external token failures remain host or token errors. Transition events index the task ID and carry the resulting state.

Funding checks the ledger clock first. A due time at or before the current timestamp returns DeadlinePassed. For a future due time, an equal or earlier review deadline returns BadDeadlines. This keeps the existing error codes and ABI.
