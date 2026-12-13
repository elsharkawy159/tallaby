import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ db: {}, and: vi.fn(), asc: vi.fn(), eq: vi.fn(), inArray: vi.fn() }));
vi.mock("@workspace/db/schema", () => ({ products: {}, productTranslations: {} }));
vi.mock("@workspace/lib/stores/scope/server", () => ({ productShownInStore: vi.fn() }));

const { pickChainTranslationRow, pickTranslationByChain, pickTranslationFromArray, productLocaleChain } = await import("./product-translations");

/** Store languages (F-144a): a product read in another language follows the chain; Arabic and English are frozen by the T0 regression test. */
const ar = { locale: "ar", title: "حقيبة" };
const en = { locale: "en", title: "Bag" };
const fr = { locale: "fr", title: "Sac" };

describe("product translations in store languages", () => {
  it("chain: the language, the store default, English, Arabic", () => {
    expect(productLocaleChain("fr", "ar")).toEqual(["fr", "ar", "en"]);
    expect(productLocaleChain("fr", "en")).toEqual(["fr", "en", "ar"]);
    expect(productLocaleChain("fr")).toEqual(["fr", "en", "ar"]);
    expect(productLocaleChain("fr", null)).toEqual(["fr", "en", "ar"]);
  });

  it("pickTranslationByChain takes the first language that has a row", () => {
    expect(pickTranslationByChain([ar, en, fr], ["fr", "ar", "en"])).toBe(fr);
    expect(pickTranslationByChain([en, ar], ["fr", "ar", "en"])).toBe(ar);
    expect(pickTranslationByChain([en], ["fr", "ar", "en"])).toBe(en);
    expect(pickTranslationByChain([], ["fr"])).toBeNull();
    expect(pickTranslationByChain(undefined, ["fr"])).toBeNull();
  });

  it("pickTranslationFromArray: a store language reads its row, else the store's default", () => {
    expect(pickTranslationFromArray([ar, en, fr], "fr", "ar")).toBe(fr);
    expect(pickTranslationFromArray([en, ar], "fr", "ar")).toBe(ar);
    expect(pickTranslationFromArray([en, ar], "fr", "en")).toBe(en);
    expect(pickTranslationFromArray([ar], "de")).toBe(ar);
  });

  it("Arabic and English ignore the store default", () => {
    expect(pickTranslationFromArray([en, fr], "ar", "en")).toBe(en);
    expect(pickTranslationFromArray([ar, fr], "en", "ar")).toBeNull();
  });

  it("a row with no content takes the next language's content", () => {
    const row = (locale: string, content: string | null) => ({ locale, title: locale, content, description: null, bulletPoints: null, slug: locale, metaTitle: null, metaDescription: null, metaKeywords: null });
    const picked = pickChainTranslationRow([row("en", "<p>English</p>"), row("fr", null), row("ar", "<p>عربي</p>")], ["fr", "ar", "en"]);
    expect(picked).toMatchObject({ locale: "fr", title: "fr", content: "<p>عربي</p>" });
    expect(pickChainTranslationRow([row("fr", "<p>Français</p>"), row("en", "<p>English</p>")], ["fr", "en"])?.content).toBe("<p>Français</p>");
    expect(pickChainTranslationRow([row("fr", null)], ["fr", "en"])?.content).toBeNull();
    expect(pickChainTranslationRow([], ["fr", "en"])).toBeNull();
  });
});
