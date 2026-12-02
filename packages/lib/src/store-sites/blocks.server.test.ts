import { describe, expect, it, vi } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import { MAX_BLOCK_BYTES, MAX_SAVED_BLOCKS, cardVersion, chromeWithCode, codeSection } from "./blocks.lib";
import {
  addSiteSection,
  deleteSiteSection,
  getSavedBlock,
  getStoreParts,
  listSavedBlocks,
  loadSiteFiles,
  moveSiteSection,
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

/**
 * The checks every service makes before it writes, with a fake database that
 * answers one queued result per query and records what was written. The
 * queries themselves run in `blocks.integration.test.ts`.
 */
const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const PAGE = "33333333-3333-4333-8333-333333333333";
const BLOCK = "44444444-4444-4444-8444-444444444444";
const NOW = "2026-12-02 10:00:00.123456+00";

const ids = () => {
  let n = 0;
  return () => `n${++n}`;
};
const CODE = { source: "<p>hi</p>" };
const section = codeSection(CODE, ids());
const tree: SectionInstance = { id: "s-tree", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [] }] };

const store = (over: Record<string, unknown> = {}) => ({
  id: STORE,
  status: "active",
  sellerStatus: "approved",
  templateKey: "tallaby-classic",
  defaultLocale: "ar",
  supportedLocales: ["ar", "en"],
  sharedHeader: tree,
  sharedFooter: null,
  chromeVersion: 4,
  siteStatus: "published",
  ...over,
});
const page = (over: Record<string, unknown> = {}) => ({ id: PAGE, isHome: true, draftContent: { sections: [section] }, draftVersion: 7, ...over });

function fakeDb(...results: unknown[][]) {
  const writes: string[] = [];
  const chain = () => {
    const result = results.shift() ?? [];
    const query: Record<string, unknown> = {};
    for (const method of ["from", "innerJoin", "leftJoin", "where", "limit", "for", "orderBy", "set", "values", "returning", "onConflictDoNothing"]) query[method] = () => query;
    query.then = (resolve: (value: unknown) => unknown) => resolve(result);
    return query;
  };
  const write = (kind: string) => () => {
    writes.push(kind);
    return chain();
  };
  const q = { select: chain, insert: write("insert"), update: write("update"), delete: write("delete"), transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(q)) };
  return { q: q as never, writes };
}

type Db = ReturnType<typeof fakeDb>["q"];
/** Every service that writes, called as a seller's editor would. */
const WRITERS: Record<string, (q: Db, sellerId?: string, storeId?: string) => Promise<{ success: boolean; error?: string }>> = {
  saveBlock: (q, seller = SELLER, id = STORE) => saveBlock(seller, id, { name: "FAQ", instance: section }, {}, q),
  updateSavedBlock: (q, seller = SELLER, id = STORE) => updateSavedBlock(seller, id, BLOCK, section, NOW, {}, q),
  renameSavedBlock: (q, seller = SELLER, id = STORE) => renameSavedBlock(seller, id, BLOCK, "FAQ", q),
  removeSavedBlock: (q, seller = SELLER, id = STORE) => removeSavedBlock(seller, id, BLOCK, q),
  replaceChromeWithCode: (q, seller = SELLER, id = STORE) => replaceChromeWithCode(seller, id, "header", CODE, 4, {}, q),
  restoreChrome: (q, seller = SELLER, id = STORE) => restoreChrome(seller, id, "header", 4, {}, q),
  replaceProductCard: (q, seller = SELLER, id = STORE) => replaceProductCard(seller, id, CODE, null, {}, q),
  updateProductCard: (q, seller = SELLER, id = STORE) => updateProductCard(seller, id, CODE, "v", {}, q),
  restoreProductCard: (q, seller = SELLER, id = STORE) => restoreProductCard(seller, id, "v", {}, q),
  saveSiteFile: (q, seller = SELLER, id = STORE) => saveSiteFile(seller, id, "theme", "{}", 1, {}, q),
  saveCodeValues: (q, seller = SELLER, id = STORE) => saveCodeValues(seller, id, `page:${PAGE}:${section.id}`, { settings: {}, blocks: [] }, 7, {}, q),
  addSiteSection: (q, seller = SELLER, id = STORE) => addSiteSection(seller, id, PAGE, null, CODE, 7, {}, q),
  deleteSiteSection: (q, seller = SELLER, id = STORE) => deleteSiteSection(seller, id, PAGE, section.id, 7, {}, q),
  moveSiteSection: (q, seller = SELLER, id = STORE) => moveSiteSection(seller, id, PAGE, section.id, 0, 7, {}, q),
  setSectionHidden: (q, seller = SELLER, id = STORE) => setSectionHidden(seller, id, PAGE, section.id, true, 7, {}, q),
};

