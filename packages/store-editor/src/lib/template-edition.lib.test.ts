import { describe, expect, it } from "vitest";
import { cardEdition, templatePreviewPageUrl } from "./template-edition.lib";

describe("cardEdition", () => {
  const tpl = { editions: [{ id: "tshirts" }] };
  it("uses the niche tab's edition only when the template has it", () => {
    expect(cardEdition(tpl, "tshirts")).toBe("tshirts");
    expect(cardEdition(tpl, "dresses")).toBeNull();
    expect(cardEdition({}, "tshirts")).toBeNull();
    expect(cardEdition(tpl, null)).toBeNull();
  });
  it("keeps a niche card's own edition when no tab or store niche the template offers applies", () => {
    expect(cardEdition(tpl, null, { niche: "bags", name: { ar: "", en: "" }, edition: "bags" })).toBe("bags");
    expect(cardEdition(tpl, "dresses", { niche: "bags", name: { ar: "", en: "" }, edition: null })).toBeNull();
  });

  describe("the store's own niche (owner, 2026-12-08; F-139)", () => {
    const kasr = { editions: [{ id: "tshirts" }, { id: "dresses" }] };
    const card = { niche: "bags", name: { ar: "", en: "" }, edition: "bags" };

    it("is the default edition when the template offers it", () => {
      expect(cardEdition(kasr, null, null, "tshirts")).toBe("tshirts");
      expect(cardEdition(kasr, null, card, "tshirts")).toBe("tshirts");
    });
    it("loses to the niche tab the seller picked", () => {
      expect(cardEdition(kasr, "dresses", null, "tshirts")).toBe("dresses");
      expect(cardEdition(kasr, "dresses", card, "tshirts")).toBe("dresses");
    });
    it("is skipped when the template does not offer it", () => {
      expect(cardEdition(kasr, null, null, "mobiles")).toBeNull();
      expect(cardEdition(kasr, null, card, "mobiles")).toBe("bags");
      expect(cardEdition({}, null, null, "tshirts")).toBeNull();
    });
    it("a tab the template does not offer falls through to the store's niche", () => {
      expect(cardEdition(kasr, "mobiles", null, "tshirts")).toBe("tshirts");
    });
    it("no store niche (Admin) is the order without it", () => {
      expect(cardEdition(kasr, null, null, null)).toBeNull();
      expect(cardEdition(kasr, null, card)).toBe("bags");
    });
  });
});

describe("templatePreviewPageUrl", () => {
  it("builds the tallaby.com preview link with the edition and the locale prefix", () => {
    expect(templatePreviewPageUrl("https://tallaby.com", "ar", "fashion-luxe", "tshirts")).toBe("https://tallaby.com/template-preview/fashion-luxe?edition=tshirts");
    expect(templatePreviewPageUrl("https://tallaby.com", "en", "fashion-luxe", null)).toBe("https://tallaby.com/en/template-preview/fashion-luxe");
  });
});
