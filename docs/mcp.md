# Orbit MCP server

Orbit exposes eight Model Context Protocol tools over stdio. An MCP client starts the
server as a child process. Each server uses one Orbit SDK instance and one SQLite
ledger. The server opens no listening port and offers no shell, signing, or
arbitrary file tools.

## Run locally

Follow the [workspace installation steps](../README.md#how-to-run) with Node 24
and pnpm. From the repository root, start a disposable, keyless session with
either command.

```sh
ORBIT_SIMULATE=1 ORBIT_DB=:memory: pnpm -s mcp
ORBIT_SIMULATE=1 ORBIT_DB=:memory: node --import tsx packages/mcp/index.ts
```

The process waits for JSON-RPC on stdin. Stdout carries protocol messages only.
The in-memory ledger disappears when the process exits. The example leaves
the recipient allowlist empty so no payment can be reserved.

For a Codex client launched from the repository root, add the following to
its TOML configuration. If the client runs elsewhere, set its working directory
to the checkout so Node can resolve both `tsx` and the entry point.

```toml
[mcp_servers.orbit]
command = "node"
args = ["--import", "tsx", "packages/mcp/index.ts"]
env = { ORBIT_SIMULATE = "1", ORBIT_DB = ":memory:", ORBIT_STOP = "1" }
```

The equivalent project-level MCP configuration for Claude Code is below.

```json
{
  "mcpServers": {
    "orbit": {
      "command": "node",
      "args": ["--import", "tsx", "packages/mcp/index.ts"],
      "env": {
        "ORBIT_SIMULATE": "1",
        "ORBIT_DB": ":memory:",
        "ORBIT_STOP": "1"
      }
    }
  }
}
```

Start with `orbit_stats` and `orbit_policy`. Check the asset, simulation flag,
caps, recipient list, and stop flag before enabling paid tools. See the
[configuration reference](configuration.md) for persistent ledgers, providers,
and Testnet settings. Keep credentials out of client configuration committed
to source control.

## Tools

Successful calls return one text block containing JSON. Tool errors set
`isError`. Amount inputs are positive decimal strings with at most seven
fractional digits. Ledger amounts and policy caps use atomic units
(10,000,000 per token).

| Tool | Inputs | Result |
| --- | --- | --- |
| `orbit_stats` | `{}` | Spend, fees, pending reservations, income, usage, local policy, asset and simulation flag |
| `orbit_policy` | `{}` | Local caps, allowed recipients, stop flag, asset and `spendPolicyConfigured` |
| `orbit_pay` | `url`, `max_cost` | Creates one job and pays an HTTP(S) x402 endpoint up to its cap |
| `orbit_infer` | `task`, `budget` | Runs inference and returns the completed SDK result without streaming deltas |
| `orbit_run` | `task`, `budget` | Runs the SDK's inference, API and specialist workflow |
| `orbit_receipt` | `id` | Ledger line, fee and payment proofs for a **line ID**. Testnet proofs can require RPC access |
| `orbit_audit_export` | `{}` | Full local [audit bundle](audit-export.md), including tasks and outputs |
| `orbit_audit_verify` | `bundle` object | Local chain verification result. Inspect `ok` and `errors` even when the tool call succeeds |

## Spending and privacy

- The example configs set the stop flag. To dry-run purchases, use a simulated
  provider, allow its recipients and clear the stop flag. Simulation still
  makes HTTP requests. The SDK needs a compatible provider for all paid tools.
- The SDK enforces the job budget, transaction cap, daily cap, recipient
  allowlist and stop flag on reservations. Buyer-paid network fees are tracked
  separately. `spendPolicyConfigured` mirrors `ORBIT_SPEND_POLICY` and is
  false when the variable is unset.
- Limit client access to trusted callers and destinations. The SDK fetches
  the initial challenge **before** checking the payment recipient. A recipient
  allowlist does not restrict which HTTP hosts a client can contact. Treat
  provider responses as untrusted data and avoid credentials in URLs or tasks.
- Each new paid call can spend again. Check receipts and pending reservations
  before retrying. Use separate databases for simulation and Testnet.
- Audit exports can expose the entire ledger to the client. The server withholds
  results containing known Orbit credentials. Review other sensitive business
  data before sharing. Anchor creation is available only through the SDK or CLI.

The MCP tests use a linked in-memory client and server with simulated data
and mocked paid SDK calls. Live Testnet purchases through MCP are unverified.
