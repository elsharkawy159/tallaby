import { describe, expect, it } from "vitest";
import { prepareCodePreview } from "../code/preview-code.server";
import { LIQUID_LIBRARY } from "../templates/kit/library";
import { KIT_CATALOG, kitFile, kitPromptLine, libraryAddition, libraryPromptLine, MAX_KIT_CANDIDATES, normalizeKitText, pickKitCandidates } from "./kit-catalog";

const ids = (message: string) => pickKitCandidates(message).map((e) => e.id);

describe("kit catalog", () => {
  it("lists the kit's body sections once each, never the header or footer", () => {
    expect(KIT_CATALOG.map((e) => e.id)).toEqual([
      "hero-split", "hero-full", "hero-editorial", "collection-grid", "collection-rail", "products-grid", "products-rail",
      "story", "promises", "steps", "newsletter", "faq", "about", "contact",
    ]);
    for (const entry of KIT_CATALOG) {
      expect(entry.purpose.ar.trim()).not.toBe("");
      expect(entry.purpose.en.trim()).not.toBe("");
      expect(entry.keywords.some((k) => /[؀-ۿ]/.test(k))).toBe(true);
      expect(entry.keywords.some((k) => /[a-z]/.test(k))).toBe(true);
    }
  });

  it("every entry composes without errors and passes the server code checks", () => {
    for (const entry of KIT_CATALOG) {
      const file = kitFile(entry.id);
      expect(file).toContain("{% schema %}");
      const prepared = prepareCodePreview({ nodeId: "kit", file, settings: {}, blocks: [] });
      expect(prepared.issues, entry.id).toEqual([]);
    }
  });

  it("kit catalog candidates come from LIQUID_LIBRARY, at most 3", () => {
    const library = new Set(LIQUID_LIBRARY.map((e) => e.id));
    for (const message of ["add a hero banner", "product slider", "سلايدر للتصنيفات", "hero, products, categories, story, newsletter, steps"]) {
      const picked = pickKitCandidates(message);
      expect(picked.length, message).toBeGreaterThan(0);
      expect(picked.length).toBeLessThanOrEqual(MAX_KIT_CANDIDATES);
      for (const entry of picked) expect(library.has(entry.id)).toBe(true);
    }
    expect(pickKitCandidates("add a hero", 10)).toHaveLength(3);
  });

  it("picks none for a message that names no ready section", () => {
    expect(ids("make the title red")).toEqual([]);
    expect(ids("خلي العنوان أحمر وأكبر شوية")).toEqual([]);
    expect(ids("")).toEqual([]);
  });

  it("picks the best match first, in a stable library order", () => {
    // Either steps section is a right answer (the features category added features-steps, F-146f).
    expect(["steps", "features-steps"]).toContain(ids("ضيف خطوات طريقة الطلب")[0]);
    // The category rail entries (F-146f): the circles come first.
    expect(ids("سلايدر للتصنيفات")[0]).toBe("categories-circles");
    expect(ids("add a hero banner")).toEqual(ids("add a hero banner"));
    // Every entry is found by its own words.
    for (const entry of LIQUID_LIBRARY) {
      const message = entry.keywords.join(", ");
      const best = pickKitCandidates(message)[0];
      expect(best, entry.id).toBeDefined();
    }
  });

  it("matches whole-word starts, with Arabic prefixes, not inside other words", () => {
    expect(ids("اشترك في النشرة")).toContain("newsletter-classic");
    expect(ids("قسم للنشرة البريدية")).toContain("newsletter-classic");
    expect(ids("our story")).toContain("story-media-start");
    // "story" never matches "history".
    expect(ids("history of skincare")).toEqual([]);
  });

  it("every entry's prompt line is short (id, name, setting ids, block types), and its addition is a valid file with its source tag", () => {
    expect(libraryPromptLine(LIQUID_LIBRARY.find((e) => e.id === "steps")!)).toMatch(/^- steps — Numbered steps \| settings: [^|]*heading/);
    for (const entry of LIQUID_LIBRARY) {
      expect(libraryPromptLine(entry).length, entry.id).toBeLessThanOrEqual(320);
      // The shared style settings are named once in the prompt (SECTION_STYLE_PROMPT), not on each line.
      expect(libraryPromptLine(entry), entry.id).not.toMatch(/section_(tone|space|width)/);
      const added = libraryAddition(entry.id, { defaultLocale: "ar" })!;
      expect(added.source, entry.id).toMatch(new RegExp(`^liquid:${entry.id}@[0-9a-f]{8}$`));
      expect(prepareCodePreview({ nodeId: "lib", file: added.file, settings: added.settings, blocks: added.blocks }).issues, entry.id).toEqual([]);
    }
    expect(libraryAddition("nope", { defaultLocale: "ar" })).toBeNull();
  }, 60_000); // composes every library entry (~258): slow under parallel load

  it("folds Arabic letter forms", () => {
    // ئ folds to ي, so the everyday spelling "الشايعة" matches too.
    expect(normalizeKitText("أسئلة  شائعة")).toBe(normalizeKitText("اسيله شايعه"));
    expect(normalizeKitText("إِزّاي")).toBe("ازاي");
  });

  it("a prompt line is short: id, purpose, setting ids and block types", () => {
    const faq = KIT_CATALOG.find((e) => e.id === "faq")!;
    const line = kitPromptLine(faq);
    expect(line).toMatch(/^- faq — FAQ: /);
    expect(line).toContain("settings: heading, line");
    expect(line).toContain("blocks: question (question, answer)");
    for (const entry of KIT_CATALOG) expect(kitPromptLine(entry).length).toBeLessThanOrEqual(320);
  });
});
