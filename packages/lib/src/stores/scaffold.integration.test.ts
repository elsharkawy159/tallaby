import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { createIsolationWorld, type IsolationWorld } from "./isolation.fixtures";
import { ensureStoreSiteScaffold } from "./server";
import { getStoreForEditor } from "../store-sites/server";

/** A never-published store starts from Tallaby Classic in its drafts (owner, 2026-10-19). Skipped without TEST_DATABASE_URL. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("site scaffold (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const s = DB_SCHEMA;
  let w: IsolationWorld;

  beforeAll(async () => {
    w = await createIsolationWorld(db);
  }, 60_000);

  afterAll(async () => {
    await w?.cleanup();
    await client.end();
  });

  const home = async (storeId: string) =>
    (await db.select().from(s.storePages).where(and(eq(s.storePages.storeId, storeId), eq(s.storePages.isHome, true))))[0]!;
  const store = async (storeId: string) => (await db.select().from(s.stores).where(eq(s.stores.id, storeId)))[0]!;

  it("an unpublished store starts from Tallaby Classic in its drafts, with its forms", async () => {
    const editor = await getStoreForEditor(w.a.sellerId, w.a.a2, db);
    // The editor sees the post-scaffold chrome and version (a stale one would make its first save conflict).
    const [after] = await db.select().from(s.stores).where(eq(s.stores.id, w.a.a2));
    expect(editor!.store.chromeVersion).toBe(after!.chromeVersion);
    expect(editor!.store.sharedHeader).toEqual(after!.sharedHeader);
    const row = await store(w.a.a2);
    expect((row.sharedHeader as { source?: string }).source).toMatch(/^tallaby-header@[0-9]+$/);
    expect((row.sharedFooter as { source?: string }).source).toMatch(/^tallaby-footer@[0-9]+$/);
    const content = (await home(w.a.a2)).draftContent as { sections: { id: string }[] };
    expect(content.sections[0]!.id).toBe("tallaby-classic-hero");
    const pages = await db.select().from(s.storePages).where(eq(s.storePages.storeId, w.a.a2));
    expect(pages.map((p) => p.slug).sort()).toEqual(["about", "contact", "faq", "home", "privacy", "product", "terms"]);
    // The product page is seeded with kind product and stays out of the menu.
    const product = pages.find((p) => p.slug === "product")!;
    expect(product.kind).toBe("product");
    expect(product.showInNav).toBe(false);
    expect(pages.filter((p) => p.kind === "product")).toHaveLength(1);
    const forms = await db.select().from(s.storeForms).where(eq(s.storeForms.storeId, w.a.a2));
    expect(forms).toHaveLength(2);
    // The forms are bound in the drafts (newsletter on home, contact on Contact).
    expect(JSON.stringify(content)).toContain(forms.find((f) => f.name.includes("النشرة") || f.name.includes("Newsletter"))!.id);
    // Classic is the store's chosen template, so its first published product puts it live; nobody picked it and there is nothing to undo.
    const installs = await db.select().from(s.templateInstalls).where(eq(s.templateInstalls.storeId, w.a.a2));
    expect(installs).toHaveLength(1);
    expect(installs[0]).toMatchObject({ templateKey: "tallaby-classic", installedBy: null, previousDraft: null, undoneAt: null });
    // Live site untouched: still unpublished.
    expect(row.publishedRevisionId).toBeNull();
  });

  it("never replaces what a seller made or published", async () => {
    // A1 was published by the fixture with its own hero.
    const before = await home(w.a.a1);
    await db.update(s.stores).set({ sharedHeader: null }).where(eq(s.stores.id, w.a.a1));
    await ensureStoreSiteScaffold(db, w.a.a1);
    expect((await home(w.a.a1)).draftContent).toEqual(before.draftContent);
    // Published stores keep their own chrome choice, even "none".
    expect((await store(w.a.a1)).sharedHeader).toBeNull();

    // An emptied draft on a published store stays empty: the seller chose it.
    await db.update(s.storePages).set({ draftContent: { sections: [] } }).where(eq(s.storePages.id, before.id));
    await ensureStoreSiteScaffold(db, w.a.a1);
    expect((await home(w.a.a1)).draftContent).toEqual({ sections: [] });
  });

  it("is idempotent", async () => {
    await ensureStoreSiteScaffold(db, w.a.a2);
    await ensureStoreSiteScaffold(db, w.a.a2);
    const pages = await db.select().from(s.storePages).where(eq(s.storePages.storeId, w.a.a2));
    expect(pages.filter((p) => p.isHome)).toHaveLength(1);
    expect(pages).toHaveLength(7);
    expect(await db.select().from(s.storeForms).where(eq(s.storeForms.storeId, w.a.a2))).toHaveLength(2);
  });

  it("with theme files on, a new store starts with Classic's files and shop pages (F-148)", async () => {
    const keys = ["code_sections", "theme_files"];
    const before = (await db.select().from(s.platformSwitches)).filter((row) => keys.includes(row.key));
    const set = (key: string, enabled: boolean) => db.insert(s.platformSwitches).values({ key, enabled }).onConflictDoUpdate({ target: s.platformSwitches.key, set: { enabled } });
    try {
      for (const key of keys) await set(key, true);
      await db.delete(s.storePages).where(eq(s.storePages.storeId, w.a.a2));
      await db.delete(s.storeDesignSystems).where(eq(s.storeDesignSystems.storeId, w.a.a2));
      const editor = (await getStoreForEditor(w.a.sellerId, w.a.a2, db))!;
      expect(Object.keys(editor.theme!.sections)).toEqual(expect.arrayContaining(["slideshow", "main-product", "main-cart"]));
      expect(editor.pages.map((page) => page.kind).filter(Boolean).sort()).toEqual(["account", "article", "blog", "cart", "collection", "list-collections", "login", "not-found", "product", "search"]);
      expect(editor.pages.filter((page) => page.kind).every((page) => !page.showInNav)).toBe(true);
      expect(JSON.stringify(editor.pages)).not.toContain("{%");
      const forms = await db.select().from(s.storeForms).where(eq(s.storeForms.storeId, w.a.a2));
      expect(forms.some((form) => JSON.stringify(editor.pages).includes(form.id))).toBe(true);
    } finally {
      for (const key of keys) await set(key, before.find((row) => row.key === key)?.enabled ?? false);
    }
  });
});
