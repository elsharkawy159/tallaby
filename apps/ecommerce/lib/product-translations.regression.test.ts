/** Freezes today's product translation pick (ROADMAP.md F-144a T0). */
import { describe, expect, it } from "vitest";
import { pickTranslationFromArray } from "./product-translations";

const ar = { locale: "ar", title: "حقيبة" };
const en = { locale: "en", title: "Bag" };

describe("pickTranslationFromArray regression (F-144a T0)", () => {
  it("picks Arabic, falling back to English", () => {
    expect(pickTranslationFromArray([en, ar], "ar")).toBe(ar);
    expect(pickTranslationFromArray([en], "ar")).toBe(en);
  });

  it("picks English with no fallback: null when there is no English row (kept on purpose)", () => {
    expect(pickTranslationFromArray([ar, en], "en")).toBe(en);
    expect(pickTranslationFromArray([ar], "en")).toBeNull();
  });

  it("returns null for no rows", () => {
    expect(pickTranslationFromArray(undefined, "ar")).toBeNull();
    expect(pickTranslationFromArray([], "en")).toBeNull();
  });
});
