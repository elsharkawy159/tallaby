// node --test scripts/stage/env.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEnv } from "node:util";
import { appEnv } from "./dev.mjs";
import { PRODUCTION_REF, projectRef, resolveStage, template } from "./env.mjs";
import { vercelFile } from "./vercel-env.mjs";

const REF = "abcdefghijklmnopqrst";
const url = (ref) => `postgresql://postgres.${ref}:p%40ss@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`;
const filled = { DATABASE_URL: url(REF), NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service" };

test("reads the project from pooled and direct connection strings", () => {
  assert.equal(projectRef(url(REF)), REF);
  assert.equal(projectRef(`postgresql://postgres:x@db.${REF}.supabase.co:5432/postgres`), REF);
  assert.equal(projectRef("postgresql://postgres:x@localhost:5432/x"), null);
  assert.equal(projectRef(undefined), null);
});

test("derives the address and drops the production string", () => {
  const { values } = resolveStage({ ...filled, PROD_DATABASE_URL: url(PRODUCTION_REF), RESEND_API_KEY: "" });
  assert.equal(values.NEXT_PUBLIC_SUPABASE_URL, `https://${REF}.supabase.co`);
  assert.equal(values.NEXT_PUBLIC_SUPABASE_PROJECT_ID, REF);
  assert.ok(!("PROD_DATABASE_URL" in values));
  assert.ok(!("RESEND_API_KEY" in values));
});

test("refuses production, a second project and missing values", () => {
  assert.throws(() => resolveStage({ ...filled, DATABASE_URL: url(PRODUCTION_REF) }), /PRODUCTION/);
  assert.throws(() => resolveStage({ ...filled, NEXT_PUBLIC_SUPABASE_URL: `https://${PRODUCTION_REF}.supabase.co` }), /PRODUCTION/);
  assert.throws(() => resolveStage({ ...filled, NEXT_PUBLIC_SUPABASE_URL: "https://zzzzzzzzzzzzzzzzzzzz.supabase.co" }), /different projects/);
  assert.throws(() => resolveStage({ ...filled, SUPABASE_SERVICE_ROLE_KEY: "" }), /SUPABASE_SERVICE_ROLE_KEY/);
});

test("empties what stage doesn't give and sets each app's own address", () => {
  const env = appEnv("dashboard", resolveStage(filled), ["DATABASE_URL", "STOREFRONT_VERCEL_TOKEN"]);
  assert.equal(env.STOREFRONT_VERCEL_TOKEN, "");
  assert.equal(env.DATABASE_URL, url(REF));
  assert.equal(env.NEXT_PUBLIC_SITE_URL, "http://localhost:3002");
});

test("the template has usable secrets and empty owner values", () => {
  const values = parseEnv(template());
  assert.equal(values.DATABASE_URL, "");
  assert.match(values.INTEGRATIONS_ENCRYPTION_KEY, /^[0-9a-f]{64}$/);
});

test("the Vercel file uses the transaction pooler and leaves out what each project already has", () => {
  const values = {
    DATABASE_URL: url(REF),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    PROD_DATABASE_URL: "never",
    CRON_SECRET: "abc",
    RESEND_API_KEY: "",
  };
  const file = vercelFile(resolveStage(values));
  assert.match(file, /^DATABASE_URL=.*pooler\.supabase\.com:6543\/postgres$/m);
  assert.match(file, /^CRON_SECRET=abc$/m);
  assert.match(file, /^SUPABASE_SERVICE_ROLE_KEY=service$/m);
  assert.doesNotMatch(file, /PROD_DATABASE_URL|RESEND_API_KEY|NEXT_PUBLIC_SUPABASE_URL|NEXT_PUBLIC_SUPABASE_PROJECT_ID/);
});
