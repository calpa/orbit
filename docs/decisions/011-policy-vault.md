# A single-asset treasury with a ledger-checked daily cap

Status (2026-12-27): PolicyVault is deployed on Stellar Testnet at `CDBKZJFTFIMGPT7QHKFV672ZLCV3DYQXOM3ITTIZMR3I2XYHAJ2UXICV`; live deposit, `set_policy`, operator pay and owner withdraw evidence is in `docs/progress.md`. The CLI's `orbit policy` command reads `spend-policy` views only and cannot read this contract; its `policy()` and `daily()` views have no CLI reader, and no Orbit client path pays from the vault. Each instance fixes one trusted SEP-41 token contract at construction. Amounts use the asset's smallest units. The owner should use a separate signing identity from the operator.

## Payment and recovery rules

The operator signs `pay(provider, amount, day)`. The vault requires `day == ledger.timestamp() / 86_400`. Allowing an operator to choose the bucket would let a compromised key reset spend on each payment. A payment crossing midnight UTC can fail with `InvalidDay`. The caller must sign again for the new day. The daily view returns the last successful payment bucket, including on days with no payments. Policy edits and key rotation preserve that bucket.

A pause blocks operator payments. Depositors can still authorize a top-up, and the owner can withdraw without spending the operator's allowance. A failed token call returns `TransferFailed` and reverts the invocation, including a pending bucket update. Self-transfers also fail because a token could report success without moving funds. The contract assumes the asset implements SEP-41 correctly.

## Ownership and authorization

OpenZeppelin stores the sole owner and pause flag. Its `get_owner()` view, the `owner()` alias and `policy().owner` return an optional address. The current owner initiates `transfer_ownership(new_owner, live_until_ledger)`. The recipient must call `accept_ownership()` before the transfer expires. Both `pause(caller)` and `unpause(caller)` require the current owner's authorization and matching address. Missing signatures fail in the Soroban host. The `NotOperator` code is reserved because `pay` authenticates the stored operator directly.

**Renouncing ownership is permanent.** It disables withdrawals, policy edits, key rotation and pause controls. Renouncing while paused can strand the entire balance. Renouncing while active leaves the existing operator able to spend within the fixed policy. Use two-step ownership transfer for succession.

## OpenZeppelin compatibility

The published `stellar-access` and `stellar-contract-utils` 0.8.0 manifests require Soroban SDK 28. Their environment and address types differ from SDK 30.1.0. The workspace pins local 0.8.0 packages under [vendor/openzeppelin](../../vendor/openzeppelin/) with SDK 30.1.0 manifests and only the required modules exported.

The `ownable`, `role_transfer` and `pausable` directories, including tests, match the registry sources byte for byte. Both packages identify [this upstream revision](https://github.com/OpenZeppelin/stellar-contracts/tree/ddc327eb92d63709436da3a8455f641c2d5476c5). The [MIT license](../../vendor/openzeppelin/LICENSE) accompanies them. Review the compatibility build and vault independently before using real funds. Revisit vendoring when upstream supports the workspace SDK.
