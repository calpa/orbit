# Public Testnet proof fixture

These binary files correspond to the synthetic [sample witness](../Prover.toml) and the [recorded verification](../testnet-evidence.json). Keep this set together. [SHA256SUMS](SHA256SUMS) covers the raw files.

| File | Bytes | Meaning |
| --- | ---: | --- |
| `vk` | 1,888 | Raw verification key, identical to the deployed `vk_bytes()` |
| `vk_hash` | 32 | Barretenberg's key digest, separate from the SHA-256 of `vk` |
| `public_inputs` | 192 | Six 32-byte big-endian words, in circuit order |
| `proof` | 9,536 | Randomized UltraKeccakZKFlavor proof submitted to `verify_proof` |

[Reproduction instructions](../../../docs/zk.md) rebuild into `target/zk/`. A fresh proof will differ. Compare the key and public inputs, then check the published proof against those rebuilt files.
