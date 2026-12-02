import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "@workspace/store-sections";
import { convertHtmlPage } from "@workspace/store-sections/code-import";
import { codeNodeFromFile } from "@workspace/store-sections/code-server";
import { joinSectionFile } from "@workspace/store-sections/code-file";
import { instanceFromBlock } from "@workspace/lib/store-sites/blocks";
import { pageFileId } from "@workspace/lib/store-sites/site-files";
import type { CodeImportSection } from "../adapter.types";
import { importedSections } from "../blocks/imported-sections.lib";
import { cardFromGrid, partCandidates } from "../blocks/paste-code.lib";
import { ABOUT, HOME, fakeHost } from "../ide/fake-host.test-utils";
import { createIdeStore } from "../ide/ide.store";
import { starterPart } from "../ide/starters.lib";
import { draftWithValues, readValues } from "../ide/values.lib";
import { idOfSection, isFirstUse, outlineOf, pageOrder, partRows, roomOn, rowActions, sectionRows, writtenIn } from "./ui-blocks.lib";

const PROMO = pageFileId(HOME, "s-promo");
let n = 0;
const id = () => `x-${++n}`;

function setup() {
  const { host, adapter } = fakeHost();
  const ide = createIdeStore({ site: host.site(), adapter });
  const page = (pageId = HOME) => ide.getState().site.draft.pages.find((p) => p.id === pageId)!;
  const ids = (pageId = HOME) => host.draft.pages.find((p) => p.id === pageId)!.content.sections.map((s) => s.id);
  const writes = () => host.calls.filter((c) => c !== "load");
  const title = (text: string) => ide.editValues(PROMO, (v) => ({ ...v, settings: { ...(v.settings as object), title: { ar: text, en: "Sale" } } }));
  const stored = () => (readValues(host.draft, PROMO)!.settings as { title: { ar: string } }).title.ar;
  return { host, adapter, ide, page, ids, writes, title, stored };
}
const part = (key: string) => ({ nodeId: `n-${key}`, props: { apiVersion: 1, source: `<p>${key}</p>`, schema: { name: key, settings: [] }, settings: {}, blocks: [] } });

describe("sections", () => {
  it("puts many pasted sections on the page in one save, and takes them all out in one undo", async () => {
    const { ide, ids, writes } = setup();
    const before = ids();
    const sections = importedSections([part("a"), part("b"), part("c")], [], id, id);
    const outcome = await ide.actions.putSections(HOME, sections, { index: 1 });
    expect(ids()).toEqual([before[0], ...sections.map((s) => s.id), ...before.slice(1)]);
    expect(writes()).toEqual(["savePage"]);
    expect(await (outcome as { undo: () => Promise<unknown> }).undo()).toEqual({ ok: true });
    expect(ids()).toEqual(before);
    expect(writes()).toEqual(["savePage", "savePage"]);
  });

  it("replaces one section with several, and the undo brings it back in its place, whatever was added since", async () => {
    const { ide, ids, host } = setup();
    const before = ids();
    const sections = importedSections([part("a"), part("b")], [], id, id);
    const outcome = await ide.actions.putSections(HOME, sections, { replaces: before[1]! });
    expect(ids()).toEqual([before[0], ...sections.map((s) => s.id), ...before.slice(2)]);
    const other = importedSections([part("z")], [], id, id)[0]!;
    await ide.actions.putSections(HOME, [other], { index: 0 });
    await (outcome as { undo: () => Promise<unknown> }).undo();
    expect(ids()).toEqual([other.id, ...before]);
    expect(host.draft.pages[0]!.content.sections[2]).toBeDefined();
  });

  it("goes last without a place, and refuses a full page or a section that is gone without writing", async () => {
    const { ide, ids, writes } = setup();
    const [one] = importedSections([part("a")], [], id, id);
    await ide.actions.putSections(ABOUT, [one!], { index: null });
    expect(ids(ABOUT)).toEqual([one!.id]);
    expect(await ide.actions.putSections(ABOUT, importedSections(Array.from({ length: 80 }, (_, i) => part(`p${i}`)), [], id, id), { index: null })).toEqual({ ok: false, error: "tooManySections" });
    expect(await ide.actions.putSections(HOME, [one!], { replaces: "gone" })).toEqual({ ok: false, error: "notFound" });
    expect(writes()).toEqual(["savePage"]);
  });

  it("moves a section to any place", async () => {
    const { ide, ids } = setup();
    const before = ids();
    await ide.actions.moveTo({ pageId: HOME, sectionId: before[0]! }, 3);
    expect(ids()).toEqual([...before.slice(1, 4), before[0], ...before.slice(4)]);
    await ide.actions.moveTo({ pageId: HOME, sectionId: before[0]! }, 0);
    expect(ids()).toEqual(before);
  });

  it("saves a section to My Blocks and adds a copy with new ids", async () => {
    const { ide, ids, page } = setup();
    expect(await ide.actions.saveBlock({ pageId: HOME, sectionId: "s-promo", index: 0, count: 1 }, "Offer")).toEqual({ ok: true });
    const block = ide.getState().site.draft.blocks[0]!;
    expect(block.name).toBe("Offer");
    const copy = instanceFromBlock(block, id);
    await ide.actions.putSections(ABOUT, [copy], { index: null });
    expect(ids(ABOUT)).toEqual([copy.id]);
    expect(page(ABOUT).content.sections[0]!.componentTree![0]!.id).not.toBe(block.instance.componentTree![0]!.id);
  });

  it("keeps the preview's element id unless the store has it", () => {
    const [first] = importedSections([part("a")], [], id, id);
    expect(first!.componentTree![0]!.children[0]!.id).toBe("n-a");
    const [again, twin] = importedSections([part("a"), part("a")], [null, first!], id, id);
    const codeIds = [again!, twin!].map((s) => s.componentTree![0]!.children[0]!.id);
    expect(new Set(["n-a", ...codeIds]).size).toBe(3);
  });
});