describe.each(Object.entries(WRITERS))("%s", (_name, run) => {
  it("finds nothing for a store that isn't the seller's, and writes nothing", async () => {
    const { q, writes } = fakeDb([]);
    expect(await run(q)).toEqual({ success: false, error: "not_found" });
    expect(writes).toEqual([]);
  });

  it("finds nothing for a made-up store id, without a query", async () => {
    const { q, writes } = fakeDb([store()]);
    expect(await run(q, SELLER, "1 OR 1=1")).toEqual({ success: false, error: "not_found" });
    expect(writes).toEqual([]);
  });

  it("writes nothing to an archived store", async () => {
    const { q, writes } = fakeDb([store({ status: "archived" })]);
    expect(await run(q)).toEqual({ success: false, error: "store_read_only" });
    expect(writes).toEqual([]);
  });
});

describe("reads", () => {
  it("give nothing for a store that isn't the seller's", async () => {
    expect(await listSavedBlocks(SELLER, STORE, fakeDb([]).q)).toBeNull();
    expect(await getSavedBlock(SELLER, STORE, BLOCK, fakeDb([]).q)).toBeNull();
    expect(await getStoreParts(SELLER, STORE, fakeDb([]).q)).toBeNull();
    expect(await loadSiteFiles(SELLER, STORE, fakeDb([]).q)).toEqual({ success: false, error: "not_found" });
  });

  it("list an archived store's blocks, without rows that no longer hold a section", async () => {
    const rows = [
      { id: BLOCK, name: "FAQ", content: section, updatedAt: NOW },
      { id: PAGE, name: "broken", content: { sections: [] }, updatedAt: NOW },
    ];
    const blocks = await listSavedBlocks(SELLER, STORE, fakeDb([store({ status: "archived" })], rows).q);
    expect(blocks).toEqual([{ id: BLOCK, name: "FAQ", kind: "code", updatedAt: NOW, instance: section }]);
  });

  it("read each part's state from the drafts themselves", async () => {
    const header = chromeWithCode("header", tree, CODE, ids());
    const parts = await getStoreParts(SELLER, STORE, fakeDb([store()], [{ header, footer: tree, version: 4 }], [page()]).q);
    expect(parts).toMatchObject({
      header: { state: "code", nodeId: header.componentTree![0]!.children[0]!.id, code: CODE, version: 4 },
      footer: { state: "original", nodeId: null, code: null, version: 4 },
      product_card: { state: "original", nodeId: null, version: null, lists: 0 },
    });
  });
});

describe("version conflicts", () => {
  it("refuse an older chrome version before anything is written", async () => {
    for (const run of [WRITERS.replaceChromeWithCode!, WRITERS.restoreChrome!]) {
      const { q, writes } = fakeDb([store({ chromeVersion: 5 })]);
      expect(await run(q)).toEqual({ success: false, error: "version_conflict" });
      expect(writes).toEqual([]);
    }
  });

  it("refuse a product card that isn't the one the client saw, before anything is written", async () => {
    const withCard = (card: Record<string, unknown>) => {
      const list = { id: "l", type: "productList", props: {}, children: [card] };
      return page({ draftContent: { sections: [{ ...tree, componentTree: [{ id: "r", type: "section", props: {}, children: [list] }] }] } });
    };
    const original = withCard({ id: "c", type: "card", props: {}, children: [] });
    const newer = { source: "<p>newer</p>" };
    const code = withCard({ id: "c", type: "code", props: newer, children: [] });
    const conflict = { success: false, error: "version_conflict" };
    const refused = async (run: (q: Db) => Promise<unknown>, now: Record<string, unknown>) => {
      const { q, writes } = fakeDb([store()], [now]);
      expect(await run(q)).toEqual(conflict);
      expect(writes).toEqual([]);
    };
    // A stale tab saw the original, or older code.
    await refused((q) => replaceProductCard(SELLER, STORE, CODE, null, {}, q), code);
    await refused((q) => replaceProductCard(SELLER, STORE, CODE, cardVersion(CODE), {}, q), code);
    await refused((q) => restoreProductCard(SELLER, STORE, cardVersion(CODE), {}, q), code);
    await refused((q) => restoreProductCard(SELLER, STORE, null, {}, q), code);
    // It saw code, and the original is back.
    await refused((q) => replaceProductCard(SELLER, STORE, CODE, cardVersion(newer), {}, q), original);
    // The card it saw: past the check.
    const { q } = fakeDb([store()], [code]);
    expect(await replaceProductCard(SELLER, STORE, { source: "x".repeat(500 * 1024) }, cardVersion(newer), {}, q)).toEqual({ success: false, error: "code_too_large" });
  });

  it("refuse an older page version in every section change", async () => {
    for (const name of ["addSiteSection", "deleteSiteSection", "moveSiteSection", "setSectionHidden"]) {
      const { q, writes } = fakeDb([store()], [page({ draftVersion: 8 })]);
      expect(await WRITERS[name]!(q), name).toEqual({ success: false, error: "version_conflict" });
      expect(writes).toEqual([]);
    }
  });

  it("tell a block changed elsewhere from one that is gone", async () => {
    expect(await WRITERS.updateSavedBlock!(fakeDb([store()], [], [{ id: BLOCK }]).q)).toEqual({ success: false, error: "version_conflict" });
    expect(await WRITERS.updateSavedBlock!(fakeDb([store()], [], []).q)).toEqual({ success: false, error: "not_found" });
    // A version that isn't a timestamp never reaches the query.
    const { q, writes } = fakeDb([store()], [{ id: BLOCK }]);
    expect(await updateSavedBlock(SELLER, STORE, BLOCK, section, "now()", {}, q)).toEqual({ success: false, error: "version_conflict" });
    expect(writes).toEqual([]);
  });
});

