// Builds the EMPTY Tallaby Stage database as a copy of production's structure,
// then applies the migrations production doesn't have yet (docs/ops/stage.md).
//
//   node packages/db/scripts/stage-setup.mjs              build an empty stage
//   node packages/db/scripts/stage-setup.mjs --migrations apply the newer ones again
//
// Production is only read (pg_dump and SELECTs in read-only transactions). No
// sellers, customers or orders are copied: rows come from REFERENCE_TABLES only.
// Needs the PostgreSQL 17 tools and .env.stage.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRODUCTION_REF, projectRef, readStageFile, resolveStage } from "../../../scripts/stage/env.mjs";

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../migrations");
const FIRST_PENDING = "0232";
const SCHEMAS = ["public", "shipping_realtime"];
/** Platform lists with nothing about a person in them. */
const REFERENCE_TABLES = ["categories", "platform_switches", "exchange_rates", "talent_categories", "talent_settings"];

function tool(name) {
  const installed = `C:/Program Files/PostgreSQL/17/bin/${name}.exe`;
  return existsSync(installed) ? installed : name;
}

/** The connection as PG* variables, so the password is never on a command line. */
function connection(url, readOnly) {
  const { hostname, port, username, password, pathname } = new URL(url);
  return {
    ...process.env,
    PGHOST: hostname,
    PGPORT: port || "5432",
    PGUSER: decodeURIComponent(username),
    PGPASSWORD: decodeURIComponent(password),
    PGDATABASE: pathname.slice(1) || "postgres",
    PGSSLMODE: "require",
    PGCLIENTENCODING: "UTF8",
    PGOPTIONS: readOnly ? "-c default_transaction_read_only=on" : "",
  };
}

function run(name, args, env) {
  const result = spawnSync(tool(name), args, { env, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${name} failed:\n${result.stderr.slice(-4000)}`);
  return result.stdout;
}

/** A message, not a stack trace, for a missing or wrong value. */
function fail(error) {
  console.error(error.message);
  process.exit(1);
}

let raw, stage;
try {
  raw = readStageFile();
  stage = resolveStage(raw);
} catch (error) {
  fail(error);
}
const target = connection(stage.values.DATABASE_URL, false);
const psql = (args, env = target) => run("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", ...args], env);
const ask = (sql, env = target) => psql(["-t", "-A", "-c", sql], env).trim();

function applyNewMigrations() {
  const files = readdirSync(migrationsDir).filter((file) => file.endsWith(".sql") && file >= FIRST_PENDING).sort();
  for (const file of files) {
    console.log(`  ${file}`);
    const full = path.join(migrationsDir, file);
    // A file that opens no transaction of its own runs as one; several refuse anything else.
    const opensOne = /^\s*BEGIN\s*;/im.test(readFileSync(full, "utf8"));
    psql([...(opensOne ? [] : ["--single-transaction"]), "-f", full]);
  }
  console.log(`${files.length} newer migrations applied.`);
}

/** What lives in Supabase's own schemas, written out as SQL from production's catalogs. */
function supabaseExtras(source) {
  const statements = (sql) => ask(sql, source);
  return [
    statements(`SELECT format('INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES (%L, %L, %L, %L, %L) ON CONFLICT (id) DO NOTHING;', id, name, public, file_size_limit, allowed_mime_types) FROM storage.buckets ORDER BY id`),
    statements(`SELECT format('CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s%s%s;', policyname, schemaname, tablename, permissive, cmd,
        (SELECT string_agg(quote_ident(r), ', ') FROM unnest(roles) r),
        CASE WHEN qual IS NULL THEN '' ELSE ' USING (' || qual || ')' END,
        CASE WHEN with_check IS NULL THEN '' ELSE ' WITH CHECK (' || with_check || ')' END)
      FROM pg_policies WHERE schemaname IN ('storage', 'realtime') ORDER BY schemaname, tablename, policyname`),
    statements(`SELECT pg_get_triggerdef(t.oid) || ';' FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'auth' AND NOT t.tgisinternal ORDER BY t.tgname`),
  ].join("\n");
}

function build() {
  const prodUrl = raw.PROD_DATABASE_URL;
  // Never through the pooler: pg_dump leaves an empty search_path on its connection,
  // the pooler hands that connection to the live apps, and they find no tables
  // (2027-01-01, about eleven minutes of errors on production).
  if (projectRef(prodUrl) !== PRODUCTION_REF || new URL(prodUrl).hostname !== `db.${PRODUCTION_REF}.supabase.co`) {
    throw new Error("PROD_DATABASE_URL must be production's Direct connection string (db.<project>.supabase.co), never a pooler.");
  }
  const tables = ask("SELECT count(*) FROM pg_tables WHERE schemaname = 'public'");
  if (tables !== "0") throw new Error(`Stage already has ${tables} tables. To rebuild it, reset the stage database first. For newer migrations only: --migrations`);

  const source = connection(prodUrl, true);
  const dir = mkdtempSync(path.join(tmpdir(), "tallaby-stage-"));
  const file = (name, sql) => {
    const full = path.join(dir, name);
    writeFileSync(full, sql);
    return full;
  };
  const dump = (args) => run("pg_dump", ["--no-owner", ...args], source);
  try {
    console.log("Reading production's structure…");
    const schemas = SCHEMAS.map((name) => `--schema=${name}`);
    // The new project has `public` already, and only Supabase may set its own defaults.
    const clean = (sql) => sql.replace(/^(CREATE SCHEMA public;|COMMENT ON SCHEMA public .*|ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin .*)$/gm, "");
    // Start with no automatic grants, so stage ends up with exactly production's.
    const first = [
      "CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;",
      'CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;',
      "CREATE EXTENSION IF NOT EXISTS pg_net;",
      ...["TABLES", "SEQUENCES", "FUNCTIONS"].map((kind) => `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ${kind} FROM anon, authenticated, service_role;`),
    ].join("\n");
    const files = [
      file("0-first.sql", first),
      file("1-tables.sql", clean(dump(["--section=pre-data", ...schemas]))),
      file("2-lists.sql", dump(["--section=data", ...REFERENCE_TABLES.map((table) => `--table=public.${table}`)])),
      file("3-rules.sql", clean(dump(["--section=post-data", ...schemas]))),
      // Nothing was copied that the counts were counting.
      file("4-supabase.sql", `${supabaseExtras(source)}\nUPDATE public.categories SET product_count = 0;\nRESET ALL;\n`),
    ];
    console.log("Building stage (all or nothing)…");
    psql(["--single-transaction", ...files.flatMap((name) => ["-f", name])]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  console.log("Production's structure is on stage.");
}

try {
  console.log(`Stage project: ${stage.ref}`);
  if (!process.argv.includes("--migrations")) build();
  applyNewMigrations();
  console.log(
    `Tables: ${ask("SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")}, ` +
      `storage buckets: ${ask("SELECT count(*) FROM storage.buckets")}, ` +
      `categories: ${ask("SELECT count(*) FROM public.categories")}.`,
  );
} catch (error) {
  fail(error);
}
