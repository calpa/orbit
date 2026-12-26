# Tamper-evident audit exports

An Orbit v1 bundle is a deterministic snapshot of one ledger. Keep a trusted
copy of its head separately to detect a rewritten export. Anyone with the file
can edit rows and recalculate an internally consistent chain.

## Export and verify

After [workspace setup](../README.md#how-to-run), select the existing ledger,
asset and mode using the [configuration reference](configuration.md).
The SDK can create an empty database if the path is wrong. Check the counts
and asset before relying on the snapshot.

```sh
pnpm -s audit:export --out audit.json
pnpm -s audit:export --verify audit.json
```

Export writes a new file with mode `0600` and refuses to overwrite an existing
path. Omit `--out` to write canonical JSON to stdout. Add `--json` to suppress
the export summary on stderr. Use `--env PATH` to load a trusted environment
file outside the checkout. Existing process variables take precedence.

Verification reads only the file by default, even when there is an anchor. It
prints JSON with `ok`, the entry count in `entries`, the recomputed `head` and
`errors`. Exit code 0 means success and 1 means failure. No key or network
access is required for local export or verification.

## Snapshot and ordering

The outer object contains `version` (1), `generatedAt` (ISO timestamp), `asset`
(the exact ledger identifier, including the SDK mode prefix), `entries`, `head`,
`counts` and an optional `anchor`. Each entry contains `seq`, `type`, `id`,
`data`, `prev` and `hash`. Rows appear in these groups, ordered ascending
within each group.

| Type | Order | Entry ID | Data | Count key |
| --- | --- | --- | --- | --- |
| `job` | id | id | id, task, cap | jobs |
| `line` | id | id | id, job, kind, provider, reserved, actual, day, tokens, proof, output, payer, reason, fee_payer, fee | lines |
| `event` | line, ref | ref | line, ref | events |
| `income` | ref | ref | ref, amount | income |
| `policy_check` | line | line | All columns of each optional `policy_checks` row | policyChecks |

Nulls are preserved. Line output is parsed as JSON when possible and retained
as text otherwise. Proof stays in its stored form. Older databases without
`policy_checks` report zero checks. Amounts retain the ledger's atomic units.

The exporter never reads `submissions`. Signed bearer drafts, encoded envelopes
and submission hints stay out of the bundle. Pending lines and their event
references, including transaction hashes, remain visible. Counts cover only
exported rows. The bundle can still contain private tasks, URLs, payment
identities and provider responses. Protect it accordingly.

## Hash chain

1. Start with `seq = 1` and `prev` equal to 64 ASCII zeroes.
2. Serialize `{ seq, type, id, data }` as canonical JSON. Sort object keys
   recursively in UTF-16 code unit order, preserve array order and omit
   whitespace. Encode strings, finite numbers, booleans and null using
   JavaScript JSON encoding. Unsupported values such as bigint are rejected.
3. Compute the lowercase hexadecimal SHA-256 of the UTF-8 bytes of
   `prev + "\n" + canonicalJson({ seq, type, id, data })`. The separator is
   one LF byte. Store the digest as `hash` and use it as the next `prev`.
4. The final digest is the head. For zero entries, use the lowercase hex
   SHA-256 of UTF-8 `"orbit-audit-v1:genesis:" + asset`.

Verification checks version, entry structure, contiguous sequence, links,
hashes, head and counts. The chain excludes timestamps and anchor metadata.
Only the empty head binds the asset directly. For nonempty exports, verify
the expected asset and mode separately. The chain cannot establish that a
snapshot is complete, that a payment settled, or that a timestamp is accurate.
A later export can reorder entries as jobs are added or reservations settle.

## Optional Stellar Testnet anchor

**Live anchoring was exercised on Stellar Testnet on 2026-12-27 HKT (2026-12-26 in UTC)** for the
28-entry enterprise ledger: anchor tx
`97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea`, and
`--verify --anchor` returned `ok: true`. The first command below signs and
broadcasts a Testnet transaction. It requires `ORBIT_SECRET_KEY`, refuses
simulation and can incur a network fee and an account reserve for a new data
entry. The second command only reads RPC data.

```sh
pnpm -s audit:export --anchor --out anchored.json
pnpm -s audit:export --verify anchored.json --anchor
```

The transaction writes the full 64-character head to the source account's
`orbit.audit` data entry. Its text memo uses the first 28 hex characters
to fit the 28-byte limit. A later anchor replaces the account data value.
The bundle records the transaction reference, memo, source, network
(`testnet`) and local `recordedAt` timestamp.

If submission or confirmation loses its RPC connection, check the transaction
reference in the error before trying again. The transaction may still settle.
The CLI reserves the output path before submission, so an unsuccessful run
can leave an empty file. Check the exit code before using the export.

With `--verify --anchor`, the CLI checks the local chain first, then requires
a successful Testnet transaction with the recorded hash, source, memo and
full head in the single ManageData operation. Missing anchors, mismatches and
unavailable RPC history fail verification. Compare the source or transaction
reference with an independently trusted record. A different account could
publish its own chain. Keep the bundle and trusted reference outside the
ledger, since RPC history may expire.
