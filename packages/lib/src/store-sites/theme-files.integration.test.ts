import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { drawsThemeFiles, themeFilesUsed, type PageContent } from "@workspace/store-sections";
import { contentOverrideKeys, storeSectionRegistry } from "@workspace/store-sections/render";
import { chromeCodeNode } from "@workspace/store-sections/config";
import { themeFilesConfig } from "@workspace/store-sections/templates";
import { FLAGSHIP_THEMES } from "../../../store-sections/src/templates/flagship";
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
  saveStoreChrome,
  saveStorePageDraft,
  saveStoreThemeFiles,
} from "./server";
import { changeThemeFile, getSavedBlock, loadSiteFiles, removeSavedBlock, saveBlock, saveSiteFile } from "./blocks.server";
import { fileVersion, sectionFileId, snippetFileId } from "./site-files.lib";
import { applyStoreTemplate, undoStoreTemplate } from "./templates.server";

/** Theme files in a store's draft (ROADMAP F-148, 0238). Skipped without TEST_DATABASE_URL. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const OPTIONS = { allowedSections: storeSectionRegistry.allowedSections(), overrideKeys: contentOverrideKeys(storeSectionRegistry), liquid: { isNotHero: () => false } };
const SHOP = ["account", "article", "blog", "cart", "collection", "list-collections", "login", "not-found", "product", "search"];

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
  /** Kasr in its old form, without files: every theme has files while the switch is on. */
  const applyWithoutFiles = async () => {
    await setSwitch("theme_files", false);
    try {
      return await apply("kasr");
    } finally {
      await setSwitch("theme_files", true);
    }
  };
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

  it("a header that draws a theme file is stored without its code, and the editor gets it whole", async () => {
    await apply();
    const { store, theme } = await editor();
    const header = themeFilesConfig("shoala", FLAGSHIP_THEMES.find((entry) => entry.theme.key === "shoala")!.theme.config())!.header!;
    const { header: file } = theme!.sections;
    const saved = await saveStoreChrome(w.a.sellerId, w.a.a2, "header", header, store.chromeVersion, OPTIONS, db);
    expect(saved).toMatchObject({ success: true });
    const [row] = await db.select({ header: s.stores.sharedHeader }).from(s.stores).where(eq(s.stores.id, w.a.a2));
    expect(chromeCodeNode(row!.header as never)!.props).toMatchObject({ file: "header" });
    expect(JSON.stringify(row!.header)).not.toContain('"source"');
    expect(chromeCodeNode((await editor()).store.sharedHeader as never)!.props).toMatchObject({ file: "header", source: file!.source });
    // Its file is in use now, so it can't be removed.
    expect(await save({ sections: { header: null } }, (await editor()).designSystem.version)).toEqual({ success: false, error: "file_in_use" });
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

  it("adds, renames and removes a shared file, never one that is in use or there already", async () => {
    const change = async (input: Parameters<typeof changeThemeFile>[2], seller = w.a.sellerId) => changeThemeFile(seller, w.a.a2, input, (await editor()).designSystem.version, OPTIONS, db);
    const text = "<p>{{ shop.name }}</p>";
    expect(await change({ type: "snippet", add: { name: "badge", text } }, w.b.sellerId)).toEqual({ success: false, error: "not_found" });
    expect(await change({ type: "snippet", add: { name: "price", text } })).toEqual({ success: false, error: "file_name_taken" });
    expect(await change({ type: "snippet", add: { name: "../x", text } })).toEqual({ success: false, error: "file_name_invalid" });
    expect(await change({ type: "snippet", add: { name: "badge", text: "<script>x</script>" } })).toMatchObject({ success: false, error: "invalid_content" });
    expect((await change({ type: "snippet", add: { name: "badge", text } })).success).toBe(true);
    expect((await change({ type: "snippet", add: { name: "sale", text }, remove: "badge" })).success).toBe(true);
    expect((await editor()).theme!.snippets).toMatchObject({ sale: text });
    expect((await editor()).theme!.snippets).not.toHaveProperty("badge");
    expect((await change({ type: "snippet", remove: "sale" })).success).toBe(true);
    for (const input of [{ type: "snippet", remove: "price" }, { type: "section", remove: "main-cart" }, { type: "section", remove: "header" }] as const) expect(await change(input)).toEqual({ success: false, error: "file_in_use" });
    expect(await changeThemeFile(w.a.sellerId, w.a.a2, { type: "snippet", add: { name: "late", text } }, 0, OPTIONS, db)).toEqual({ success: false, error: "version_conflict" });
  });

  it("of two saves at once with one version, one wins", async () => {
    const { version } = (await editor()).designSystem;
    const results = await Promise.all([save({ css: ".one{color:red}" }, version), save({ css: ".two{color:red}" }, version)]);
    expect(results.filter((result) => result.success)).toHaveLength(1);
    expect(results.find((result) => !result.success)).toEqual({ success: false, error: "version_conflict" });
  });

  it("the Code Editor saves a shared file, and a page's list, each at its own version", async () => {
    const read = async () => {
      const loaded = await loadSiteFiles(w.a.sellerId, w.a.a2, db);
      if (!loaded.success) throw new Error(loaded.error);
      return loaded.data;
    };
    const put = (id: string, text: string, version: number | string, seller = w.a.sellerId) => saveSiteFile(seller, w.a.a2, id, text, version, OPTIONS, db);
    const { files, versions } = await read();
    const text = (id: string) => files.find((file) => file.id === id)!.text;
    const id = sectionFileId("main-cart");
    const version = fileVersion(id, versions)!;

    expect(await put(id, `<!-- other -->\n${text(id)}`, version, w.b.sellerId)).toEqual({ success: false, error: "not_found" });
    const saved = await put(id, `<!-- mine -->\n${text(id)}`, version);
    expect(saved).toMatchObject({ success: true, data: { versions: { designVersion: Number(version) + 1 } } });
    expect(await put(id, text(id), version)).toEqual({ success: false, error: "version_conflict" });
    const after = await read();
    expect(after.files.find((file) => file.id === id)!.text).toContain("mine");
    expect(after.versions.pages).toEqual(versions.pages);

    // A mistake is reported in the file it is in, and nothing is saved.
    const broken = await put(snippetFileId("price"), "ok\n{% if %}", after.versions.designVersion);
    expect(broken).toMatchObject({ success: false, issues: [{ line: 2 }] });
    expect((await read()).versions).toEqual(after.versions);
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

  it("a template without files brings back the fixed shop pages; the old files stay only for a page that draws them", async () => {
    // Kasr has no privacy or terms page: without the store's own ones, nothing needs Classic's files.
    for (const page of (await editor()).pages.filter(({ slug }) => slug === "privacy" || slug === "terms")) await deleteStorePage(w.a.sellerId, w.a.a2, page.id, db);
    expect(await applyWithoutFiles()).toMatchObject({ success: true });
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
    await applyWithoutFiles();
    const mixed = await editor();
    expect(drawsThemeFiles((mixed.pages.find((page) => page.slug === "lookbook")!.draftContent as PageContent).sections)).toBe(true);
    expect(Object.keys(mixed.theme!.sections).sort()).toEqual(["page-header", "rich-text"]);
    expect(kinds(mixed.pages)).toEqual(["product"]);
  });

  it("a block saved from a shared file keeps that file when a template without files takes over", async () => {
    await apply();
    const home = (await editor()).pages.find((page) => page.isHome)!.draftContent as PageContent;
    const instance = home.sections.find((section) => drawsThemeFiles([section]))!;
    const saved = await saveBlock(w.a.sellerId, w.a.a2, { name: "Mine", instance }, OPTIONS, db);
    if (!saved.success) throw new Error(JSON.stringify(saved));
    await applyWithoutFiles();
    const block = (await getSavedBlock(w.a.sellerId, w.a.a2, saved.data.id, db))!;
    const { theme, pages } = await editor();
    expect(Object.keys(theme!.sections)).toEqual(expect.arrayContaining([...themeFilesUsed([block.instance])]));
    expect(kinds(pages)).toEqual(["product"]);
    await removeSavedBlock(w.a.sellerId, w.a.a2, saved.data.id, db);
  });

  // Known gap (2027-01-02): the new theme's files replace all the old ones. Fix it before `theme_files` is turned on.
  it.todo("a theme with files over another: the store's own pages and saved blocks keep the old files they draw");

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
