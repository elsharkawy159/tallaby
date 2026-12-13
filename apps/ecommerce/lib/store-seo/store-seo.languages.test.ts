/**
 * Canonical, hreflang and Open Graph locale for a store with languages
 * besides Arabic and English (ROADMAP.md F-144a T8).
 */
import { describe, expect, it } from "vitest";
import { ogLocale, storeAlternates, storeIndexLocales, storePageMetadata, type StoreMetadataInput } from "./store-seo.lib";

const base = { subdomain: "sara", customDomain: null } as const;
const arFr = { ...base, defaultLocale: "ar", supportedLocales: ["ar", "en", "fr"], readyLanguages: ["fr"] };

describe("storeIndexLocales with ready languages", () => {
  it("adds the store's ready extra languages after Arabic/English, in the store's order", () => {
    expect(storeIndexLocales(["ar", "en", "fr", "de"], ["de", "fr"])).toEqual(["ar", "en", "fr", "de"]);
    expect(storeIndexLocales(["en", "fr"], ["fr"])).toEqual(["en", "fr"]);
  });

  it("never names a listed language that isn't ready, or a ready one the store doesn't list", () => {
    expect(storeIndexLocales(["ar", "en", "fr"], [])).toEqual(["ar", "en"]);
    expect(storeIndexLocales(["ar", "en", "fr"], null)).toEqual(["ar", "en"]);
    expect(storeIndexLocales(["ar", "en"], ["fr"])).toEqual(["ar", "en"]);
    expect(storeIndexLocales(["ar", "xx", "fr"], ["xx", "fr"])).toEqual(["ar", "fr"]);
  });
});

describe("storeAlternates for three languages", () => {
  it("names every routed language and x-default on a shared path (pages, categories)", () => {
    expect(storeAlternates(arFr, "fr", "/about")).toEqual({
      canonical: "https://sara.tallaby.com/fr/about",
      languages: {
        en: "https://sara.tallaby.com/en/about",
        ar: "https://sara.tallaby.com/about",
        fr: "https://sara.tallaby.com/fr/about",
        "x-default": "https://sara.tallaby.com/about",
      },
    });
    expect(Object.keys(storeAlternates(arFr, "ar", "").languages!)).toEqual(["en", "ar", "fr", "x-default"]);
  });

  it("gives a product a French link only with a French translation row", () => {
    const translated = storeAlternates(arFr, "fr", { ar: "/products/haqiba", en: "/products/bag", fr: "/products/sac" });
    expect(translated.canonical).toBe("https://sara.tallaby.com/fr/products/sac");
    expect(translated.languages?.fr).toBe("https://sara.tallaby.com/fr/products/sac");

    const untranslated = storeAlternates(arFr, "fr", { ar: "/products/haqiba", en: "/products/bag" });
    expect(untranslated.languages).toEqual({
      en: "https://sara.tallaby.com/en/products/bag",
      ar: "https://sara.tallaby.com/products/haqiba",
      "x-default": "https://sara.tallaby.com/products/haqiba",
    });
    // The French address of an untranslated product names the default language's page.
    expect(untranslated.canonical).toBe("https://sara.tallaby.com/products/haqiba");
  });

  it("keeps an English-default store's English unprefixed and x-default", () => {
    const store = { ...base, defaultLocale: "en", supportedLocales: ["en", "fr"], readyLanguages: ["fr"] };
    expect(storeAlternates(store, "fr", "/about")).toEqual({
      canonical: "https://sara.tallaby.com/fr/about",
      languages: {
        en: "https://sara.tallaby.com/about",
        fr: "https://sara.tallaby.com/fr/about",
        "x-default": "https://sara.tallaby.com/about",
      },
    });
  });

  it("leaves out a listed language that isn't ready", () => {
    const store = { ...arFr, readyLanguages: [] };
    expect(storeAlternates(store, "ar", "/about").languages).toEqual({
      ar: "https://sara.tallaby.com/about",
      en: "https://sara.tallaby.com/en/about",
      "x-default": "https://sara.tallaby.com/about",
    });
    // Opened under its (redirecting) prefix, the page names the default language's as canonical.
    expect(storeAlternates(store, "fr", "/about").canonical).toBe("https://sara.tallaby.com/about");
  });
});

describe("Open Graph locale", () => {
  it("keeps Arabic and English as before", () => {
    expect(ogLocale("ar")).toBe("ar_EG");
    expect(ogLocale("en")).toBe("en_US");
    expect(ogLocale("zz-unknown")).toBe("en_US");
  });

  it("derives a region for another language", () => {
    expect(ogLocale("fr")).toBe("fr_FR");
    expect(ogLocale("ja")).toBe("ja_JP");
  });

  it("puts it on a French page", () => {
    const store: StoreMetadataInput = {
      ...arFr,
      displayName: "Sara",
      description: null,
      logoUrl: null,
      bannerUrl: null,
      seo: {},
    } as unknown as StoreMetadataInput;
    const meta = storePageMetadata(store, "fr", { paths: "/about", title: "À propos" });
    expect((meta.openGraph as { locale?: string }).locale).toBe("fr_FR");
    expect(meta.alternates?.languages).toMatchObject({ fr: "https://sara.tallaby.com/fr/about" });
  });
});
