import { drizzle } from "drizzle-orm/postgres-js";
import { zipSync } from "fflate";
import postgres from "postgres";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { contentOverrideKeys, storeSectionRegistry } from "@workspace/store-sections/render";
import { createIsolationWorld, type IsolationWorld } from "../stores/isolation.fixtures";
import { getStoreForEditor } from "./server";
import { applyStoreTemplate, undoStoreTemplate } from "./templates.server";
import { exportThemeZip, importThemeZip } from "./theme-package.server";

/** Theme ZIPs (F-148h) against a real Postgres. Skipped without TEST_DATABASE_URL. Creates and deletes its own rows. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const OPTIONS = { allowedSections: storeSectionRegistry.allowedSections(), overrideKeys: contentOverrideKeys(storeSectionRegistry) };

describe.skipIf(!TEST_DATABASE_URL)("theme ZIPs (integration)", { timeout: 120_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const s = DB_SCHEMA;
  let w: IsolationWorld;
  let seller: string;
  let store: string;
  let other: string;

  beforeAll(async () => {
    w = await createIsolationWorld(db);
    [seller, store, other] = [w.a.sellerId, w.a.a2, w.a.a1];
  }, 120_000);
  beforeEach(async () => {
    expect((await applyStoreTemplate(seller, store, "kasr", seller, OPTIONS, db)).success).toBe(true);
  }, 120_000);
  afterAll(async () => {
    await w?.cleanup();
    await client.end();
  });

  const zip = (record: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(record).map(([path, text]) => [path, new TextEncoder().encode(text)])));
  const put = (who: string, where: string, file: Uint8Array, apply = true) => importThemeZip(who, where, file, { ...OPTIONS, apply, importedBy: seller }, db);
  /** Everything a visitor's next publish would show, without versions and dates. */
  const draft = async (where = store) => {
    const { store: row, pages, designSystem } = (await getStoreForEditor(seller, where, db))!;
    const { version: _version, ...design } = designSystem;
    return { header: row.sharedHeader, footer: row.sharedFooter, design, pages: pages.map(({ id, slug, name, draftContent }) => ({ id, slug, name, draftContent })) };
  };
  const originals = () => db.select({ type: s.savedBlocks.blockType }).from(s.savedBlocks).where(and(eq(s.savedBlocks.storeId, store), eq(s.savedBlocks.blockType, "original_header")));
  const ok = <T,>(result: { success: true; data: T } | { success: false; error: string }): T => {
    if (!result.success) throw new Error(JSON.stringify(result));
    return result.data;
  };

  it("takes a store's own ZIP back with no change, and moves it to another store", async () => {
    const file = ok(await exportThemeZip(seller, store, db));
    const before = await draft();
    expect(ok(await put(seller, store, file)).applied).toBe(true);
    expect(await draft()).toEqual(before);

    ok(await put(seller, other, file));
    const moved = await draft(other);
    const contents = (d: typeof moved) => Object.fromEntries(d.pages.map((p) => [p.slug, p.draftContent]));
    expect(contents(moved)).toMatchObject(Object.fromEntries(Object.entries(contents(before)).filter(([, content]) => (content as { sections: unknown[] }).sections.length)));
    expect(moved.design).toEqual(before.design);
  });

  it("only checks without apply, writes nothing with a problem, and undoes everything it wrote", async () => {
    // What "Back to original" holds for the header this ZIP replaces.
    await db.insert(s.savedBlocks).values({ storeId: store, name: "original_header", blockType: "original_header", content: { old: true } });
    const before = await draft();
    const file = zip({ "pages/home/a.liquid": "<p>new home</p>", "pages/size-guide/a.liquid": "<p>sizes</p>", "parts/header.liquid": "<nav>new</nav>", "script.js": "x" });

    const check = ok(await put(seller, store, file, false));
    expect(check).toMatchObject({ applied: false, summary: { header: true, footer: false, skipped: [{ path: "script.js", reason: "script" }] } });
    expect(await draft()).toEqual(before);
    const bad = ok(await put(seller, store, zip({ "pages/home/a.liquid": "<p>x</p>", "pages/home/b.liquid": "<script>x</script>" })));
    expect(bad.applied).toBe(false);
    expect(bad.summary.problems.map((p) => p.path)).toEqual(["pages/home/b.liquid"]);
    expect(await draft()).toEqual(before);

    expect(ok(await put(seller, store, file)).applied).toBe(true);
    const after = await draft();
    expect(JSON.stringify(after.pages.find((p) => p.slug === "size-guide"))).toContain("sizes");
    expect(JSON.stringify(after.header)).toContain("new");
    expect(after.pages).toHaveLength(before.pages.length + 1);
    expect(await originals()).toHaveLength(0);
    const [row] = await db.select({ live: s.stores.publishedRevisionId, status: s.stores.siteStatus }).from(s.stores).where(eq(s.stores.id, store));
    expect(row!.live).toBeNull();

    ok(await undoStoreTemplate(seller, store, db));
    expect(await draft()).toEqual(before);
    expect(await originals()).toHaveLength(1);
  });

  it("is only for the seller's own store", async () => {
    const file = zip({ "pages/home/a.liquid": "<p>x</p>" });
    const [mine, theirs] = [await draft(), await getStoreForEditor(w.b.sellerId, w.b.b1, db)];
    for (const [who, where] of [[w.b.sellerId, store], [seller, w.b.b1]] as const) {
      expect(await exportThemeZip(who, where, db)).toEqual({ success: false, error: "not_found" });
      expect(await put(who, where, file)).toEqual({ success: false, error: "not_found" });
    }
    expect(await draft()).toEqual(mine);
    expect((await getStoreForEditor(w.b.sellerId, w.b.b1, db))!.pages).toEqual(theirs!.pages);
  });

  it("writes nothing over a page saved while the ZIP was being read", async () => {
    const home = (await getStoreForEditor(seller, store, db))!.pages.find((p) => p.isHome)!;
    const design = (await draft()).design;
    let running: ReturnType<typeof put> | undefined;
    // Someone's save holds the page: the import reads the draft before it, then waits for it to write.
    await db.transaction(async (tx) => {
      await tx.update(s.storePages).set({ draftContent: { sections: [] }, draftVersion: sql`${s.storePages.draftVersion} + 1` }).where(eq(s.storePages.id, home.id));
      running = put(seller, store, zip({ "pages/home/a.liquid": "<p>x</p>", "theme/theme.json": "{}" }));
      await expect
        .poll(async () => (await db.execute(sql`SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`)).length, { timeout: 20_000 })
        .toBeGreaterThan(0);
    });
    expect(await running).toEqual({ success: false, error: "version_conflict" });
    const after = await draft();
    expect(after.pages.find((p) => p.id === home.id)!.draftContent).toEqual({ sections: [] });
    expect(after.design).toEqual(design);
  });

  it("says when a ZIP has nothing to use", async () => {
    expect(await put(seller, store, zip({ "style.css": "a{}" }))).toEqual({ success: false, error: "zip_empty" });
  });
});