describe("what a service refuses", () => {
  it("a block with no name, too much content, broken code, or over the limit", async () => {
    const save = (input: { name: unknown; instance: unknown }, ...results: unknown[][]) => saveBlock(SELLER, STORE, input, {}, fakeDb([store()], ...results).q);
    expect(await save({ name: " ", instance: section })).toEqual({ success: false, error: "invalid_name" });
    expect(await save({ name: "x", instance: { ...section, props: { a: "x".repeat(MAX_BLOCK_BYTES) } } })).toEqual({ success: false, error: "block_too_large" });
    for (const instance of [null, "x", []]) expect(await save({ name: "x", instance })).toEqual({ success: false, error: "invalid_content" });
    const script = codeSection({ source: "<script>1</script>" }, ids());
    expect(await save({ name: "x", instance: script })).toMatchObject({ success: false, error: "invalid_content", issues: expect.arrayContaining([expect.objectContaining({ detail: "blocked_script" })]) });
    // Liquid that doesn't parse is only found by the server checks.
    expect(await save({ name: "x", instance: codeSection({ source: "{% if %}" }, ids()) })).toMatchObject({ error: "invalid_content" });
    expect(await save({ name: "x", instance: section }, [store()], [{ total: MAX_SAVED_BLOCKS }])).toEqual({ success: false, error: "too_many_blocks" });
  });

  it("going back when the part isn't code, or the card when no list draws one", async () => {
    expect(await WRITERS.restoreChrome!(fakeDb([store()]).q)).toEqual({ success: false, error: "not_code" });
    expect(await WRITERS.restoreProductCard!(fakeDb([store()], [page()]).q)).toEqual({ success: false, error: "not_code" });
    expect(await WRITERS.updateProductCard!(fakeDb([store()], [page()]).q)).toEqual({ success: false, error: "not_code" });
    expect(await WRITERS.replaceProductCard!(fakeDb([store()], [page()]).q)).toEqual({ success: false, error: "no_product_lists" });
  });

  it("a card that would put a page over its code limit, before any page is written", async () => {
    const lists = Array.from({ length: 8 }, (_, i) => ({ id: `l${i}`, type: "productList", props: {}, children: [{ id: `c${i}`, type: "card", props: {}, children: [] }] }));
    const full = page({ draftContent: { sections: [{ ...tree, componentTree: [{ id: "r", type: "section", props: {}, children: lists }] }] } });
    const { q, writes } = fakeDb([store()], [full]);
    expect(await replaceProductCard(SELLER, STORE, { source: "x".repeat(60 * 1024) }, null, {}, q)).toEqual({ success: false, error: "code_too_large" });
    expect(writes).toEqual([]);
  });

  it("a section that isn't on the page, and a page over its section limit", async () => {
    const on = (draftContent: unknown = { sections: [section] }) => fakeDb([store()], [page({ draftContent })]).q;
    expect(await addSiteSection(SELLER, STORE, PAGE, "nope", CODE, 7, {}, on())).toEqual({ success: false, error: "not_found" });
    expect(await deleteSiteSection(SELLER, STORE, PAGE, "nope", 7, {}, on())).toEqual({ success: false, error: "not_found" });
    expect(await moveSiteSection(SELLER, STORE, PAGE, "nope", 1, 7, {}, on())).toEqual({ success: false, error: "not_found" });
    expect(await moveSiteSection(SELLER, STORE, PAGE, section.id, -1, 7, {}, on())).toEqual({ success: false, error: "invalid_content" });
    expect(await setSectionHidden(SELLER, STORE, PAGE, "nope", true, 7, {}, on())).toEqual({ success: false, error: "not_found" });
    const full = { sections: Array.from({ length: 80 }, (_, i) => ({ ...tree, id: `s${i}` })) };
    expect(await addSiteSection(SELLER, STORE, PAGE, null, CODE, 7, {}, on(full))).toEqual({ success: false, error: "too_many_sections" });
  });

  it("a file id that means nothing, without a query", async () => {
    const { q } = fakeDb([store()]);
    for (const id of ["", "header.liquid", "../theme", "block:"]) {
      expect(await saveSiteFile(SELLER, STORE, id, "{}", 1, {}, q)).toEqual({ success: false, error: "not_found" });
      expect(await saveCodeValues(SELLER, STORE, id, { settings: {}, blocks: [] }, 1, {}, q)).toEqual({ success: false, error: "not_found" });
    }
  });
});
