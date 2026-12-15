import { describe, expect, it, vi } from "vitest";
import { LIBRARY_CATEGORIES } from "@workspace/store-sections/render";
import { LIQUID_LIBRARY, libraryCards, type LiquidLibraryCard } from "@workspace/store-sections/liquid-library";
import type { SectionInstance } from "@workspace/store-sections";
import { createEditorStore } from "../state/editor.store";
import { createEditorCommands } from "./editor-commands.lib";
import { STORE_INDUSTRIES } from "./industries.lib";
import {
  INDUSTRY_ENTRIES,
  MAX_RECOMMENDED,
  STARTER_ENTRIES,
  filterLibraryCards,
  groupLibraryCards,
  insertLibraryEntry,
  recommendedCards,
  type EditorLibraryCard,
} from "./liquid-library.lib";

const card = (id: string, category: LiquidLibraryCard["category"], ar: string, en: string): LiquidLibraryCard => ({
  id,
  category,
  name: { ar, en },
  kit: id,
  settings: {},
  thumbnail: `/liquid-library/${id}.webp`,
});

const CARDS = [card("nl", "newsletter", "النشرة البريدية", "Newsletter"), card("h1", "hero", "واجهة مقسومة", "Split hero"), card("h2", "hero", "واجهة كاملة", "Full hero")];

describe("groupLibraryCards", () => {
  it("groups in LIBRARY_CATEGORIES order and keeps library order inside a category", () => {
    const groups = groupLibraryCards(CARDS);
    const order = LIBRARY_CATEGORIES.map((c) => c.id);
    expect(groups.map((g) => g.category.id)).toEqual(["hero", "newsletter"].sort((a, b) => order.indexOf(a as never) - order.indexOf(b as never)));
    expect(groups.find((g) => g.category.id === "hero")!.cards.map((c) => c.id)).toEqual(["h1", "h2"]);
  });

  it("groups every real library card under a known category", () => {
    const cards = libraryCards();
    expect(groupLibraryCards(cards).flatMap((g) => g.cards)).toHaveLength(cards.length);
  });
});

describe("filterLibraryCards", () => {
  it("finds cards by their Arabic or English name, or their category", () => {
    expect(filterLibraryCards(CARDS, "split").map((c) => c.id)).toEqual(["h1"]);
    expect(filterLibraryCards(CARDS, "كاملة").map((c) => c.id)).toEqual(["h2"]);
    expect(filterLibraryCards(CARDS, "newsletter").map((c) => c.id)).toEqual(["nl"]);
    expect(filterLibraryCards(CARDS, "  ")).toHaveLength(3);
    expect(filterLibraryCards(CARDS, "nothing-like-this")).toEqual([]);
  });
});

describe("filterLibraryCards with keywords", () => {
  const withWords = (c: LiquidLibraryCard, keywords: string[]): EditorLibraryCard => ({ ...c, keywords });
  const FAQ = withWords(card("faq", "faq", "أسئلة شائعة", "Classic FAQs"), ["faq", "questions", "الأسئلة الشائعة", "استفسارات"]);
  const HERO = withWords(card("hero", "hero", "واجهة مقسومة", "Split hero"), ["banner", "بانر", "الصورة الرئيسية"]);
  const BARE = card("bare", "newsletter", "النشرة البريدية", "Newsletter");
  const ALL = [FAQ, HERO, BARE];
  const ids = (q: string) => filterLibraryCards(ALL, q).map((c) => c.id);

  it("finds a card by its keywords, in Arabic or English, from the start of a word", () => {
    expect(ids("banner")).toEqual(["hero"]);
    expect(ids("quest")).toEqual(["faq"]);
    expect(ids("BANNER")).toEqual(["hero"]);
  });

  it("folds Arabic letter forms and attached prefixes the way the AI's picks do", () => {
    // ئ → ي, أ → ا, ة → ه: the everyday spelling finds the keyword.
    expect(ids("اسيله")).toEqual(["faq"]);
    // A typed ال (or لل, وال …) matches a keyword written without it, and the other way round.
    expect(ids("الاستفسارات")).toEqual(["faq"]);
    expect(ids("للاستفسارات")).toEqual(["faq"]);
    expect(ids("صوره")).toEqual(["hero"]);
    expect(ids("النشره")).toEqual(["bare"]);
    expect(ids("نشرة")).toEqual(["bare"]);
  });

  it("needs every word, and matches none for nonsense or the middle of a word", () => {
    expect(ids("split banner")).toEqual(["hero"]);
    expect(ids("split questions")).toEqual([]);
    expect(ids("anner")).toEqual([]);
    expect(ids("zzzz")).toEqual([]);
  });

  it("finds real entries by their keywords", () => {
    // Real cards with their keywords, as the dashboard sends them.
    const real = libraryCards().map((c) => withWords(c, LIQUID_LIBRARY.find((e) => e.id === c.id)!.keywords as string[]));
    expect(filterLibraryCards(real, "الأسئلة").every((c) => c.category === "faq" || c.category === "payment")).toBe(true);
    expect(filterLibraryCards(real, "الأسئلة").length).toBeGreaterThan(3);
    expect(filterLibraryCards(real, "واتساب").length).toBeGreaterThan(0);
  });
});