describe("the fields of code", () => {
  it("shows a change at once, saves only the values and follows with the store", async () => {
    const { host, ide, title, stored, writes } = setup();
    const source = host.fileText(PROMO);
    title("جديد");
    const { site, values } = ide.getState();
    expect(ide.hasUnsaved()).toBe(true);
    expect(readValues(draftWithValues(site.draft, values, id), PROMO)!.settings).toMatchObject({ title: { ar: "جديد" } });
    expect(stored()).toBe("تخفيضات الصيف");
    expect(await ide.saveAllValues()).toEqual({ ok: true });
    expect(stored()).toBe("جديد");
    expect(host.fileText(PROMO)).toBe(source);
    expect(writes()).toEqual([`values ${PROMO}`]);
    expect(ide.hasUnsaved()).toBe(false);
    expect(ide.getState().site.versions).toEqual(host.site().versions);
  });

  it("saves what was typed while a save was running too", async () => {
    const { ide, title, stored } = setup();
    title("أول");
    const saving = ide.saveAllValues();
    title("ثان");
    expect(await saving).toEqual({ ok: true });
    expect(stored()).toBe("ثان");
    expect(ide.getState().values).toEqual({});
  });

  it("is no conflict when something else of the page changed", async () => {
    const { host, ide, title, stored } = setup();
    title("جديد");
    host.editPage(HOME, (c) => ({ ...c, sections: c.sections.slice(1) }));
    expect(await ide.saveAllValues()).toEqual({ ok: true });
    expect(stored()).toBe("جديد");
  });

  const elsewhere = async () => {
    const all = setup();
    all.title("هنا");
    const other = createIdeStore({ site: all.host.site(), adapter: all.adapter });
    other.editValues(PROMO, (v) => ({ ...v, settings: { title: { ar: "هناك", en: "There" } } }));
    await other.saveAllValues();
    expect(await all.ide.saveAllValues()).toEqual({ ok: false, reason: "conflict" });
    expect(all.ide.getState().values[PROMO]!.conflict).toBe("changed");
    expect(all.stored()).toBe("هناك");
    return all;
  };
  it("asks when the same fields changed elsewhere: the newest", async () => {
    const { ide, stored } = await elsewhere();
    await ide.resolveValues(PROMO, "theirs");
    expect(ide.getState().values).toEqual({});
    expect(readValues(ide.getState().site.draft, PROMO)!.settings).toMatchObject({ title: { ar: "هناك" } });
    expect(stored()).toBe("هناك");
  });
  it("asks when the same fields changed elsewhere: mine", async () => {
    const { ide, stored } = await elsewhere();
    expect(await ide.resolveValues(PROMO, "mine")).toEqual({ ok: true });
    expect(stored()).toBe("هنا");
  });
  it("notices it in the background check, and a section that was deleted", async () => {
    const { host, ide, title } = setup();
    title("هنا");
    host.editPage(HOME, (c) => ({ ...c, sections: c.sections.filter((s) => s.id !== "s-promo") }));
    await ide.check();
    expect(ide.getState().values[PROMO]!.conflict).toBe("gone");
    await ide.resolveValues(PROMO, "mine");
    expect(ide.getState().values).toEqual({});
  });
  it("keeps the text after a failed save", async () => {
    const { adapter, ide, title } = setup();
    title("هنا");
    adapter.saveValues = () => Promise.reject(new Error("offline"));
    expect(await ide.saveAllValues()).toEqual({ ok: false, reason: "error", error: "generic" });
    expect(ide.hasUnsaved()).toBe(true);
  });
  it("saves the header's and the product card's fields over their own versions", async () => {
    const { host, ide } = setup();
    await ide.actions.replacePart("header", starterPart("header", { translated: true }));
    expect(readValues(host.draft, "header")!.settings).toEqual({ language_link: true });
    ide.editValues("header", (v) => ({ ...v, settings: { language_link: false } }));
    expect(await ide.saveAllValues()).toEqual({ ok: true });
    expect(readValues(host.draft, "header")!.settings).toEqual({ language_link: false });
    expect(starterPart("header").settings).toEqual({});
    expect(starterPart("footer", { translated: true }).settings).toEqual({});
  });
});

