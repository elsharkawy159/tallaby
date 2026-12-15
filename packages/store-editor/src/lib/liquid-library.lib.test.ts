import { describe, expect, it, vi } from "vitest";
import { LIBRARY_CATEGORIES } from "@workspace/store-sections/render";
import { libraryCards, type LiquidLibraryCard } from "@workspace/store-sections/liquid-library";
import type { SectionInstance } from "@workspace/store-sections";
import { filterLibraryCards, groupLibraryCards, insertLibraryEntry } from "./liquid-library.lib";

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

  it("says when the built section no longer fits the page", async () => {
    expect(await insertLibraryEntry(async () => ({ success: true, data: { section } }), () => false, "x")).toEqual({ ok: false, error: "notPlaced" });
  });
});
