// `pnpm dev:stage [app …|all]`: the apps on the stage project (docs/ops/stage.md).
//
// Each app's own .env files hold production values. Values set here win over
// them, and every name those files have that stage doesn't is set empty, so
// nothing falls through to production.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { ROOT, readStageFile, resolveStage } from "./env.mjs";

const PORTS = {
  ecommerce: 3000,
  admin: 3001,
  dashboard: 3002,
  shipping: 3003,
  marketing: 3004,
  talent: 3005,
  partners: 3006,
  careers: 3007,
  chat: 3008,
  backend: 4000,
};
const DEFAULT_APPS = ["backend", "ecommerce", "dashboard", "admin"];
const ENV_FILES = [".env", ".env.local", ".env.development", ".env.development.local"];
const local = (app) => `http://localhost:${PORTS[app]}`;

/** What one app runs with, over the shell's own variables. */
export function appEnv(app, stage, fileKeys) {
  const own = {
    NODE_ENV: "development",
    NEXT_PUBLIC_ROOT_DOMAIN: "localhost",
    NEXT_PUBLIC_SITE_URL: local(app),
    NEXT_PUBLIC_STOREFRONT_URL: local("ecommerce"),
    NEXT_PUBLIC_ECOMMERCE_URL: local("ecommerce"),
    NEXT_PUBLIC_DASHBOARD_URL: local("dashboard"),
    NEXT_PUBLIC_SUPABASE_ADMIN_AUTH_COOKIE_NAME: `sb-${stage.ref}-admin-auth-token`,
    ECOMMERCE_URL: local("ecommerce"),
    FRONTEND_URL: local("ecommerce"),
    DASHBOARD_URL: local("dashboard"),
    ADMIN_URL: local("admin"),
    MARKETING_URL: local("marketing"),
    BACKEND_API_URL: local("backend"),
    ...stage.values,
  };
  return { ...Object.fromEntries(fileKeys.map((key) => [key, ""])), ...own };
}

/** The names (never used for their values) in the env files an app would load. */
function fileKeys(app) {
  const dirs = [path.join(ROOT, "apps", app), path.join(ROOT, "packages", "db")];
  const files = dirs.flatMap((dir) => ENV_FILES.map((file) => path.join(dir, file))).filter(existsSync);
  return [...new Set(files.flatMap((file) => Object.keys(parseEnv(readFileSync(file, "utf8")))))];
}

function start(app, stage) {
  // Next keeps query results on disk; one database's must not answer for the other.
  rmSync(path.join(ROOT, "apps", app, ".next", "cache", "fetch-cache"), { recursive: true, force: true });
  const child = spawn(`pnpm --filter ${app} dev`, {
    cwd: ROOT,
    shell: true,
    env: { ...process.env, ...appEnv(app, stage, fileKeys(app)) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [child.stdout, child.stderr]) {
    let rest = "";
    stream.on("data", (chunk) => {
      const lines = (rest + chunk).split("\n");
      rest = lines.pop();
      for (const line of lines) console.log(`[${app}] ${line}`);
    });
  }
  child.on("exit", (code) => console.log(`[${app}] stopped (${code})`));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const asked = process.argv.slice(2);
  const apps = asked[0] === "all" ? Object.keys(PORTS) : asked.length ? asked : DEFAULT_APPS;
  const unknown = apps.filter((app) => !PORTS[app]);
  if (unknown.length) {
    console.error(`Unknown app: ${unknown.join(", ")}. Apps: ${Object.keys(PORTS).join(", ")}, or all.`);
    process.exit(1);
  }
  try {
    const stage = resolveStage(readStageFile());
    console.log(`STAGE project ${stage.ref}: ${apps.map((app) => `${app} ${local(app)}`).join("  ")}`);
    for (const app of apps) start(app, stage);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