describe("what the lists show", () => {
  it("names rows, says which are code, and offers what each can do", () => {
    const { page, ide } = setup();
    const rows = sectionRows(ide.getState().site.draft, page(), "ar");
    const promo = rows.at(-1)!;
    expect(promo).toMatchObject({ id: PROMO, kind: "code", editable: true, hidden: false, fixed: false, name: "Summer offer" });
    expect(rows.every((row) => row.name.length > 0)).toBe(true);
    expect(rowActions(promo)).toEqual(["edit", "replace", "duplicate", "rename", "saveBlock", "moveUp", "editCode", "delete"]);
    expect(rowActions(rows[0]!)).toEqual(["dragDrop", "replace", "duplicate", "rename", "saveBlock", "moveDown", "delete"]);
  });
  it("keeps the product itself on the product page", () => {
    const { ide, page } = setup();
    const { draft } = ide.getState().site;
    const buyBox = { id: "s-product", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [{ id: "b", type: "productBuyBox", props: {}, children: [] }] }] } as unknown as SectionInstance;
    const product = { ...page(ABOUT), slug: "product", content: { sections: [buyBox] } };
    const [row] = sectionRows({ ...draft, pages: [product] }, product, "en");
    expect(row).toMatchObject({ fixed: true });
    expect(rowActions(row!)).toEqual(["dragDrop", "rename"]);
  });
  it("opens with Home, then the product page", () => {
    const pages = [{ slug: "about", isHome: false }, { slug: "product", isHome: false }, { slug: "", isHome: true }];
    expect(pageOrder(pages).map((p) => p.slug)).toEqual(["", "product", "about"]);
  });
  it("starts with the steps only while nothing is code", () => {
    const { ide } = setup();
    const { draft } = ide.getState().site;
    expect(isFirstUse(draft)).toBe(false);
    const plain = { ...draft, blocks: [], pages: draft.pages.map((p) => ({ ...p, content: { sections: p.content.sections.filter((s) => s.id !== "s-promo") } })) };
    expect(isFirstUse(plain)).toBe(true);
    expect(partRows(plain)).toEqual(["header", "footer", "card"].map((key) => ({ part: key, state: "original", editable: false })));
  });
  it("counts the room left, without the section that is replaced", () => {
    const { ide, page } = setup();
    const { draft } = ide.getState().site;
    expect(roomOn(draft, page(), "s-promo").sections).toBe(roomOn(draft, page()).sections + 1);
    expect(roomOn(draft, page(), "s-promo").codeBytes).toBeGreaterThan(roomOn(draft, page()).codeBytes);
  });
  it("finds the row of a pressed section, and what to outline for a row", () => {
    globalThis.CSS ??= { escape: (v: string) => v } as never;
    const { ide, page } = setup();
    const { draft } = ide.getState().site;
    expect(idOfSection(draft, page(), draft.header!.id)).toBe("header");
    expect(idOfSection(draft, page(), "s-promo")).toBe(PROMO);
    expect(idOfSection(draft, page(), "x")).toBeNull();
    expect(outlineOf(draft, page(), PROMO)).toEqual(['[data-section-id="s-promo"]']);
    expect(outlineOf(draft, page(ABOUT), PROMO)).toEqual([]);
    expect(outlineOf(draft, page(), "card").length).toBeGreaterThan(0);
  });
  it("opens fields in the language their text is in", () => {
    const node = (settings: object) => ({ id: "c", type: "code", children: [], props: { schema: { settings: [{ type: "text", id: "t" }, { type: "url", id: "u" }] }, settings } }) as unknown as ComponentNode;
    expect(writtenIn(node({ t: { ar: "", en: "Hi" } }), "ar", ["ar", "en"])).toBe("en");
    expect(writtenIn(node({ t: { ar: "أهلا", en: "Hi" } }), "ar", ["ar", "en"])).toBe("ar");
    expect(writtenIn(node({ t: { ar: "", en: "Hi" } }), "ar", ["ar"])).toBe("ar");
    expect(writtenIn(node({ u: "/x" }), "ar", ["ar", "en"])).toBe("ar");
  });
});

