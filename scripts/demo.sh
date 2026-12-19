#!/usr/bin/env bash
# Live Testnet MPP. The caller supplies a funded channel and a running model.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ORBIT_MODEL:?set the backend model identifier}"
: "${ORBIT_CHANNEL:?configure a funded Testnet channel}"
export ORBIT_URL="http://127.0.0.1:${PORT:-4020}"
node --import tsx apps/cli/index.ts serve --backend "${1:-${ORBIT_BACKEND:-http://127.0.0.1:8080/v1}}" &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
for ((i=0;i<100;i++)); do
  kill -0 "$pid"
  if curl -s -o /dev/null "$ORBIT_URL/api"; then
    kill -0 "$pid"
    pnpm orbit infer --task "${2:-Count to ten}" --budget "${3:-0.0000002}"
    exit
  fi
  sleep .1
done
echo "Provider startup timed out" >&2
exit 1
