// Fills an EMPTY local Postgres with today's schema, for the integration tests
// (docs/ops/test-database.md). Staging is gone, and the migrations can't build
// a database from nothing: the first 43 changed tables made by hand.
//
//   node packages/db/scripts/create-test-database.mjs postgres://postgres:postgres@127.0.0.1:54329/tallaby_test
//
// Tables come from schema.ts; functions and triggers from the migrations,
// replayed over them. Supabase's own schemas (auth, storage, realtime) are
// small stand-ins. Refuses any host but this computer and any database that
// already has tables.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(packageDir, "migrations");
const url = process.argv[2];

if (!url || !["127.0.0.1", "localhost", "postgres"].includes(new URL(url).hostname)) {
  console.error("Give the address of a local, empty database.");
  process.exit(1);
}

const client = postgres(url, { max: 1, onnotice: () => {} });

/** Changes to rows or tables that only make sense on the real database's history. */
const SKIP = new Set(["0109", "0163", "0187"]);
/** What older migrations expect and newer ones removed; dropped again at the end. */
const OLD_SHAPES = `
  ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS policies jsonb;
  CREATE TABLE IF NOT EXISTS public.seller_documents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seller_id uuid, reviewed_by uuid);
  DROP FUNCTION IF EXISTS public.is_reserved_subdomain(text) CASCADE;
`;

const SUPABASE = `
  CREATE SCHEMA IF NOT EXISTS auth;
  CREATE SCHEMA IF NOT EXISTS extensions;
  CREATE SCHEMA IF NOT EXISTS storage;
  CREATE SCHEMA IF NOT EXISTS realtime;
  CREATE EXTENSION IF NOT EXISTS pgcrypto;
  CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
  DO $$ DECLARE r text; BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('CREATE ROLE %I', r); END IF;
    END LOOP;
  END $$;
  CREATE TABLE IF NOT EXISTS auth.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), instance_id uuid, aud text, role text, email text,
    raw_user_meta_data jsonb, raw_app_meta_data jsonb, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
  );
  CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
  CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql AS 'SELECT NULL::text';
  CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS 'SELECT NULL::jsonb';
  CREATE TABLE IF NOT EXISTS storage.buckets (
    id text PRIMARY KEY, name text, public boolean DEFAULT false, file_size_limit bigint, allowed_mime_types text[],
    owner uuid, avif_autodetection boolean, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS storage.objects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text, owner uuid, owner_id text, created_at timestamptz DEFAULT now()
  );
  CREATE OR REPLACE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql AS 'SELECT string_to_array(name, ''/'')';
  CREATE TABLE IF NOT EXISTS realtime.messages (id bigint, topic text, extension text);
  CREATE OR REPLACE FUNCTION realtime.topic() RETURNS text LANGUAGE sql AS 'SELECT NULL::text';
  CREATE OR REPLACE FUNCTION realtime.send(payload jsonb, event text, topic text, private boolean DEFAULT true) RETURNS void LANGUAGE sql AS 'SELECT';
  CREATE OR REPLACE FUNCTION public.is_reserved_subdomain(sub text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT false';
  CREATE OR REPLACE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql AS 'SELECT false';
`;

/** schema.ts as SQL. drizzle-kit prints a few things Postgres refuses; they are mended here. */
function schemaStatements() {
  const drizzleKit = path.join(packageDir, "node_modules", "drizzle-kit", "bin.cjs");
  const sql = execFileSync(process.execPath, [drizzleKit, "export", "--dialect=postgresql", "--schema=./src/drizzle/schema.ts"], {
    cwd: packageDir,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  })
    // The largest bigint, rounded by JavaScript.
    .replaceAll("9223372036854776000", "9223372036854775807")
    // A text operator class on a uuid column.
    .replace(/("(?:user_id|action|reference_id|reference_type)") text_ops/g, "$1")
    // A `$'` in this CHECK was taken for a replacement pattern and lost its end.
    .replace(/(target_type ~ '\^\[a-z\]\[a-z_\]\{2,31\})\s*\)\s*\);/, (_, start) => `${start}$')\n);`);
  return sql.split(/;\s*\n/).map((statement) => statement.trim()).filter(Boolean);
}

/** Runs what it can, again and again until nothing new works: the order of printed statements isn't always possible. */
async function runInAnyOrder(statements) {
  let left = statements;
  for (;;) {
    const failed = [];
    for (const statement of left) {
      await client.unsafe(statement).catch((error) => failed.push([statement, error]));
    }
    if (failed.length === 0) return;
    if (failed.length === left.length) {
      for (const [statement, error] of failed.slice(0, 10)) console.error(`${error.message}\n  ${statement.slice(0, 160)}`);
      throw new Error(`${failed.length} schema statements don't run`);
    }
    left = failed.map(([statement]) => statement);
  }
}

async function runMigration(file) {
  try {
    await client.unsafe(readFileSync(path.join(migrationsDir, file), "utf8"));
    return null;
  } catch (error) {
    await client.unsafe("ROLLBACK").catch(() => {});
    return `${file}: ${error.message}`;
  }
}

try {
  const [{ count }] = await client`SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public'`;
  if (count > 0) throw new Error("This database already has tables. Use an empty one.");

  await client.unsafe(SUPABASE);
  await runInAnyOrder(schemaStatements());
  await client.unsafe(OLD_SHAPES);

  const files = readdirSync(migrationsDir)
    .filter((file) => /^\d{4}_.*\.sql$/.test(file) && Number(file.slice(0, 4)) >= 44 && !SKIP.has(file.slice(0, 4)))
    .sort();
  // Twice: an early file may need a function a later one makes, and the last word must be the latest file's.
  for (const file of files) await runMigration(file);
  const problems = [];
  for (const file of files) {
    const problem = await runMigration(file);
    if (problem) problems.push(problem);
  }

  await client.unsafe("DROP TABLE IF EXISTS public.seller_documents");
  const [{ triggers }] = await client`
    SELECT count(*)::int AS triggers FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
     WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace`;
  console.log(`Ready: ${files.length - problems.length} of ${files.length} migrations replayed, ${triggers} triggers.`);
  // Known: old data moves with nothing to move here.
  for (const problem of problems) console.log(`  not replayed: ${problem}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
