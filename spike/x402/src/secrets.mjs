import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Keys live in one file outside the repository. Every script reads it from here;
 * nothing in this directory ever takes a secret as a command-line argument.
 */
export const SECRETS_PATH =
  process.env.ORBITGUARD_SECRETS ?? join(homedir(), ".secrets", "orbitguard.env");

/** Minimal KEY=VALUE parser (comments with `#`, optional surrounding quotes). */
export function parseEnvFile(text) {
  const out = {};
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    out[line.slice(0, eq).trim()] = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
  }
  return out;
}

export function loadSecrets(path = SECRETS_PATH) {
  return existsSync(path) ? parseEnvFile(readFileSync(path, "utf8")) : {};
}

export function requireKey(entries, name) {
  const value = entries[name];
  if (!value) throw new Error(`${name} is missing from ${SECRETS_PATH}; run \`npm run setup\``);
  return value;
}

/** Throws when `text` contains any secret value. Used before anything is logged or written. */
export function assertNoSecrets(text, entries = loadSecrets()) {
  for (const [name, value] of Object.entries(entries)) {
    const isSecret = /_(SECRET|API_KEY)$/.test(name);
    if (isSecret && value.length >= 8 && text.includes(value)) {
      throw new Error(`refusing to output text that contains ${name}`);
    }
  }
  return text;
}
