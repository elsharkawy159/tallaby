// `node scripts/stage/vercel-env.mjs` writes .env.stage.vercel: the secrets the
// stage projects on Vercel share, to import once as shared variables
// (docs/ops/stage.md). Addresses are set on each project, not here.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, readStageFile, resolveStage } from "./env.mjs";

export const VERCEL_FILE = path.join(ROOT, ".env.stage.vercel");

const ON_EACH_PROJECT = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PROJECT_ID"];

export function vercelFile(stage) {
  const database = new URL(stage.values.DATABASE_URL);
  // Serverless functions need Supabase's transaction pooler; the session one runs out of connections.
  if (database.hostname.endsWith(".pooler.supabase.com")) database.port = "6543";
  const values = { ...stage.values, DATABASE_URL: database.toString() };
  return Object.entries(values)
    .filter(([key]) => !ON_EACH_PROJECT.includes(key))
    .map(([key, value]) => `${key}=${value}\n`)
    .join("");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const file = vercelFile(resolveStage(readStageFile()));
    writeFileSync(VERCEL_FILE, file);
    console.log(`Made ${VERCEL_FILE} with: ${file.trim().split("\n").map((line) => line.split("=")[0]).join(", ")}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
