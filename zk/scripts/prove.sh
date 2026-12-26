#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/../policy-attestation"

NARGO=${NARGO:-nargo}
BB=${BB:-bb}
if [[ "$("$NARGO" --version | head -n 1)" != "nargo version = 1.0.0" || "$("$BB" --version)" != "6.1.0" ]]; then
    echo 'Expected Nargo 1.0.0 and bb 6.1.0. See docs/zk.md.' >&2
    exit 1
fi

# Keep both custom inputs and the witness out of the published sample.
mkdir -p target
chmod 700 target
prover=Prover
if (( $# )); then
    prover=target/Private
    (cd ../.. && node zk/scripts/orbit-proof-inputs.ts "$@") > "$prover.toml"
fi
"$NARGO" execute --prover-name "$prover"
acir=target/policy_attestation
out=target/zk
"$BB" write_vk -t evm -b "$acir.json" -o "$out"
"$BB" prove -t evm -b "$acir.json" -w "$acir.gz" -k "$out/vk" -o "$out"
"$BB" verify -t evm -k "$out/vk" -p "$out/proof" -i "$out/public_inputs"
