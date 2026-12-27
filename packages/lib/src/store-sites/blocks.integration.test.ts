import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { MAX_PAGE_CODE_BYTES, type PageContent, type SectionInstance } from "@workspace/store-sections";
import { chromeCodeNode, isCodePart } from "@workspace/store-sections/config";
import { contentOverrideKeys, storeSectionRegistry } from "@workspace/store-sections/render";
import { createIsolationWorld, type IsolationWorld } from "../stores/isolation.fixtures";
import { blockKind, productLists } from "./blocks.lib";
import {
  addSiteSection,
  deleteSiteSection,
  getSavedBlock,
  getStoreParts,
  listSavedBlocks,
  loadSiteFiles,
  moveSiteSection,
  ownChromeCode,
  removeSavedBlock,
  renameSavedBlock,
  replaceChromeWithCode,
  replaceProductCard,
  restoreChrome,
  restoreProductCard,
  saveBlock,
  saveCodeValues,
  saveSiteFile,
  setSectionHidden,
  updateProductCard,
  updateSavedBlock,
} from "./blocks.server";
import { getStoreForEditor, publishStoreSite, restoreRevisionToDraft, saveStorePageDraft } from "./server";
import { rebaseStoreDraftsLocale } from "./site-locale.server";
import { blockFileId, fileVersion, pageFileId } from "./site-files.lib";
import { applyStoreTemplate, undoStoreTemplate } from "./templates.server";

/**
 * My Blocks, store parts and the draft as files (F-119d) against a real
 * Postgres. Skipped without TEST_DATABASE_URL. Creates and deletes its own rows.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const OPTIONS = { allowedSections: storeSectionRegistry.allowedSections(), overrideKeys: contentOverrideKeys(storeSectionRegistry) };
const CARD = { source: "<article>{{ product.title }}</article>", css: "article { padding: 8px }" };
const HEADER = { source: "<nav>{{ shop.name }}</nav>" };
/** A theme with a Drag & Drop header, footer and product cards; a Liquid theme has them as code. */
const THEME = "tallaby-classic";
const LIQUID_THEME = "kasr";

