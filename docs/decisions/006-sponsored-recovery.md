# Recover sponsored x402 payments

The facilitator supplies the source, sequence and fee bump after the buyer sends the authorization. The final hash is unavailable at signing. Persist the draft hash, private XDR, payer and first ledger before submission. Treat the header as a lookup hint. Match the signed authorization in the submitted envelope and verify its transfer before charging. With no usable hint, scan RPC transactions over the authorization lifetime. Fail closed on missing history. Never send another signature during recovery.

Only the first RPC page must reach the submission ledger. Follow advancing cursors on later pages, whose oldest ledger can move forward. A missing or stalled cursor before the scan finishes still blocks release.

A lost response leaves the buyer uncertain even when the job has budget for another charge. Block a new payment for that job while a submission has a null actual amount. Keep settled and released drafts for audit. Independent jobs can still buy from the same provider.

A failed transaction can pay fees without consuming the authorization. Continue scanning for a successful transfer. Only an explicit FAILED status can exclude a matching candidate. A transfer mismatch or RPC error still blocks release. Store the failed hash as the release reason in the same SQLite transaction as the zero charge.
