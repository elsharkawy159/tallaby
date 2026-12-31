// Fills an EMPTY local Postgres with today's schema, for the integration tests
// (docs/ops/test-database.md). Staging is gone, and the migrations can't build
// a database from nothing: the first 43 changed tables made by hand.
//
//   node packages/db/scripts/create-test-database.mjs postgres://postgres:postgres@127.0.0.1:54329/tallaby_test
//
// Tables come from schema.ts; functions and triggers from the migrations,
// replayed over them; what both miss from like-production.sql. Supabase's own
// schemas (auth, storage, realtime) are small stand-ins. Two QA sellers and a
// category are added, as some suites use a store that is already there. Refuses
// any host but this computer and any database that already has tables.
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
const SKIP = new Set(["0109", "0187"]);
const FUNCTIONS_AND_TRIGGERS =
  /^CREATE SCHEMA [^;]+;|^CREATE OR REPLACE FUNCTION (?!pg_temp\.)[\s\S]+?AS (\$\w*\$)[\s\S]+?\1;|^\s*(?:DROP|CREATE) TRIGGER [\s\S]+?;/gm;
/** The same, or older than the replay, but production still uses this part of them. */
const PART_ONLY = {
  "0021": FUNCTIONS_AND_TRIGGERS,
  "0022": FUNCTIONS_AND_TRIGGERS,
  "0023": FUNCTIONS_AND_TRIGGERS,
  "0025": FUNCTIONS_AND_TRIGGERS,
  "0040": /^INSERT INTO fulfillment_plans[\s\S]+?^ON CONFLICT [^;]+;/gm,
  "0163": FUNCTIONS_AND_TRIGGERS,
};
/** What older migrations expect and newer ones removed; dropped again at the end. */
const OLD_SHAPES = `
  ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS policies jsonb;
  CREATE TABLE IF NOT EXISTS public.seller_documents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seller_id uuid, reviewed_by uuid);
  DROP FUNCTION IF EXISTS public.is_reserved_subdomain(text) CASCADE;
`;

/** Tests that need "a store that is already there" take the first one; two name `qa-f9de6575`, the old staging store. */
const QA_DATA = `
  INSERT INTO public.categories (name, slug) VALUES ('QA category', 'qa-category');
  INSERT INTO auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) VALUES
    ('f9de6575-0000-4000-8000-000000000001', 'qa-seller-1@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"QA Seller One"}'),
    ('f9de6575-0000-4000-8000-000000000002', 'qa-seller-2@example.test', 'authenticated', 'authenticated', now(), '{"full_name":"QA Seller Two"}');
  UPDATE public.users SET is_guest = false, is_verified = true WHERE email LIKE 'qa-seller-%';
  INSERT INTO public.sellers (id, business_name, display_name, slug, subdomain, support_email, status) VALUES
    ('f9de6575-0000-4000-8000-000000000001', 'QA store one', 'QA store one', 'qa-f9de6575', 'qa-f9de6575', 'qa-seller-1@example.test', 'approved'),
    ('f9de6575-0000-4000-8000-000000000002', 'QA store two', 'QA store two', 'qa-second', 'qa-second', 'qa-seller-2@example.test', 'approved');
  INSERT INTO public.seller_wallet (seller_id) VALUES ('f9de6575-0000-4000-8000-000000000001'), ('f9de6575-0000-4000-8000-000000000002');
  UPDATE public.platform_switches SET enabled = true WHERE key = 'stores_catalog_split';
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
  ALTER ROLE service_role BYPASSRLS;
  GRANT USAGE ON SCHEMA public, auth, extensions, storage, realtime TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public, storage GRANT ALL ON TABLES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public, storage GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public, storage GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
  CREATE TABLE IF NOT EXISTS auth.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), instance_id uuid, aud text, role text, email text, phone text UNIQUE, encrypted_password text,
    raw_user_meta_data jsonb, raw_app_meta_data jsonb, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
    email_confirmed_at timestamptz, phone_confirmed_at timestamptz,
    confirmed_at timestamptz GENERATED ALWAYS AS (LEAST(email_confirmed_at, phone_confirmed_at)) STORED,
    email_change text DEFAULT '', email_change_token_new text DEFAULT '', email_change_token_current text DEFAULT '', email_change_sent_at timestamptz,
    invited_at timestamptz, last_sign_in_at timestamptz, banned_until timestamptz, deleted_at timestamptz,
    is_sso_user boolean NOT NULL DEFAULT false, is_anonymous boolean NOT NULL DEFAULT false
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_email_partial_key ON auth.users (email) WHERE (is_sso_user = false);
  CREATE TABLE IF NOT EXISTS auth.identities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider_id text NOT NULL, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    identity_data jsonb NOT NULL, provider text NOT NULL, last_sign_in_at timestamptz, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
    email text GENERATED ALWAYS AS (lower(identity_data->>'email')) STORED, UNIQUE (provider_id, provider)
  );
  CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt() ->> 'sub')::uuid $$;
  CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT auth.jwt() ->> 'role' $$;
  CREATE TABLE IF NOT EXISTS storage.buckets (
    id text PRIMARY KEY, name text, public boolean DEFAULT false, file_size_limit bigint, allowed_mime_types text[],
    owner uuid, avif_autodetection boolean, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS storage.objects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text, owner uuid, owner_id text, metadata jsonb, user_metadata jsonb, version text,
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), last_accessed_at timestamptz DEFAULT now(),
    path_tokens text[] GENERATED ALWAYS AS (string_to_array(name, '/')) STORED
  );
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  CREATE OR REPLACE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1] $$;
  CREATE OR REPLACE FUNCTION storage.filename(name text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)] $$;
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

const number = (file) => file.slice(0, 4);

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
  const sql = readFileSync(path.join(migrationsDir, file), "utf8");
  try {
    const part = PART_ONLY[number(file)];
    await client.unsafe(part ? sql.match(part).join("\n") : sql);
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
    .filter((file) => /^\d{4}_.*\.sql$/.test(file) && (Number(number(file)) >= 44 || number(file) in PART_ONLY) && !SKIP.has(number(file)))
    .sort();
  // An early file may need a function a later one makes. So from the first file that fails
  // everything runs again, in order: the last word on a function must be the latest file's.
  const failed = [];
  for (const file of files) if (await runMigration(file)) failed.push(file);
  const problems = [];
  for (const file of failed.length > 0 ? files.slice(files.indexOf(failed[0])) : []) {
    const problem = await runMigration(file);
    if (problem) problems.push(problem);
  }

  await client.unsafe(readFileSync(path.join(packageDir, "scripts", "like-production.sql"), "utf8"));
  await client.unsafe(QA_DATA);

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
