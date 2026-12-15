import { describe, expect, it } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import { getLibraryEntry, libraryCards, libraryEntryInstance, type LiquidLibraryCard } from "@workspace/store-sections/liquid-library";
import { parseLiquidSource } from "@workspace/store-sections/liquid-source";
import { canSwitchLook, lookOptions, switchLook } from "./switch-look.lib";

const CARDS = libraryCards();
const card = (id: string) => CARDS.find((c) => c.id === id)!;
const insert = (id: string): SectionInstance => libraryEntryInstance(getLibraryEntry(id)!, { id: "sec-1", defaultLocale: "ar" });
type CodeProps = { source: string; settings: Record<string, unknown>; blocks: { id: string; type: string; settings: Record<string, unknown> }[] };
const codeOf = (section: SectionInstance) => section.componentTree![0]!.children[0]!.props as CodeProps;

/** The section with its code props changed (a seller's edit). */
function edit(section: SectionInstance, update: (props: CodeProps) => CodeProps): SectionInstance {
  const root = section.componentTree![0]!;
  const code = root.children[0]!;
  return { ...section, componentTree: [{ ...root, children: [{ ...code, props: update(code.props as CodeProps) as never }] }] };
}

describe("canSwitchLook", () => {
  it("is true for a fresh library section, after a settings or blocks change too", () => {
    const section = insert("hero-split");
    expect(canSwitchLook(section)).toBe(true);
    expect(canSwitchLook(edit(section, (p) => ({ ...p, settings: { ...p.settings, heading: { ar: "مرحبا", en: "Hi" } } })))).toBe(true);
  });

  it("canSwitchLook is false after the code was edited", () => {
    const section = insert("hero-split");
    expect(canSwitchLook(edit(section, (p) => ({ ...p, source: `${p.source}\n<p>mine</p>` })))).toBe(false);
  });

  it("is false for a section without a library source tag", () => {
    expect(canSwitchLook({ ...insert("hero-split"), source: undefined })).toBe(false);
    expect(canSwitchLook({ ...insert("hero-split"), source: "hero-split@3" })).toBe(false);
  });
});

describe("lookOptions", () => {
  it("lists the other entries of the same kit section, never the current one", () => {
    const options = lookOptions(insert("hero-split"), CARDS);
    expect(options.length).toBeGreaterThan(0);
    for (const option of options) expect(option.kit).toBe("hero-split");
    expect(options.map((o) => o.id)).not.toContain("hero-split");
    expect(options.map((o) => o.id)).toContain("hero-halves");
  });

  it("is empty for an unknown entry", () => {
    expect(lookOptions({ ...insert("hero-split"), source: "liquid:nope@00000000" }, CARDS)).toEqual([]);
  });
});

describe("switchLook", () => {
  it("switchLook keeps the seller's texts and blocks and changes only preset keys", () => {
    const heading = { ar: "عنواني", en: "My heading" };
    const section = edit(insert("hero-split"), (p) => ({
      ...p,
      settings: { ...p.settings, heading, image: "https://cdn.example.com/mine.jpg", link: "/mine" },
      blocks: [{ id: "highlight-1", type: "highlight", settings: { value: { ar: "قطن", en: "Cotton" } } }],
    }));
    const next = switchLook(section, card("hero-halves"), CARDS);
    const before = codeOf(section);
    const after = codeOf(next);
    // The seller's text, photo and link stay.
    expect(after.settings.heading).toEqual(heading);
    expect(after.settings.image).toBe("https://cdn.example.com/mine.jpg");
    expect(after.settings.link).toBe("/mine");
    // Every block stays.
    expect(after.blocks).toEqual(before.blocks);
    // The look's own layout and style keys are the new preset's.
    expect(after.settings.frame).toBe("panel");
    expect(after.settings.tone).toBe("brand");
    expect(after.settings.eyebrow_style).toBe("badge");
    // Nothing else changes: id, code, shell, the hash; only the entry id in source.
    expect(next.id).toBe(section.id);
    expect(next.props).toBe(section.props);
    expect(after.source).toBe(before.source);
    expect(parseLiquidSource(next.source)).toEqual({ entryId: "hero-halves", hash: parseLiquidSource(section.source)!.hash });
    expect(canSwitchLook(next)).toBe(true);
    // The original is untouched.
    expect(codeOf(section).settings.frame).toBe("bleed");
  });

  it("drops a layout key the old look set and the new one leaves at its default", () => {
    const from = insert("hero-split");
    expect(codeOf(from).settings.frame).toBe("bleed");
    const to: LiquidLibraryCard = { ...card("hero-halves"), id: "hero-plain", settings: { tone: "brand" } };
    const after = codeOf(switchLook(from, to, [...CARDS, to])).settings;
    expect(after).not.toHaveProperty("frame");
    expect(after.tone).toBe("brand");
    // Not a look setting: the old preset's text stays.
    expect(after.heading).toEqual(codeOf(from).settings.heading);
  });

  it("returns the section unchanged for a card of another kit section", () => {
    const section = insert("hero-split");
    expect(switchLook(section, card("story-media-start"), CARDS)).toBe(section);
  });
});