describe("a store part from pasted code (the real converter)", () => {
  const fixture = (name: string) => readFileSync(new URL(`../../../store-sections/src/code/import/__fixtures__/${name}`, import.meta.url), "utf8");
  const convert = async (html: string) => {
    const result = await convertHtmlPage(html, { productIds: ["p1", "p2"], useStoreProducts: true });
    if (!result.ok) throw new Error(result.code);
    return result.sections as unknown as CodeImportSection[];
  };

  it("takes the page's own header and footer", async () => {
    const sections = await convert(fixture("tailwind-landing.html"));
    expect(partCandidates(sections, "header").map((s) => s.kind)).toEqual(["header"]);
    expect(partCandidates(sections, "footer").map((s) => s.kind)).toEqual(["footer"]);
    expect(partCandidates(sections.filter((s) => s.kind === "section"), "header")).toEqual([]);
  });

  it("takes one piece on its own as the part, whatever its tag", async () => {
    const sections = await convert('<div class="bar"><a href="/">Glow</a> <a href="/products">Shop</a></div>');
    expect(partCandidates(sections, "header")).toHaveLength(1);
  });

  it("makes the product card of a grid, reading the product's own fields and passing the server's checks", async () => {
    const sections = await convert(fixture("shop-grid.html"));
    const [grid, ...others] = partCandidates(sections, "card");
    expect(others).toEqual([]);
    const card = cardFromGrid(grid!.props)!;
    expect(card.source).toMatch(/\{\{ product\.title \}\}/);
    expect(card.source).toMatch(/data-tl-product="\{\{ product\.id \}\}"/);
    expect(card.source).not.toMatch(/\{% for product|Best sellers|Classic White Tee|section\./);
    expect(codeNodeFromFile(joinSectionFile(card as never), {}).issues).toEqual([]);
  });

  it("offers no card from a page without a grid, so one product's card is never shown for all", async () => {
    const sections = await convert('<div class="card"><img src="https://x.co/a.jpg"><h3>Oil</h3><p>EGP 300</p></div>');
    expect(partCandidates(sections, "card")).toEqual([]);
  });
});
