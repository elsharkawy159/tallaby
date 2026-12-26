import { describe, expect, it } from "vitest";
import { CATEGORY_TEXT_MAX, categoryPageTextSchema, categoryTexts, cleanCategoryPageText } from "./category-page-text.lib";

describe("category page text (F-165)", () => {
  it("keeps only texts that say something, and drops an empty language", () => {
    expect(categoryPageTextSchema.parse({ ar: { description: "  فساتين صيفية  ", seoTitle: "" }, en: { description: "   " } })).toEqual({
      ar: { description: "فساتين صيفية" },
    });
    expect(categoryPageTextSchema.parse({})).toEqual({});
  });

  it("makes search texts one line and keeps a description's paragraphs", () => {
    expect(cleanCategoryPageText({ en: { description: "One\r\n\r\n\r\n\r\nTwo", seoTitle: "Summer\n dresses", seoDescription: "a\tb" } })).toEqual({
      en: { description: "One\n\nTwo", seoTitle: "Summer dresses", seoDescription: "a b" },
    });
  });

  it("refuses a text over its limit, an unknown field and an unknown language", () => {
    for (const [field, max] of Object.entries(CATEGORY_TEXT_MAX)) {
      expect(categoryPageTextSchema.safeParse({ en: { [field]: "x".repeat(max) } }).success).toBe(true);
      expect(categoryPageTextSchema.safeParse({ en: { [field]: "x".repeat(max + 1) } }).success).toBe(false);
    }
    expect(categoryPageTextSchema.safeParse({ en: { html: "x" } }).success).toBe(false);
    expect(categoryPageTextSchema.safeParse({ fr: { description: "x" } }).success).toBe(false);
  });

  it("survives a malformed saved value", () => {
    for (const value of [null, undefined, "x", [], { ar: null }, { ar: "x" }, { ar: { description: 5 } }]) expect(cleanCategoryPageText(value)).toEqual({});
  });

  it("reads a page's own language only, never another's", () => {
    const saved = { ar: { description: "وصف" } };
    expect(categoryTexts(saved, "ar")).toEqual({ description: "وصف" });
    expect(categoryTexts(saved, "en")).toEqual({});
    expect(categoryTexts(saved, "fr")).toEqual({});
    expect(categoryTexts(null, "ar")).toEqual({});
  });
});
