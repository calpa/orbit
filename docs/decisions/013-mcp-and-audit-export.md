# 013 — MCP server and tamper-evident audit export

## Context

Orbit's CLI is convenient for operators, but agent runtimes increasingly discover tools through the
Model Context Protocol (MCP). Separately, receipts lived in local SQLite and could be reconciled
against the chain, but there was no portable, tamper-evident export that a finance or audit team
could archive and verify offline.

## Decision

- **MCP server (`packages/mcp`).** A stdio server built on `@modelcontextprotocol/sdk` exposes typed
  tools: `orbit_stats`, `orbit_policy`, `orbit_pay`, `orbit_infer`, `orbit_run`, `orbit_receipt`,
  `orbit_audit_export`, `orbit_audit_verify`. Tools call the same SDK and ledger policy enforcement,
  return JSON text content, catch errors as tool errors, never print environment secrets, and
  expose no arbitrary shell tool.
- **Audit export (`packages/sdk/audit-export.ts`).** Deterministic canonical JSON entries for jobs,
  lines, proof events, income and policy checks (sorted by stable keys), each wrapped in a SHA-256
  hash chain: `hash = sha256(prev + "\n" + canonical({seq,type,id,data}))` with genesis
  `prev = 64 zeros`. The bundle carries `head` and counts; `verifyAudit` recomputes the chain and
  rejects edits, deletions, reordering and head changes. Bearer authorization drafts (`submissions`)
  are deliberately excluded so an exported bundle never leaks a redeemable signature.
- **Anchor.** `anchorAudit` submits a Stellar transaction whose memo carries the first 28 hex
  characters of the head and whose `ManageData` value carries the complete 64-character head;
  `verifyAuditAnchor` fetches the transaction and compares the memo with the bundle head.
- **CLI.** `pnpm audit:export [--out FILE] [--verify FILE] [--anchor]` and `orbit audit-export` expose
  export, verification and anchoring.

## Consequences

- Offline verification is possible without database access or secrets; anchoring adds an on-chain
  timestamp and public commitment at the cost of one tiny Testnet transaction.
- Verification proves the bundle has not changed since export and matches the recorded head; it does
  not prove the ledger itself was honest at write time. Local controls remain self-attested.
- Hash-chain entries grow linearly with the ledger; acceptable for the Testnet scale here.
