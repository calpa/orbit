/**
 * Testnet setup for the spike. Creates the secrets file if needed, funds the
 * accounts with Friendbot, and adds a USDC trustline to the payer and the payee.
 *
 * Prints public addresses and balances only.
 *
 *   npm run setup
 */
import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { FRIENDBOT_URL, HORIZON_URL, USDC_ISSUER } from "./network.mjs";
import { SECRETS_PATH, parseEnvFile } from "./secrets.mjs";

const KEY_NAMES = ["X402_PAYER_SECRET", "X402_PAYEE_SECRET", "X402_FACILITATOR_SECRET"];

function ensureSecrets() {
  const entries = existsSync(SECRETS_PATH) ? parseEnvFile(readFileSync(SECRETS_PATH, "utf8")) : {};
  const missing = KEY_NAMES.filter((name) => !entries[name]);
  if (missing.length === 0) return entries;

  for (const name of missing) {
    const pair = Keypair.random();
    entries[name] = pair.secret();
    entries[name.replace(/_SECRET$/, "_ADDRESS")] = pair.publicKey();
  }
  const lines = [
    "# OrbitGuard spike, Stellar testnet only. Secrets: never copy into a repo, a PR or a message.",
    ...Object.entries(entries).map(([k, v]) => `${k}=${v}`),
    "",
  ];
  mkdirSync(dirname(SECRETS_PATH), { recursive: true, mode: 0o700 });
  const tmp = `${SECRETS_PATH}.tmp`;
  writeFileSync(tmp, lines.join("\n"), { mode: 0o600 });
  chmodSync(tmp, 0o600);
  renameSync(tmp, SECRETS_PATH);
  return entries;
}

async function fund(address) {
  const res = await fetch(`${FRIENDBOT_URL}?addr=${address}`);
  // 400 means the account already exists, which is the outcome we want.
  if (!res.ok && res.status !== 400) throw new Error(`friendbot ${res.status}: ${await res.text()}`);
}

async function ensureTrustline(server, secret, asset) {
  const pair = Keypair.fromSecret(secret);
  const account = await server.loadAccount(pair.publicKey());
  if (account.balances.some((b) => b.asset_code === asset.code && b.asset_issuer === asset.issuer)) return;
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(Operation.changeTrust({ asset }))
    .setTimeout(60)
    .build();
  tx.sign(pair);
  await server.submitTransaction(tx);
}

async function printBalances(server, label, address) {
  const account = await server.loadAccount(address);
  const xlm = account.balances.find((b) => b.asset_type === "native")?.balance ?? "0";
  const usdc = account.balances.find((b) => b.asset_code === "USDC")?.balance ?? "0";
  console.log(`${label}: ${address}  XLM=${xlm}  USDC=${usdc}`);
}

const entries = ensureSecrets();
const mode = (statSync(SECRETS_PATH).mode & 0o777).toString(8);
const bytes = statSync(SECRETS_PATH).size;
console.log(`secrets file: ${SECRETS_PATH} (${bytes} bytes, mode ${mode})`);

const server = new Horizon.Server(HORIZON_URL);
const payer = Keypair.fromSecret(entries.X402_PAYER_SECRET);
const payee = Keypair.fromSecret(entries.X402_PAYEE_SECRET);
const facilitator = Keypair.fromSecret(entries.X402_FACILITATOR_SECRET);

for (const pair of [payer, payee, facilitator]) {
  await fund(pair.publicKey());
}
const usdc = new Asset("USDC", USDC_ISSUER);
for (const pair of [payer, payee]) {
  await ensureTrustline(server, pair.secret(), usdc);
}

await printBalances(server, "payer      ", payer.publicKey());
await printBalances(server, "payee      ", payee.publicKey());
await printBalances(server, "facilitator", facilitator.publicKey());

const payerAccount = await server.loadAccount(payer.publicKey());
const payerUsdc = payerAccount.balances.find((b) => b.asset_code === "USDC")?.balance ?? "0";
if (Number(payerUsdc) < 0.01) {
  console.log("\nPayer has no USDC yet: run `npm run buy-usdc` (or use Circle's faucet).");
}
