# Orbit spend-policy circuit

This standalone Noir project proves that four positive payments fit two caps and use providers from a four-address Merkle tree. [Run the example and inspect the Testnet transactions](../../docs/zk.md).

- [main.nr](src/main.nr) defines the statement and [tests.nr](src/tests.nr) exercises its boundaries.
- [receipts.json](receipts.json) and [Prover.toml](Prover.toml) are **synthetic, public fixtures**. The latter includes the sample salt. Keep actual receipts and salts private.
- [artifacts](artifacts/) contains the exact ZK proof verified on public Testnet. [testnet-evidence.json](testnet-evidence.json) records the deployment, invocation and toolchain.
- [The input adapter](../scripts/orbit-proof-inputs.ts) accepts a read-only Orbit database or receipt JSON. [The prover](../scripts/prove.sh) writes into the ignored `target/` directory.

The verifier checks a statement about a batch. Orbit's payment authorization, ledger accounting and SpendPolicy contract are unchanged.
