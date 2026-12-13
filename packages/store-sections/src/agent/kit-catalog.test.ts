import { describe, expect, it } from "vitest";
import { prepareCodePreview } from "../code/preview-code.server";
import { KIT_CATALOG, kitFile, kitPromptLine, MAX_KIT_CANDIDATES, normalizeKitText, pickKitCandidates } from "./kit-catalog";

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

  it("picks the FAQ for an English or an Egyptian Arabic request", () => {
    expect(ids("add a FAQ")[0]).toBe("faq");
    expect(ids("ضيف أسئلة شائعة")[0]).toBe("faq");
    expect(ids("عايز قسم للاسئلة الشايعة")).toContain("faq");
  });

  it("picks none for a message that names no kit section", () => {
    expect(ids("make the title red")).toEqual([]);
    expect(ids("خلي العنوان أحمر وأكبر شوية")).toEqual([]);
    expect(ids("")).toEqual([]);
  });

  it("picks at most 3, best match first, in a stable order", () => {
    expect(ids("add a hero banner")).toEqual(["hero-split", "hero-full", "hero-editorial"]);
    expect(ids("a full width hero")[0]).toBe("hero-full");
    expect(ids("product slider")[0]).toBe("products-rail");
    expect(ids("سلايدر للتصنيفات")[0]).toBe("collection-rail");
    expect(ids("hero, products, categories, faq, contact, newsletter, story").length).toBeLessThanOrEqual(MAX_KIT_CANDIDATES);
    expect(pickKitCandidates("add a hero", 10)).toHaveLength(3);
    expect(ids("add a hero banner")).toEqual(ids("add a hero banner"));
  });

  it("matches whole-word starts, with Arabic prefixes, not inside other words", () => {
    expect(ids("تواصل معنا")).toContain("contact");
    expect(ids("صفحة للتواصل")).toContain("contact");
    expect(ids("our story")).toContain("story");
    // "story" never matches "history"; "عناية" (care) is no "about" request.
    expect(ids("history of skincare")).toEqual([]);
    expect(ids("منتجات العناية بالبشرة")).not.toContain("about");
  });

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
