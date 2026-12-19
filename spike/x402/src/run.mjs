/**
 * Runs one complete payment and stops every process afterwards.
 *
 *   npm run spike -- hosted         # resource server + client, x402.org facilitator (sponsored fees)
 *   npm run spike -- self-hosted    # facilitator + resource server + client, all on this machine
 *
 * Evidence is written to evidence/<mode>-facilitator/.
 */
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

const mode = process.argv[2] ?? "hosted";
const selfHosted = mode === "self-hosted";
const evidenceDir = `evidence/${mode}-facilitator`;
const facilitatorUrl = selfHosted ? "http://localhost:4022" : "https://www.x402.org/facilitator";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function start(script, env = {}) {
  return spawn(process.execPath, [join(here, script)], {
    env: { ...process.env, X402_EVIDENCE_DIR: evidenceDir, ...env },
    stdio: ["ignore", "inherit", "inherit"],
  });
}

async function waitFor(url, child) {
  for (let i = 0; i < 80; i += 1) {
    if (child.exitCode !== null) throw new Error(`${url}: process exited with code ${child.exitCode}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await sleep(500);
  }
  throw new Error(`${url}: not ready after 40s`);
}

const children = [];
try {
  if (selfHosted) {
    children.push(start("facilitator.mjs"));
    await waitFor("http://localhost:4022/health", children.at(-1));
  }
  children.push(start("server.mjs", { X402_FACILITATOR_URL: facilitatorUrl }));
  await waitFor("http://localhost:3000/health", children.at(-1));

  const client = start("client.mjs");
  const code = await new Promise((resolve) => client.on("exit", resolve));
  if (code !== 0) throw new Error(`client exited with code ${code}`);
  console.log(`\nevidence written to spike/x402/${evidenceDir}/`);
} finally {
  for (const child of children) child.kill();
}
