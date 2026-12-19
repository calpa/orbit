# Integer ledger and replay

Store seven-decimal assets as safe integer units. A file is bound to one asset and simulation mode. BEGIN IMMEDIATE encloses cap reads and reservation insertion. Actual replaces reserved in cap calculations when known. A zero actual can represent a confirmed full refund. Failed operations can leave pending reservations that require manual investigation.

Line IDs identify receipts. A unique proof can only belong to one line. Identical completion replay is harmless and changed amounts, proofs or token counts fail. Income is independently deduplicated by transaction. New CLI invocations intentionally create new jobs. Never use replay of a command as a recovery mechanism.

SQLite user_version 1 adds the public payer for pending x402 recovery. Run migrations under the same immediate lock as asset binding. Version-zero receipts require an operator-supplied original buyer identity. New receipts retain the signer identity and response before polling. Recovery only finalizes a single matching transfer and cannot replay a purchase or reconstruct missing output.