describe.skipIf(!TEST_DATABASE_URL)("code blocks (integration)", { timeout: 120_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const s = DB_SCHEMA;
  let w: IsolationWorld;
  let seller: string;
  let store: string;

  beforeAll(async () => {
    w = await createIsolationWorld(db);
    seller = w.a.sellerId;
    store = w.a.a2;
  }, 120_000);
  // Every test starts from the template's own header, footer and cards.
  beforeEach(async () => {
    expect((await applyStoreTemplate(seller, store, THEME, seller, OPTIONS, db)).success).toBe(true);
  }, 120_000);
  afterAll(async () => {
    await w?.cleanup();
    await client.end();
  });

  const editor = async () => (await getStoreForEditor(seller, store, db))!;
  const home = async () => (await editor()).pages.find((p) => p.isHome)!;
  /** A Drag & Drop section of the home page; the theme's others are Liquid. */
  const treeSection = async () => ((await home()).draftContent as PageContent).sections.find((section) => blockKind(section) === "tree")!;
  const rows = (type: string) => db.select().from(s.savedBlocks).where(and(eq(s.savedBlocks.storeId, store), eq(s.savedBlocks.blockType, type)));
  const listsOf = async () => (await editor()).pages.flatMap((p) => productLists(p.draftContent as PageContent));
  const ok = <T,>(result: { success: true; data: T } | { success: false; error: string }): T => {
    if (!result.success) throw new Error(JSON.stringify(result));
    return result.data;
  };

  it("saves, lists, updates, renames and removes blocks, for the seller's own store only", async () => {
    const instance = await treeSection();
    const block = ok(await saveBlock(seller, store, { name: " هيرو ", instance }, OPTIONS, db));
    expect(block).toMatchObject({ name: "هيرو", kind: "tree", instance: { id: instance.id } });
    expect(await listSavedBlocks(seller, store, db)).toEqual([block]);
    expect(await getSavedBlock(seller, store, block.id, db)).toEqual(block);

    // Another seller, and the same seller through another of their stores.
    for (const [who, where] of [[w.b.sellerId, store], [w.b.sellerId, w.b.b1], [seller, w.a.a1]] as const) {
      expect(await getSavedBlock(who, where, block.id, db)).toBeNull();
      expect(await updateSavedBlock(who, where, block.id, instance, block.updatedAt, OPTIONS, db)).toEqual({ success: false, error: "not_found" });
      expect(await renameSavedBlock(who, where, block.id, "x", db)).toEqual({ success: false, error: "not_found" });
      expect(await removeSavedBlock(who, where, block.id, db)).toEqual({ success: false, error: "not_found" });
    }
    expect(await listSavedBlocks(seller, w.a.a1, db)).toEqual([]);

    expect(ok(await renameSavedBlock(seller, store, block.id, "Hero", db))).toEqual({ name: "Hero" });
    // Renaming keeps the content version; changing the content moves it on.
    const { updatedAt } = ok(await updateSavedBlock(seller, store, block.id, { ...instance, props: { changed: true } }, block.updatedAt, OPTIONS, db));
    expect(updatedAt).not.toBe(block.updatedAt);
    expect(await updateSavedBlock(seller, store, block.id, instance, block.updatedAt, OPTIONS, db)).toEqual({ success: false, error: "version_conflict" });
    expect(await getSavedBlock(seller, store, block.id, db)).toMatchObject({ name: "Hero", updatedAt, instance: { props: { changed: true } } });
    expect(ok(await removeSavedBlock(seller, store, block.id, db))).toBeNull();
    expect(await listSavedBlocks(seller, store, db)).toEqual([]);
  });

  it("never touches an original row as a block", async () => {
    const { store: before } = await editor();
    ok(await replaceChromeWithCode(seller, store, "header", HEADER, before.chromeVersion, OPTIONS, db));
    const [original] = await rows("original_header");
    expect(await listSavedBlocks(seller, store, db)).toEqual([]);
    expect(await getSavedBlock(seller, store, original!.id, db)).toBeNull();
    expect(await updateSavedBlock(seller, store, original!.id, before.sharedHeader, original!.updatedAt, OPTIONS, db)).toEqual({ success: false, error: "not_found" });
    expect(await renameSavedBlock(seller, store, original!.id, "x", db)).toEqual({ success: false, error: "not_found" });
    expect(await removeSavedBlock(seller, store, original!.id, db)).toEqual({ success: false, error: "not_found" });
  });

  it.each(["header", "footer"] as const)("replaces the %s with code, changes it, and goes back to the original", async (part) => {
    const key = part === "header" ? "sharedHeader" : "sharedFooter";
    const { store: before } = await editor();
    const first = ok(await replaceChromeWithCode(seller, store, part, HEADER, before.chromeVersion, OPTIONS, db));
    expect(first.version).toBe(before.chromeVersion + 1);
    expect((await getStoreParts(seller, store, db))![part]).toMatchObject({ state: "code", version: first.version, code: { source: HEADER.source } });
    const second = ok(await replaceChromeWithCode(seller, store, part, { source: "<nav>2</nav>" }, first.version, OPTIONS, db));
    // The second replacement did not save the first one's code as the original.
    const originals = await rows(`original_${part}`);
    expect(originals).toHaveLength(1);
    expect(originals[0]!.content).toEqual(before[key]);

    expect(await restoreChrome(seller, store, part, first.version, OPTIONS, db)).toEqual({ success: false, error: "version_conflict" });
    ok(await restoreChrome(seller, store, part, second.version, OPTIONS, db));
    expect((await editor()).store[key]).toEqual(before[key]);
    expect((await getStoreParts(seller, store, db))![part].state).toBe("original");
  });

  it.each(["header", "footer"] as const)("keeps a Liquid theme's own %s with the seller's settings, and goes back to it", async (part) => {
    const key = part === "header" ? "sharedHeader" : "sharedFooter";
    ok(await applyStoreTemplate(seller, store, LIQUID_THEME, seller, OPTIONS, db));
    const chrome = async () => (await editor()).store[key] as SectionInstance;
    const version = async () => (await editor()).store.chromeVersion;
    // The seller fills in the theme's settings: still the theme's own part, so nothing is kept yet.
    const fill = async (text: string) => {
      const props = chromeCodeNode(await chrome())!.props as { settings: Record<string, unknown>; blocks: unknown[] };
      const [id] = Object.entries(props.settings).find(([, value]) => typeof (value as { ar?: unknown } | null)?.ar === "string")!;
      ok(await saveCodeValues(seller, store, part, { settings: { ...props.settings, [id]: { ar: text, en: text } }, blocks: props.blocks } as never, await version(), OPTIONS, db));
      return chrome();
    };
    const own = async () => (await ownChromeCode(seller, store, db))[part];
    const first = await fill("One");
    expect(JSON.stringify(first)).toContain("One");
    expect(await own()).toBe(false);
    expect(await rows(`original_${part}`)).toEqual([]);

    // Pasted code, twice: the theme's part is kept, never the seller's first code.
    ok(await replaceChromeWithCode(seller, store, part, HEADER, await version(), OPTIONS, db));
    ok(await replaceChromeWithCode(seller, store, part, { source: "<nav>2</nav>" }, await version(), OPTIONS, db));
    expect(await own()).toBe(true);
    expect(await ownChromeCode(w.b.sellerId, store, db)).toEqual({ header: false, footer: false });
    ok(await restoreChrome(seller, store, part, await version(), OPTIONS, db));
    expect(await chrome()).toEqual(first);
    expect(isCodePart(await chrome())).toBe(true);
    expect(await own()).toBe(false);

    // Changed in its own file, after more settings: those come back too.
    const second = await fill("Two");
    const { files, versions } = ok(await loadSiteFiles(seller, store, db));
    const text = files.find((f) => f.id === part)!.text;
    ok(await saveSiteFile(seller, store, part, `<!-- mine -->\n${text}`, fileVersion(part, versions)!, OPTIONS, db));
    expect(chromeCodeNode(await chrome())!.props.source).toContain("<!-- mine -->");
    ok(await saveSiteFile(seller, store, part, `<!-- mine 2 -->\n${text}`, await version(), OPTIONS, db));
    ok(await restoreChrome(seller, store, part, await version(), OPTIONS, db));
    expect(await chrome()).toEqual(second);
  });

  it("rolls everything back when the code is refused", async () => {
    const { store: before } = await editor();
    const bad = await replaceChromeWithCode(seller, store, "header", { source: "<script>1</script>" }, before.chromeVersion, OPTIONS, db);
    expect(bad).toMatchObject({ success: false, error: "invalid_content" });
    expect((await editor()).store).toMatchObject({ chromeVersion: before.chromeVersion, sharedHeader: before.sharedHeader });
    expect(await rows("original_header")).toEqual([]);
  });

  it("gives the template's own part when nothing was saved, with its forms set", async () => {
    const { store: before } = await editor();
    const { version } = ok(await replaceChromeWithCode(seller, store, "footer", HEADER, before.chromeVersion, OPTIONS, db));
    await db.delete(s.savedBlocks).where(eq(s.savedBlocks.storeId, store));
    ok(await restoreChrome(seller, store, "footer", version, OPTIONS, db));
    expect((await editor()).store.sharedFooter).toEqual(before.sharedFooter);

    const again = ok(await replaceChromeWithCode(seller, store, "footer", HEADER, version + 1, OPTIONS, db));
    await db.delete(s.savedBlocks).where(eq(s.savedBlocks.storeId, store));
    await db.update(s.stores).set({ templateKey: "no-such-template" }).where(eq(s.stores.id, store));
    expect(await restoreChrome(seller, store, "footer", again.version, OPTIONS, db)).toEqual({ success: false, error: "no_original" });
  });

  it("puts the code card in every list of every page, updates it and goes back, all or nothing", async () => {
    const before = await editor();
    const touched = before.pages.filter((p) => productLists(p.draftContent as PageContent).length);
    expect(touched.length).toBeGreaterThan(0);

    const first = ok(await replaceProductCard(seller, store, CARD, null, OPTIONS, db));
    expect(first.pages).toEqual(Object.fromEntries(touched.map((p) => [p.id, p.draftVersion + 1])));
    expect((await listsOf()).every((l) => l.children.length === 1 && l.children[0]!.props.source === CARD.source)).toBe(true);
    const parts = (await getStoreParts(seller, store, db))!;
    expect(parts.product_card).toMatchObject({ state: "code", version: first.version, lists: first.lists });

    // A list added later with its own card: an update covers it and keeps its original.
    const page = await home();
    const content = page.draftContent as PageContent;
    const copy = JSON.parse(JSON.stringify((touched[0]!.draftContent as PageContent).sections.find((sec) => productLists({ sections: [sec] }).length)).replace(/"id":"/g, '"id":"x-')) as SectionInstance;
    ok(await saveStorePageDraft(seller, store, page.id, { ...content, sections: [...content.sections, copy] }, page.draftVersion, OPTIONS, db));
    const second = ok(await updateProductCard(seller, store, { ...CARD, source: "<b>2</b>" }, first.version!, OPTIONS, db));
    expect(second.lists).toBe(first.lists + productLists({ sections: [copy] }).length);
    expect(new Set((await listsOf()).map((l) => l.children[0]!.props.source))).toEqual(new Set(["<b>2</b>"]));
    expect(await updateProductCard(seller, store, CARD, first.version!, OPTIONS, db)).toEqual({ success: false, error: "version_conflict" });
    expect(await rows("original_card")).toHaveLength(1);

    // A tab that still shows an older card can't replace or restore the newer one.
    for (const stale of [null, first.version]) {
      expect(await replaceProductCard(seller, store, CARD, stale, OPTIONS, db)).toEqual({ success: false, error: "version_conflict" });
      expect(await restoreProductCard(seller, store, stale, OPTIONS, db)).toEqual({ success: false, error: "version_conflict" });
    }

    ok(await restoreProductCard(seller, store, second.version, OPTIONS, db));
    const after = await editor();
    for (const p of before.pages) {
      const now = after.pages.find((q) => q.id === p.id)!.draftContent as PageContent;
      expect({ ...now, sections: now.sections.filter((sec) => sec.id !== copy.id) }).toEqual(p.draftContent);
    }
    expect((await home()).draftContent).toMatchObject({ sections: expect.arrayContaining([copy]) });
    expect((await getStoreParts(seller, store, db))!.product_card.state).toBe("original");
  });

  it("changes no page when one of them would be over its code limit", async () => {
    const page = await home();
    const list = (await listsOf())[0]!;
    const many = Array.from({ length: 8 }, (_, i) => ({ ...JSON.parse(JSON.stringify(list).replace(/"id":"/g, `"id":"m${i}-`)) }));
    const extra = { id: "many", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "many-r", type: "section", props: {}, children: many }] };
    const content = page.draftContent as PageContent;
    ok(await saveStorePageDraft(seller, store, page.id, { ...content, sections: [...content.sections, extra] }, page.draftVersion, OPTIONS, db));
    const before = await editor();
    expect(await replaceProductCard(seller, store, { source: "x".repeat(MAX_PAGE_CODE_BYTES / 8 + 1) }, null, OPTIONS, db)).toEqual({ success: false, error: "code_too_large" });
    expect(await replaceProductCard(seller, store, { source: "{% nope %}" }, null, OPTIONS, db)).toMatchObject({ success: false, error: "invalid_content" });
    expect((await editor()).pages).toEqual(before.pages);
    expect(await rows("original_card")).toEqual([]);
  });

  it("forgets the originals with a new template, and an undo brings them and the code back", async () => {
    const { store: before } = await editor();
    ok(await replaceChromeWithCode(seller, store, "header", HEADER, before.chromeVersion, OPTIONS, db));
    ok(await replaceProductCard(seller, store, CARD, null, OPTIONS, db));
    expect((await applyStoreTemplate(seller, store, "techhub", seller, OPTIONS, db)).success).toBe(true);
    expect(await rows("original_header")).toEqual([]);
    expect(await rows("original_card")).toEqual([]);
    // The new theme's own header, which is code too.
    const next = (await getStoreParts(seller, store, db))!.header;
    expect(next.state).toBe("code");
    expect(next.code!.source).not.toBe(HEADER.source);

    expect((await undoStoreTemplate(seller, store, db)).success).toBe(true);
    const parts = (await getStoreParts(seller, store, db))!;
    expect([parts.header.state, parts.product_card.state]).toEqual(["code", "code"]);
    ok(await restoreChrome(seller, store, "header", parts.header.version, OPTIONS, db));
    expect((await editor()).store.sharedHeader).toEqual(before.sharedHeader);
    ok(await restoreProductCard(seller, store, parts.product_card.version, OPTIONS, db));
  });

  it("can still go back after an old revision brought the code back", async () => {
    const { store: before } = await editor();
    const { version } = ok(await replaceChromeWithCode(seller, store, "header", HEADER, before.chromeVersion, OPTIONS, db));
    const revision = ok(await publishStoreSite(seller, store, seller, OPTIONS, db));
    ok(await restoreChrome(seller, store, "header", version, OPTIONS, db));
    ok(await restoreRevisionToDraft(seller, store, revision.revisionId, db));
    const { header } = (await getStoreParts(seller, store, db))!;
    expect(header.state).toBe("code");
    ok(await restoreChrome(seller, store, "header", header.version, OPTIONS, db));
    expect((await editor()).store.sharedHeader).toEqual(before.sharedHeader);
  });

  it("moves saved blocks and originals with the store's default language", async () => {
    const { store: before } = await editor();
    const instance = await treeSection();
    const block = ok(await saveBlock(seller, store, { name: "Hero", instance }, OPTIONS, db));
    ok(await replaceChromeWithCode(seller, store, "header", HEADER, before.chromeVersion, OPTIONS, db));
    ok(await replaceProductCard(seller, store, CARD, null, OPTIONS, db));
    const saved = async () => (await db.select().from(s.savedBlocks).where(eq(s.savedBlocks.storeId, store))).sort((a, b) => a.id.localeCompare(b.id)).map((r) => r.content);
    const arabic = await saved();
    await db.transaction((tx) => rebaseStoreDraftsLocale(tx, store, "ar", "en"));
    const english = await saved();
    expect(english).not.toEqual(arabic);
    expect((await getSavedBlock(seller, store, block.id, db))!.updatedAt).not.toBe(block.updatedAt);
    await db.transaction((tx) => rebaseStoreDraftsLocale(tx, store, "en", "ar"));
    expect(await saved()).toEqual(arabic);
    ok(await removeSavedBlock(seller, store, block.id, db));
  });

  it("loads the draft as files and saves each kind back through its own version", async () => {
    const instance = ((await home()).draftContent as PageContent).sections[0]!;
    const block = ok(await saveBlock(seller, store, { name: "Hero", instance }, OPTIONS, db));
    const load = async () => ok(await loadSiteFiles(seller, store, db));
    const { files, versions } = await load();
    const text = (id: string) => files.find((f) => f.id === id)!.text;
    const page = await home();
    const sectionFile = pageFileId(page.id, instance.id);

    // An unchanged file changes only its version.
    const before = await editor();
    const saved = ok(await saveSiteFile(seller, store, sectionFile, text(sectionFile), fileVersion(sectionFile, versions)!, OPTIONS, db));
    expect(saved.versions).toEqual({ pages: { [page.id]: page.draftVersion + 1 } });
    expect((await home()).draftContent).toEqual(before.pages.find((p) => p.isHome)!.draftContent);
    expect(await saveSiteFile(seller, store, sectionFile, text(sectionFile), fileVersion(sectionFile, versions)!, OPTIONS, db)).toEqual({ success: false, error: "version_conflict" });

    const theme = JSON.parse(text("theme"));
    ok(await saveSiteFile(seller, store, "theme", JSON.stringify({ ...theme, colors: { ...theme.colors, primary: "#123456" } }), versions.designVersion, OPTIONS, db));
    expect((await editor()).designSystem.colors).toMatchObject({ primary: "#123456" });

    const header = JSON.parse(text("header"));
    const chrome = ok(await saveSiteFile(seller, store, "header", JSON.stringify({ ...header, props: { bottomNav: false } }), versions.chromeVersion, OPTIONS, db));
    expect((await editor()).store.sharedHeader).toMatchObject({ props: { bottomNav: false } });
    expect(await saveSiteFile(seller, store, "footer", text("footer"), versions.chromeVersion, OPTIONS, db)).toEqual({ success: false, error: "version_conflict" });

    const blockId = blockFileId(block.id);
    expect(ok(await saveSiteFile(seller, store, blockId, text(blockId), block.updatedAt, OPTIONS, db)).versions.blocks![block.id]).not.toBe(block.updatedAt);

    // Problems say where they are, and write nothing.
    expect(await saveSiteFile(seller, store, "header", "{", chrome.versions.chromeVersion!, OPTIONS, db)).toMatchObject({ success: false, error: "invalid_content", issues: [{ code: "json_invalid", line: 1 }] });
    const unknown = JSON.stringify({ ...header, sectionId: "booking" }, null, 2);
    expect(await saveSiteFile(seller, store, "header", unknown, chrome.versions.chromeVersion!, OPTIONS, db)).toMatchObject({ error: "invalid_content", issues: [{ code: "unknown_section", line: 2, params: { path: "sectionId" } }] });

    // Nobody else's files, and no file of this store through another one.
    expect(await loadSiteFiles(w.b.sellerId, store, db)).toEqual({ success: false, error: "not_found" });
    expect(await saveSiteFile(w.b.sellerId, store, "theme", "{}", 1, OPTIONS, db)).toEqual({ success: false, error: "not_found" });
    expect(await saveSiteFile(seller, w.a.a1, blockId, text(blockId), block.updatedAt, OPTIONS, db)).toEqual({ success: false, error: "not_found" });
    expect(await saveSiteFile(seller, w.a.a1, sectionFile, text(sectionFile), 1, OPTIONS, db)).toEqual({ success: false, error: "not_found" });
    ok(await removeSavedBlock(seller, store, block.id, db));
  });

  it("edits code files: a section, the header and the product card", async () => {
    let page = await home();
    const added = ok(await addSiteSection(seller, store, page.id, null, { name: "Offer", source: "<p>{{ section.settings.t }}</p>", schema: { name: "Offer", settings: [{ type: "text", id: "t", label: "T" }] }, settings: { t: "Hi" } }, page.draftVersion, OPTIONS, db));
    ok(await replaceChromeWithCode(seller, store, "header", HEADER, (await editor()).store.chromeVersion, OPTIONS, db));
    ok(await replaceProductCard(seller, store, CARD, null, OPTIONS, db));
    let { files, versions } = ok(await loadSiteFiles(seller, store, db));
    const id = pageFileId(page.id, added.sectionId);
    expect(files.filter((f) => f.kind === "liquid").map((f) => f.path)).toEqual(expect.arrayContaining(["parts/header.liquid", "parts/product-card.liquid", "pages/home/offer.liquid"]));

    const edit = (fileId: string, from: string, to: string) => saveSiteFile(seller, store, fileId, files.find((f) => f.id === fileId)!.text.replace(from, to), fileVersion(fileId, versions)!, OPTIONS, db);
    ok(await edit(id, "<p>", '<p class="big">'));
    page = await home();
    const section = (page.draftContent as PageContent).sections[0]!;
    expect(section.componentTree![0]!.children[0]!.props).toMatchObject({ name: "Offer", source: '<p class="big">{{ section.settings.t }}</p>', settings: { t: { ar: "Hi", en: "Hi" } } });
    ok(await edit("header", "<nav>", '<nav class="top">'));
    expect(chromeCodeNode((await editor()).store.sharedHeader as SectionInstance)?.props.source).toContain('class="top"');
    const card = ok(await edit("card", "<article>", '<article class="c">'));
    expect(new Set((await listsOf()).map((l) => l.children[0]!.props.source))).toEqual(new Set(['<article class="c">{{ product.title }}</article>']));
    expect(card.versions.card).not.toBe(versions.card);
    expect(await edit("card", "<article>", "<b>")).toEqual({ success: false, error: "version_conflict" });

    ({ files, versions } = ok(await loadSiteFiles(seller, store, db)));
    expect(card.versions.card).toBe(versions.card);
    expect(await edit(id, "</p>", "</p>\n<script>1</script>")).toMatchObject({ success: false, error: "invalid_content", issues: [expect.objectContaining({ code: "blocked_script", line: 2 })] });
  });

  it("adds, moves, hides and deletes sections", async () => {
    const page = await home();
    const names = async () => ((await home()).draftContent as PageContent).sections.map((sec) => sec.id);
    const before = await names();
    const after = ok(await addSiteSection(seller, store, page.id, before[0]!, { source: "<p>x</p>" }, page.draftVersion, OPTIONS, db));
    expect(await names()).toEqual([before[0], after.sectionId, ...before.slice(1)]);
    const moved = ok(await moveSiteSection(seller, store, page.id, after.sectionId, 0, after.draftVersion, OPTIONS, db));
    expect(await names()).toEqual([after.sectionId, ...before]);
    const end = ok(await moveSiteSection(seller, store, page.id, after.sectionId, 999, moved.draftVersion, OPTIONS, db));
    expect(await names()).toEqual([...before, after.sectionId]);
    const hidden = ok(await setSectionHidden(seller, store, page.id, after.sectionId, true, end.draftVersion, OPTIONS, db));
    const fileOf = async () => ok(await loadSiteFiles(seller, store, db)).files.find((f) => f.id === pageFileId(page.id, after.sectionId));
    expect((await fileOf())!.hidden).toBe(true);
    const shown = ok(await setSectionHidden(seller, store, page.id, after.sectionId, false, hidden.draftVersion, OPTIONS, db));
    expect((await fileOf())!.hidden).toBeUndefined();
    ok(await deleteSiteSection(seller, store, page.id, after.sectionId, shown.draftVersion, OPTIONS, db));
    expect(await names()).toEqual(before);
    expect(await deleteSiteSection(w.b.sellerId, w.b.b1, page.id, before[0]!, 1, OPTIONS, db)).toEqual({ success: false, error: "not_found" });
  });

  it("keeps an archived store's drafts as they are", async () => {
    const block = ok(await saveBlock(seller, store, { name: "x", instance: ((await home()).draftContent as PageContent).sections[0]! }, OPTIONS, db));
    await db.update(s.stores).set({ status: "archived", updatedAt: sql`now()` }).where(eq(s.stores.id, store));
    try {
      const readOnly = { success: false, error: "store_read_only" };
      expect(await replaceProductCard(seller, store, CARD, OPTIONS, db)).toEqual(readOnly);
      expect(await replaceChromeWithCode(seller, store, "header", HEADER, 1, OPTIONS, db)).toEqual(readOnly);
      expect(await saveSiteFile(seller, store, "theme", "{}", 1, OPTIONS, db)).toEqual(readOnly);
      expect(await removeSavedBlock(seller, store, block.id, db)).toEqual(readOnly);
      expect(await listSavedBlocks(seller, store, db)).toHaveLength(1);
      expect((await loadSiteFiles(seller, store, db)).success).toBe(true);
    } finally {
      await db.update(s.stores).set({ status: "active" }).where(eq(s.stores.id, store));
    }
  });
});
