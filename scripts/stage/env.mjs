// The stage environment (docs/ops/stage.md): one file, .env.stage, at the repo
// root. `node scripts/stage/env.mjs` makes it, with new random secrets and empty
// slots for the four values only the owner has.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const STAGE_FILE = path.join(ROOT, ".env.stage");
export const PRODUCTION_REF = "sakwqwocbccpyrmwjowq";

const OWNER_KEYS = ["DATABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];

const SECRETS = [
  "REVALIDATE_SECRET",
  "INTERNAL_API_SECRET",
  "ORDER_ACCESS_SECRET",
  "SIGNUP_INTENT_SECRET",
  "INTEGRATIONS_ENCRYPTION_KEY",
  "CRON_SECRET",
  "CHAT_VISITOR_SECRET",
  "STORE_PREVIEW_SECRET",
  "MCP_TOKEN_PEPPER",
  "FORM_IP_HASH_SALT",
  "STORE_BUILD_IP_SALT",
];

/** The project a Supabase connection string points at, or null. */
export function projectRef(connection) {
  try {
    const { username, hostname } = new URL(connection);
    const pooled = /^postgres\.([a-z0-9]{20})$/.exec(decodeURIComponent(username));
    const direct = /^db\.([a-z0-9]{20})\.supabase\.co$/.exec(hostname);
    return pooled?.[1] ?? direct?.[1] ?? null;
  } catch {
    return null;
  }
}

/** The stage values with the derived ones added. Throws before anything can reach production. */
export function resolveStage(values) {
  const missing = OWNER_KEYS.filter((key) => !values[key]?.trim());
  if (missing.length) throw new Error(`.env.stage is missing: ${missing.join(", ")}`);
  const ref = projectRef(values.DATABASE_URL);
  if (!ref) throw new Error("DATABASE_URL is not a Supabase connection string. Copy the Session pooler one, and percent-encode the password.");
  if (ref === PRODUCTION_REF) throw new Error("DATABASE_URL points at PRODUCTION. Use the Tallaby Stage project.");
  const stage = Object.fromEntries(Object.entries(values).filter(([key, value]) => key !== "PROD_DATABASE_URL" && value !== ""));
  for (const [key, value] of Object.entries(stage)) {
    if (value.includes(PRODUCTION_REF)) throw new Error(`${key} points at PRODUCTION.`);
  }
  const url = stage.NEXT_PUBLIC_SUPABASE_URL ?? `https://${ref}.supabase.co`;
  if (new URL(url).hostname !== `${ref}.supabase.co`) throw new Error("NEXT_PUBLIC_SUPABASE_URL and DATABASE_URL name two different projects.");
  return { ref, values: { ...stage, NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PROJECT_ID: ref } };
}

export function readStageFile() {
  if (!existsSync(STAGE_FILE)) throw new Error("No .env.stage yet. Run: node scripts/stage/env.mjs");
  return parseEnv(readFileSync(STAGE_FILE, "utf8"));
}

export function template(random = () => randomBytes(32).toString("hex")) {
  return [
    "# Tallaby Stage (docs/ops/stage.md). Never commit this file.",
    "",
    "# Stage project > Connect > Session pooler (port 5432). Percent-encode the password.",
    "DATABASE_URL=",
    "# Stage project > Settings > API Keys: the publishable (anon) key and the secret (service_role) key.",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY=",
    "SUPABASE_SERVICE_ROLE_KEY=",
    "",
    "# Only for building the database: the PRODUCTION Session pooler string. Read from, never written to.",
    "# Delete this line's value once stage is built.",
    "PROD_DATABASE_URL=",
    "",
    "# Optional, test keys only. Empty means that feature is off on stage.",
    "GOOGLE_GENERATIVE_AI_API_KEY=",
    "RESEND_API_KEY=",
    "PAYMOB_SECRET_KEY=",
    "PAYMOB_PUBLIC_KEY=",
    "PAYMOB_HMAC_SECRET=",
    "PAYMOB_CARD_INTEGRATION_ID=",
    "",
    "# Generated for stage. No need to change.",
    ...SECRETS.map((key) => `${key}=${random()}`),
    "",
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (existsSync(STAGE_FILE)) {
    console.log(".env.stage is already there; left as it is.");
  } else {
    writeFileSync(STAGE_FILE, template(), { flag: "wx" });
    console.log(`Made ${STAGE_FILE}`);
  }
}
