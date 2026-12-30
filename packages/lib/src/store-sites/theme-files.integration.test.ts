import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { drawsThemeFiles, type PageContent } from "@workspace/store-sections";
import { contentOverrideKeys, storeSectionRegistry } from "@workspace/store-sections/render";
import { createIsolationWorld, type IsolationWorld } from "../stores/isolation.fixtures";
import {
  createStorePage,
  deleteStorePage,
  getStoreDraftKey,
  getStoreDraftSiteForPreview,
  getStoreForEditor,
  getStoreSiteStatus,
  publishStoreSite,
  reorderStorePages,
  restoreRevisionToDraft,
  saveStorePageDraft,
  saveStoreThemeFiles,
} from "./server";
import { applyStoreTemplate, undoStoreTemplate } from "./templates.server";

/** Theme files in a store's draft (ROADMAP F-148, 0238). Skipped without TEST_DATABASE_URL. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const OPTIONS = { allowedSections: storeSectionRegistry.allowedSections(), overrideKeys: contentOverrideKeys(storeSectionRegistry), liquid: { isNotHero: () => false } };
const SHOP = ["article", "blog", "cart", "collection", "not-found", "product", "search"];

describe.skipIf(!TEST_DATABASE_URL)("theme files (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const s = DB_SCHEMA;
  let w: IsolationWorld;
  const before = new Map<string, boolean>();
  const KEYS = ["code_sections", "theme_files"];

  const setSwitch = (key: string, enabled: boolean) => db.insert(s.platformSwitches).values({ key, enabled }).onConflictDoUpdate({ target: s.platformSwitches.key, set: { enabled } });

  beforeAll(async () => {
    w = await createIsolationWorld(db);
    for (const row of await db.select().from(s.platformSwitches)) before.set(row.key, row.enabled);
    for (const key of KEYS) await setSwitch(key, true);
  }, 60_000);

  afterAll(async () => {
    for (const key of KEYS) {
      if (before.has(key)) await setSwitch(key, before.get(key)!);
      else await db.delete(s.platformSwitches).where(eq(s.platformSwitches.key, key));
    }
    await w?.cleanup();
    await client.end();
  });

  const editor = async () => (await getStoreForEditor(w.a.sellerId, w.a.a2, db))!;
  const apply = (key = "tallaby-classic") => applyStoreTemplate(w.a.sellerId, w.a.a2, key, w.a.sellerId, OPTIONS, db);
  const kinds = (pages: { kind?: string }[]) => pages.flatMap((page) => page.kind ?? []).sort();
  const save = (change: unknown, version: number) => saveStoreThemeFiles(w.a.sellerId, w.a.a2, change, version, OPTIONS, db);

  it("applying Classic stores its files once and the shop pages; undo takes both away", async () => {
    const old = await editor();
    expect(old.theme).toBeUndefined();
    expect(await apply()).toMatchObject({ success: true });
    const now = await editor();
    expect(Object.keys(now.theme!.sections)).toContain("main-product");
    expect(kinds(now.pages)).toEqual(SHOP);
    expect(now.pages.find((page) => page.kind === "cart")!.name).toEqual({ ar: "السلة", en: "Cart" });
    // A page holds its files' names and values, never their code.
    expect(JSON.stringify(now.pages)).not.toContain("{%");

    expect((await undoStoreTemplate(w.a.sellerId, w.a.a2, db)).success).toBe(true);
    const back = await editor();
    expect(back.theme).toBeUndefined();
    expect(back.pages.map(({ slug, draftContent }) => ({ slug, draftContent }))).toEqual(old.pages.map(({ slug, draftContent }) => ({ slug, draftContent })));
  });

  it("publishes the files with the site, and restores them", async () => {
    await apply();
    const first = await publishStoreSite(w.a.sellerId, w.a.a2, w.a.sellerId, OPTIONS, db);
    if (!first.success) throw new Error(JSON.stringify(first));
    expect((await getStoreSiteStatus(w.a.sellerId, w.a.a2, db))!.hasUnpublishedChanges).toBe(false);

    const { designSystem, theme } = await editor();
    const saved = await save({ snippets: { price: "{% comment %}new{% endcomment %}{{ product.price | money }}" }, words: { en: { ...theme!.words.en, next: "Onwards" } } }, designSystem.version);
    expect(saved).toMatchObject({ success: true, data: { version: designSystem.version + 1 } });
    const changed = (await editor()).theme!;
    expect(changed.words.en.next).toBe("Onwards");
    expect(changed.words.ar).toEqual(theme!.words.ar);
    expect(changed.sections).toEqual(theme!.sections);
    expect((await getStoreSiteStatus(w.a.sellerId, w.a.a2, db))!.hasUnpublishedChanges).toBe(true);

    // The preview of the draft carries the changed file.
    const key = (await getStoreDraftKey(w.a.sellerId, w.a.a2, db))!;
    const preview = await getStoreDraftSiteForPreview(w.a.a2, key, OPTIONS, db);
    expect(preview.success && preview.site.theme!.snippets.price).toContain("new");

    expect((await restoreRevisionToDraft(w.a.sellerId, w.a.a2, first.data.revisionId, db)).success).toBe(true);
    expect((await editor()).theme).toEqual(theme);
    expect((await getStoreSiteStatus(w.a.sellerId, w.a.a2, db))!.hasUnpublishedChanges).toBe(false);
  });

  it("refuses a stale save, another seller, broken code, a script and a file in use", async () => {
    const { designSystem, theme } = await editor();
    const { version } = designSystem;
    expect(await save({ css: ".a{color:red}" }, version - 1)).toEqual({ success: false, error: "version_conflict" });
    expect(await saveStoreThemeFiles(w.b.sellerId, w.a.a2, { css: "" }, version, OPTIONS, db)).toEqual({ success: false, error: "not_found" });
    expect(await save({ snippets: { price: "{% if %}" } }, version)).toMatchObject({ success: false, error: "invalid_content", issues: [{ path: ["theme", "snippets", "price"] }] });
    expect(await save({ snippets: { price: "<script>alert(1)</script>" } }, version)).toMatchObject({ success: false, error: "invalid_content" });
    expect(await save({ sections: { "../bad": { source: "", schema: {} } } }, version)).toMatchObject({ success: false, error: "invalid_content" });
    expect(await save({ sections: { "main-cart": null } }, version)).toEqual({ success: false, error: "file_in_use" });
    // Another snippet still draws this one.
    expect(await save({ snippets: { price: null } }, version)).toMatchObject({ success: false, error: "invalid_content" });
    expect((await editor()).theme).toEqual(theme);
    expect((await editor()).designSystem.version).toBe(version);
  });

  it("of two saves at once with one version, one wins", async () => {
    const { version } = (await editor()).designSystem;
    const results = await Promise.all([save({ css: ".one{color:red}" }, version), save({ css: ".two{color:red}" }, version)]);
    expect(results.filter((result) => result.success)).toHaveLength(1);
    expect(results.find((result) => !result.success)).toEqual({ success: false, error: "version_conflict" });
  });

  it("a page save drops file code the browser sent, and shop pages are not deleted or counted in the menu order", async () => {
    const cart = (await editor()).pages.find((page) => page.kind === "cart")!;
    const content = structuredClone(cart.draftContent) as PageContent;
    content.sections[0]!.componentTree![0]!.children[0]!.props.source = "SENT BY THE BROWSER";
    expect((await saveStorePageDraft(w.a.sellerId, w.a.a2, cart.id, content, cart.draftVersion, OPTIONS, db)).success).toBe(true);
    const after = await editor();
    expect(JSON.stringify(after.pages)).not.toContain("SENT BY THE BROWSER");
    expect(await deleteStorePage(w.a.sellerId, w.a.a2, cart.id, db)).toEqual({ success: false, error: "product_page_locked" });
    const normal = after.pages.filter((page) => !page.kind).map((page) => page.id);
    expect((await reorderStorePages(w.a.sellerId, w.a.a2, [...normal].reverse(), db)).success).toBe(true);
    expect(await reorderStorePages(w.a.sellerId, w.a.a2, normal.slice(1), db)).toEqual({ success: false, error: "invalid_input" });
  });

  it("another template brings back the fixed shop pages; the old files stay only for a page that draws them", async () => {
    // Kasr has no privacy or terms page: without the store's own ones, nothing needs Classic's files.
    for (const page of (await editor()).pages.filter(({ slug }) => slug === "privacy" || slug === "terms")) await deleteStorePage(w.a.sellerId, w.a.a2, page.id, db);
    expect(await apply("kasr")).toMatchObject({ success: true });
    const plain = await editor();
    expect(plain.theme).toBeUndefined();
    expect(kinds(plain.pages)).toEqual(["product"]);
    const published = await publishStoreSite(w.a.sellerId, w.a.a2, w.a.sellerId, OPTIONS, db);
    if (!published.success) throw new Error(JSON.stringify(published));

    // Undo brings the files and the shop pages' sections back.
    await undoStoreTemplate(w.a.sellerId, w.a.a2, db);
    const back = await editor();
    expect(kinds(back.pages)).toEqual(SHOP);
    expect((back.pages.find((page) => page.kind === "cart")!.draftContent as PageContent).sections).toHaveLength(1);

    const made = await createStorePage(w.a.sellerId, w.a.a2, { name: { en: "Lookbook" }, slug: "lookbook" }, db);
    if (!made.success) throw new Error(made.error);
    const about = back.pages.find((page) => page.slug === "about")!.draftContent;
    expect((await saveStorePageDraft(w.a.sellerId, w.a.a2, made.data.id, about, 1, OPTIONS, db)).success).toBe(true);
    await apply("kasr");
    const mixed = await editor();
    expect(drawsThemeFiles((mixed.pages.find((page) => page.slug === "lookbook")!.draftContent as PageContent).sections)).toBe(true);
    expect(Object.keys(mixed.theme!.sections).sort()).toEqual(["page-header", "rich-text"]);
    expect(kinds(mixed.pages)).toEqual(["product"]);
  });

  it("a caller that takes no Liquid (the AI Store Builder) and a store with the switch off get Classic as before", async () => {
    const { liquid: _liquid, ...elementsOnly } = OPTIONS;
    expect((await applyStoreTemplate(w.a.sellerId, w.a.a1, "tallaby-classic", w.a.sellerId, elementsOnly, db)).success).toBe(true);
    expect((await getStoreForEditor(w.a.sellerId, w.a.a1, db))!.theme).toBeUndefined();
    await setSwitch("theme_files", false);
    const applied = await applyStoreTemplate(w.a.sellerId, w.a.a1, "tallaby-classic", w.a.sellerId, OPTIONS, db);
    expect(applied.success).toBe(true);
    const plain = (await getStoreForEditor(w.a.sellerId, w.a.a1, db))!;
    expect(plain.theme).toBeUndefined();
    expect(kinds(plain.pages)).toEqual(["product"]);
    expect(await saveStoreThemeFiles(w.a.sellerId, w.a.a1, { css: "" }, plain.designSystem.version, OPTIONS, db)).toEqual({ success: false, error: "not_found" });
    await setSwitch("theme_files", true);
  });

  it("the database holds one page of each shop kind", async () => {
    const values = { storeId: w.a.a2, kind: "cart", slug: "another-cart", name: {} };
    await expect(db.insert(s.storePages).values(values)).rejects.toThrow();
    await expect(db.insert(s.storePages).values({ ...values, kind: "checkout" })).rejects.toThrow();
    expect(await db.select().from(s.storePages).where(and(eq(s.storePages.storeId, w.a.a2), eq(s.storePages.kind, "cart")))).toHaveLength(1);
  });
});
