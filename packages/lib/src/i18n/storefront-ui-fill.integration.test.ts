import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { createUiFillRepo } from "./storefront-ui-fill.server";

/**
 * The exclusive claim of the storefront UI words fill (0210) against a real
 * Postgres. Uses only the language row "zu" and only through `locale = 'zu'`
 * claims, so it never takes a real language's work. Skipped when
 * TEST_DATABASE_URL is unset or 0210 isn't applied; never point it at
 * production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const LOCALE = "zu";

describe.skipIf(!TEST_DATABASE_URL)("storefront UI words claim (integration)", { timeout: 30_000 }, () => {
  // Two pools: two app instances racing for the same row.
  const clientA = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 2 });
  const clientB = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 2 });
  const dbA = drizzle(clientA, { schema: DB_SCHEMA });
  const repoA = createUiFillRepo(dbA as never);
  const repoB = createUiFillRepo(drizzle(clientB, { schema: DB_SCHEMA }) as never);
  let ready = false;

  beforeAll(async () => {
    const [row] = [...(await dbA.execute(sql`SELECT to_regclass('public.storefront_ui_languages') IS NOT NULL AS ready`))] as { ready: boolean }[];
    ready = Boolean(row?.ready);
  });

  beforeEach(async () => {
    if (!ready) return;
    await dbA.execute(sql`DELETE FROM public.storefront_ui_translations WHERE locale = ${LOCALE}`);
    await dbA.execute(sql`DELETE FROM public.storefront_ui_languages WHERE locale = ${LOCALE}`);
    await dbA.execute(sql`INSERT INTO public.storefront_ui_languages (locale) VALUES (${LOCALE})`);
  });

  afterAll(async () => {
    if (ready) {
      await dbA.execute(sql`DELETE FROM public.storefront_ui_translations WHERE locale = ${LOCALE}`);
      await dbA.execute(sql`DELETE FROM public.storefront_ui_languages WHERE locale = ${LOCALE}`);
    }
    await clientA.end();
    await clientB.end();
  });

  const state = async () =>
    ([...(await dbA.execute(sql`SELECT status, attempts FROM public.storefront_ui_languages WHERE locale = ${LOCALE}`))] as {
      status: string;
      attempts: number;
    }[])[0];

  it("gives a pending language to exactly one of two racing runs", async (ctx) => {
    if (!ready) ctx.skip();
    const claims = await Promise.all([repoA.claim("h1", LOCALE), repoB.claim("h1", LOCALE)]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(await state()).toEqual({ status: "running", attempts: 1 });
    // A fresh running claim is not taken again.
    expect(await repoB.claim("h1", LOCALE)).toBeNull();
  });

  it("takes a stale running claim, a changed ready one, and stops after 6 attempts", async (ctx) => {
    if (!ready) ctx.skip();
    await dbA.execute(sql`UPDATE public.storefront_ui_languages SET status = 'running', claimed_at = now() - interval '16 minutes' WHERE locale = ${LOCALE}`);
    expect(await repoA.claim("h1", LOCALE)).not.toBeNull();

    await repoA.markReady(LOCALE, 3, "h1");
    expect(await state()).toEqual({ status: "ready", attempts: 0 });
    expect(await repoA.claim("h1", LOCALE)).toBeNull();
    expect(await repoA.claim("h2", LOCALE)).not.toBeNull();

    await dbA.execute(sql`UPDATE public.storefront_ui_languages SET status = 'failed', attempts = 6 WHERE locale = ${LOCALE}`);
    expect(await repoA.claim("h2", LOCALE)).toBeNull();
  });

  it("release gives the attempt back; upsert never overwrites an Admin word", async (ctx) => {
    if (!ready) ctx.skip();
    await repoA.claim("h1", LOCALE);
    await repoA.release(LOCALE);
    expect(await state()).toEqual({ status: "pending", attempts: 0 });

    await dbA.execute(
      sql`INSERT INTO public.storefront_ui_translations (locale, key, value, source_hash, origin) VALUES (${LOCALE}, 'msg.a', 'admin text', 'old', 'admin')`,
    );
    await repoA.upsert(LOCALE, [
      { key: "msg.a", value: "ai text", sourceHash: "new" },
      { key: "msg.b", value: "ai b", sourceHash: "hb" },
    ]);
    await repoA.upsert(LOCALE, [{ key: "msg.b", value: "ai b2", sourceHash: "hb2" }]);
    const words = await repoA.existing(LOCALE);
    expect(words.get("msg.a")).toEqual({ sourceHash: "old", origin: "admin" });
    expect(words.get("msg.b")).toEqual({ sourceHash: "hb2", origin: "ai" });
  });
});
