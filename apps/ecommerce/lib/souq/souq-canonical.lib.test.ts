import { describe, expect, it } from "vitest";
import { storeAlternates } from "@/lib/store-seo/store-seo.lib";
import { souqProductCanonical, souqStoreProductPaths, type SouqCanonicalStore } from "./souq-canonical.lib";
import { storeProductUrl } from "./souq-links.lib";

const bilingual: SouqCanonicalStore = { subdomain: "ward", customDomain: "ward.com", supportedLocales: ["ar", "en"], defaultLocale: "ar" };
const arabicOnly: SouqCanonicalStore = { ...bilingual, supportedLocales: ["ar"] };
const englishFirst: SouqCanonicalStore = { ...bilingual, defaultLocale: "en" };

const slugs = {
  ar: { slug: "كوب", opensThisProduct: true },
  en: { slug: "mug", opensThisProduct: true },
};

describe("souqStoreProductPaths (the store page's own rule)", () => {
  it("keeps each language's own slug that opens this product", () => {
    expect(souqStoreProductPaths(slugs, "mug", "en")).toEqual({ ar: `/products/${encodeURIComponent("كوب")}`, en: "/products/mug" });
  });

  it("drops a language whose slug opens another product, or that has none", () => {
    expect(souqStoreProductPaths({ ar: { slug: "kob", opensThisProduct: false }, en: slugs.en }, "mug", "ar")).toEqual({ en: "/products/mug" });
    expect(souqStoreProductPaths({ ar: { slug: null, opensThisProduct: false } }, "x", "ar")).toEqual({ ar: "/products/x" });
  });
});

describe("Souq product canonical == the store page's canonical", () => {
  const cases: [string, SouqCanonicalStore][] = [
    ["bilingual", bilingual],
    ["Arabic-only", arabicOnly],
    ["English default", englishFirst],
  ];
  for (const [label, store] of cases) {
    for (const locale of ["ar", "en"] as const) {
      it(`${label} store, ${locale} page`, () => {
        const paths = souqStoreProductPaths(slugs, "mug", locale);
        expect(souqProductCanonical(store, locale, paths)).toBe(storeAlternates(store, locale, paths).canonical);
      });
    }
  }

  it("names the Arabic URL on /en for an Arabic-only store (no canonical chain)", () => {
    const paths = souqStoreProductPaths(slugs, "mug", "en");
    const canonical = souqProductCanonical(arabicOnly, "en", paths);
    expect(canonical).toBe(`https://ward.com/products/${encodeURIComponent("كوب")}`);
    // The old Souq rule pointed at /en/..., which the store itself canonicalizes away.
    expect(storeProductUrl({ ...arabicOnly, customDomain: "ward.com", defaultLocale: "ar" }, "mug", "en")).not.toBe(canonical);
  });

  it("names each language's own URL on a bilingual store", () => {
    const paths = souqStoreProductPaths(slugs, "mug", "en");
    expect(souqProductCanonical(bilingual, "en", paths)).toBe("https://ward.com/en/products/mug");
    expect(souqProductCanonical(bilingual, "ar", paths)).toBe(`https://ward.com/products/${encodeURIComponent("كوب")}`);
  });
});
