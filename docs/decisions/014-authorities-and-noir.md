# 014 — Independent authorities and Noir UltraHonk attestation

## Context

Self-verification alone is weak for enterprise adoption: the client, ledger and verifier are all
Orbit's own code. The Stellar ecosystem offers audited contract libraries, independent chain
indexes, reproducible source verification and on-chain verification of zero-knowledge proofs. The
hackathon brief rewards real Stellar integration, and the team had an existing Noir toolchain and a
concrete policy statement worth proving without revealing per-payment amounts in the proof.

## Decision

- **OpenZeppelin Stellar Contracts v0.8.0** for `policy-vault` access control and pause
  (`stellar-access` `Ownable`, `stellar-contract-utils` `Pausable`, pinned `=0.8.0`); audit history
  in the library's `audits/` directory (v0.7.0 covers Pausable, v0.6.0 + Certora cover Ownable,
  v0.8.0 release audit 2026-10-20).
- **stellar.expert Explorer API** as an independent second index: `pnpm witness` reads
  `/explorer/testnet/contract/<id>` for configured contracts (creator, wasm hash, invocations,
  events, errors); Testnet endpoints are free and keyless (anonymous limit 30 requests/minute).
- **Horizon** for full history when the public Soroban RPC retention window (~7 days, 120,960
  ledgers) has aged out a transaction.
- **SEP-58 reproducible builds and Soroban Verifier (SCVS)** at `https://sv.blocksmith.co` (staging
  `https://staging.sv.blocksmith.co`): deploy Wasm built with SEP-58 metadata (`bldimg`,
  `source_sha256`, `source_uri`, `bldopt`) from a release source archive built with
  `stellar contract build archive`; submit the archive manifest for sandboxed rebuild and
  byte-for-byte comparison. Reports are written to Arweave/Irys and cannot be withdrawn; staging is
  used before production.
- **Noir UltraHonk on Soroban**: a Noir circuit (`zk/policy-attestation`) proves, for private
  receipts and allowlist witnesses, that every amount is within the per-transaction cap, the total
  is within the daily cap, each provider is in the allowlist Merkle root and the receipts match a
  public commitment. The proof is verified on Stellar Testnet by Nethermind's
  `rs-soroban-ultrahonk` verifier contract (`verify_proof`).

## Consequences and limits

- A SCVS `verified` result means "this source, built this way, yields these bytes"; it is not an
  audit or endorsement. SCVS is free and grant-funded; its continued operation is not guaranteed, so
  reports and hashes would be copied into the repository. None exists today: no production submission was
  published, and the staging rebuilds of the older escrow archive mismatched.
- OpenZeppelin's audit covers its library, not Orbit; Orbit's contracts are not independently
  audited. The upstream one-way channel is unaudited.
- The default UltraHonk flavour (`UltraKeccakFlavor`, bb target `evm-no-zk`) certifies a public
  statement and does **not** hide the witness; public inputs are visible. The deployed verifier uses `UltraKeccakZKFlavor` (flavour 1, bb target
  `evm`), which hides the witness; see [zk.md](../zk.md).
- Scout static analysis was attempted but could not be installed on this machine (upstream nightly
  rustc pin mismatch); no clean static-analysis result is claimed.
- SEP-55 GitHub attestation is not claimed: the repository uses Luxor CI, not a GitHub Actions
  release workflow.