describe("recommendedCards", () => {
  const cards = libraryCards();
  const ids = new Set(cards.map((c) => c.id));

  it("every recommended id is a real library entry, and every industry is a real one", () => {
    for (const id of STARTER_ENTRIES) expect(ids.has(id), id).toBe(true);
    for (const [industry, list] of Object.entries(INDUSTRY_ENTRIES)) {
      expect(STORE_INDUSTRIES.some((i) => i.id === industry), industry).toBe(true);
      for (const id of list) expect(ids.has(id), `${industry}: ${id}`).toBe(true);
    }
    // Every industry has its own picks.
    for (const industry of STORE_INDUSTRIES) expect(INDUSTRY_ENTRIES[industry.id]?.length, industry.id).toBeGreaterThanOrEqual(MAX_RECOMMENDED);
  });

  it("picks the industry's entries first, at most six, one per category", () => {
    for (const industry of STORE_INDUSTRIES) {
      const { cards: picked, industryMatched } = recommendedCards(cards, { industry: industry.id });
      expect(industryMatched).toBe(true);
      expect(picked.length).toBe(MAX_RECOMMENDED);
      expect(picked.map((c) => c.id)).toEqual(INDUSTRY_ENTRIES[industry.id]!.filter((id, i, list) => list.findIndex((other) => cards.find((c) => c.id === other)!.category === cards.find((c) => c.id === id)!.category) === i).slice(0, MAX_RECOMMENDED));
      expect(new Set(picked.map((c) => c.category)).size).toBe(picked.length);
    }
    expect(recommendedCards(cards, { industry: "electronics" }).cards[3]!.id).toBe("finder-matrix");
  });

  it("falls back to the starter set without an industry, or with an unknown one", () => {
    for (const industry of [undefined, null, "", "spaceships"]) {
      const result = recommendedCards(cards, { industry });
      expect(result.industryMatched).toBe(false);
      expect(result.cards.map((c) => c.id)).toEqual([...STARTER_ENTRIES]);
    }
  });

  it("skips kinds the page already has from the library, and tops up from the starters", () => {
    const pageSections = [{ source: "liquid:hero-banner@12345678" }, { source: "liquid:faq-cards@12345678" }, { source: undefined }, { source: "liquid:gone-entry@12345678" }];
    const picked = recommendedCards(cards, { industry: "health", pageSections }).cards;
    expect(picked.some((c) => c.category === "hero" || c.category === "faq")).toBe(false);
    expect(picked.length).toBe(MAX_RECOMMENDED);
    // A full page: nothing left to suggest is fine.
    const everything = [...new Set(cards.map((c) => c.category))].map((category) => ({ source: `liquid:${cards.find((c) => c.category === category)!.id}@12345678` }));
    expect(recommendedCards(cards, { industry: "health", pageSections: everything }).cards).toEqual([]);
  });

  it("returns only cards the host sent", () => {
    const some = cards.filter((c) => c.id !== "products-grid");
    expect(recommendedCards(some, {}).cards.map((c) => c.id)).not.toContain("products-grid");
  });
});

describe("insertLibraryEntry", () => {
  const section = { id: "s1", sectionId: "custom-section", props: {} } as SectionInstance;

  it("builds the entry on the host, then inserts it where it was dropped", async () => {
    const build = vi.fn(async () => ({ success: true as const, data: { section } }));
    const insert = vi.fn(() => true);
    expect(await insertLibraryEntry(build, insert, "hero-full", { pageId: "p1", index: 2 })).toEqual({ ok: true });
    expect(build).toHaveBeenCalledWith("hero-full");
    expect(insert).toHaveBeenCalledWith(section, { pageId: "p1", index: 2 });
  });

  it("passes the host's error on and inserts nothing", async () => {
    const insert = vi.fn(() => true);
    expect(await insertLibraryEntry(async () => ({ success: false, error: "notFound" }), insert, "x")).toEqual({ ok: false, error: "notFound" });
    expect(await insertLibraryEntry(async () => Promise.reject(new Error("network")), insert, "x")).toEqual({ ok: false, error: "generic" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("puts the section at the canvas \"+\" index on the real editor (quick insert), else after the selection", async () => {
    const page = (ids: string[]) => ({ id: "p1", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: ids.map((id) => ({ ...section, id })) }, version: 1 });
    const store = createEditorStore({
      pages: [page(["a", "b", "c"])],
      header: null,
      footer: null,
      designSystem: { colors: {}, typography: {}, spacing: {} },
      designVersion: 1,
      chromeVersion: 1,
      defaultLocale: "en",
    } as Parameters<typeof createEditorStore>[0]);
    const commands = createEditorCommands(store);
    const build = async () => ({ success: true as const, data: { section: { ...section, id: "new" } } });
    const order = () => store.getState().pages[0]!.content.sections.map((s) => s.id);
    expect(await insertLibraryEntry(build, commands.addLibrarySection, "x", { pageId: "p1", index: 1 })).toEqual({ ok: true });
    expect(order()).toHaveLength(4);
    expect(order()[0]).toBe("a");
    expect(order()[2]).toBe("b");
    const placed = order()[1]!;
    expect(placed).not.toBe("new"); // copied with fresh ids
    expect(store.getState().selection).toMatchObject({ target: "page", sectionId: placed });
    // No index: right after the selected section.
    store.getState().select({ target: "page", sectionId: "b" });
    await insertLibraryEntry(build, commands.addLibrarySection, "x");
    const after = store.getState().selection as { sectionId: string };
    expect(order().indexOf(after.sectionId)).toBe(order().indexOf("b") + 1);
  });

  it("says when the built section no longer fits the page", async () => {
    expect(await insertLibraryEntry(async () => ({ success: true, data: { section } }), () => false, "x")).toEqual({ ok: false, error: "notPlaced" });
  });
});
