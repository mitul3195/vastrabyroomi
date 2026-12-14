/**
 * Fails if anything secret could reach a browser. Run after `next build`:
 *
 *   npm run check:secrets
 *
 * Scans everything the build serves publicly — `.next/static/**` (client JS/CSS) plus the
 * prerendered `.html` / `.rsc` files under `.next/server/app/**` — for:
 *  1. the actual values of server-only secrets (from the environment and `.env.local`, if present)
 *  2. server-only env var *names* in client JS (a sign server code was bundled for the browser)
 *  3. server-only modules in client JS (`node-appwrite`)
 *  4. well-known secret shapes (Appwrite API keys, private-key blocks)
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const STATIC_DIR = join(ROOT, ".next", "static");
const PRERENDER_DIR = join(ROOT, ".next", "server", "app");

/** Server-only variables (see src/server/env.ts). NEXT_PUBLIC_* values are public by design. */
const SECRET_VARS = [
  "APPWRITE_API_KEY",
  "ORDER_ACCESS_SECRET",
  "PHONE_HASH_SALT",
  "TURNSTILE_SECRET_KEY",
  "UPSTASH_REDIS_REST_TOKEN",
  "ADMIN_PASSWORD",
  "ADMIN_DEV_PASSWORD",
  "PHONEPE_CLIENT_SECRET",
  "PHONEPE_WEBHOOK_PASSWORD",
] as const;

const SECRET_SHAPES: [string, RegExp][] = [
  ["Appwrite API key", /\bstandard_[0-9a-f]{64,}\b/],
  ["private key block", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

const SERVER_MODULES = ["node-appwrite"];

function readEnvLocal(): Record<string, string> {
  const file = join(ROOT, ".env.local");
  if (!existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m) continue;
    out[m[1]!] = m[2]!.replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}

function walk(dir: string, keep: (file: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) files.push(...walk(full, keep));
    else if (keep(full)) files.push(full);
  }
  return files;
}

if (!existsSync(STATIC_DIR)) {
  console.error("No .next/static directory — run `npm run build` first.");
  process.exit(1);
}

const envLocal = readEnvLocal();
const secretValues = SECRET_VARS.flatMap((name) => {
  const value = process.env[name] ?? envLocal[name];
  // Ignore empty/short values and placeholders: they can't be meaningfully searched for.
  return value && value.length >= 8 && !value.startsWith("[") ? [{ name, value }] : [];
});

const clientFiles = walk(STATIC_DIR, (f) => /\.(js|css|json|txt|map)$/.test(f));
const prerendered = walk(PRERENDER_DIR, (f) => /\.(html|rsc|body)$/.test(f));
const problems: string[] = [];

for (const file of [...clientFiles, ...prerendered]) {
  const text = readFileSync(file, "utf8");
  const rel = relative(ROOT, file);
  const isClientJs = file.startsWith(STATIC_DIR) && file.endsWith(".js");

  for (const { name, value } of secretValues) {
    if (text.includes(value)) problems.push(`${rel}: contains the value of ${name}`);
  }
  for (const [label, re] of SECRET_SHAPES) {
    if (re.test(text)) problems.push(`${rel}: looks like it contains a ${label}`);
  }
  if (isClientJs) {
    for (const name of SECRET_VARS) {
      if (new RegExp(`\\b${name}\\b`).test(text)) {
        problems.push(`${rel}: references server-only env var ${name}`);
      }
    }
    for (const mod of SERVER_MODULES) {
      if (text.includes(mod)) problems.push(`${rel}: includes server-only module ${mod}`);
    }
  }
}

const scanned = `${clientFiles.length} client files + ${prerendered.length} prerendered pages`;
if (problems.length) {
  console.error(`✗ Secret scan failed (${scanned}):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(
  `✓ No secrets in the public build (${scanned}; ${secretValues.length} secret values checked).`,
);
