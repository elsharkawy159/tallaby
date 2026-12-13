/**
 * A store sitemap with languages besides Arabic and English (ROADMAP.md
 * F-144a T8): every routed language for shared pages, a product only in the
 * languages it has a translation row in.
 */
import { describe, expect, it } from "vitest";
import { buildProductEntries } from "./sitemap.lib";
import { buildStoreSitemapEntries, type StoreSitemapInput } from "./store-sitemap.lib";

const row = (productId: string, locale: string, slug: string) => ({
  productId,
  locale,
  slug,
  title: slug,
  updatedAt: "2026-12-01T10:00:00.000Z",
  createdAt: `2026-11-0${productId.slice(1)}T10:00:00.000000Z`,
});

const input: StoreSitemapInput = {
  baseUrl: "https://sara.tallaby.com",
  indexable: true,
  pages: [{ slug: "about", isHome: false }],
  products: [row("p1", "ar", "haqiba"), row("p1", "en", "bag"), row("p1", "fr", "sac"), row("p2", "ar", "kob"), row("p2", "en", "mug")],
  catalogPage: false,
  locales: ["ar", "en", "fr"],
  defaultLocale: "ar",
};

const byUrl = (entries: ReturnType<typeof buildStoreSitemapEntries>) => new Map(entries.map((e) => [e.url, e]));

describe("store sitemap for three languages", () => {
  it("lists shared pages in every routed language with all hreflang links", () => {
    const entries = byUrl(buildStoreSitemapEntries(input));
    const about = entries.get("https://sara.tallaby.com/fr/about");
    expect(about?.locale).toBe("fr");
    expect(about?.alternates).toEqual({
      en: "https://sara.tallaby.com/en/about",
      ar: "https://sara.tallaby.com/about",
      fr: "https://sara.tallaby.com/fr/about",
      "x-default": "https://sara.tallaby.com/about",
    });
    expect(entries.has("https://sara.tallaby.com/fr")).toBe(true);
  });

  it("lists a product in French only with a French row", () => {
    const entries = byUrl(buildStoreSitemapEntries(input));
    expect(entries.get("https://sara.tallaby.com/fr/products/sac")?.alternates).toEqual({
      en: "https://sara.tallaby.com/en/products/bag",
      ar: "https://sara.tallaby.com/products/haqiba",
      fr: "https://sara.tallaby.com/fr/products/sac",
      "x-default": "https://sara.tallaby.com/products/haqiba",
    });
    expect(entries.get("https://sara.tallaby.com/products/kob")?.alternates).toEqual({
      en: "https://sara.tallaby.com/en/products/mug",
      ar: "https://sara.tallaby.com/products/kob",
      "x-default": "https://sara.tallaby.com/products/kob",
    });
    expect([...entries.keys()].filter((url) => url.includes("/fr/products/"))).toEqual(["https://sara.tallaby.com/fr/products/sac"]);
  });

  it("lists nothing in a language the store doesn't route (listed but not ready)", () => {
    const urls = buildStoreSitemapEntries({ ...input, locales: ["ar", "en"] }).map((e) => e.url);
    expect(urls.some((url) => url.includes("/fr"))).toBe(false);
    for (const entry of buildStoreSitemapEntries({ ...input, locales: ["ar", "en"] })) {
      expect(entry.alternates.fr).toBeUndefined();
    }
  });

  it("keeps an English-default store's English unprefixed", () => {
    const entries = byUrl(buildStoreSitemapEntries({ ...input, locales: ["en", "fr"], defaultLocale: "en" }));
    expect(entries.get("https://sara.tallaby.com/fr/about")?.alternates).toEqual({
      en: "https://sara.tallaby.com/about",
      fr: "https://sara.tallaby.com/fr/about",
      "x-default": "https://sara.tallaby.com/about",
    });
    expect([...entries.keys()].some((url) => url.startsWith("https://sara.tallaby.com/ar"))).toBe(false);
  });

  it("keeps tallaby.com's product sitemap on Arabic and English", () => {
    const { entries, stats } = buildProductEntries("https://tallaby.com", [row("p1", "ar", "haqiba"), row("p1", "fr", "sac")]);
    expect(entries.map((e) => e.url)).toEqual(["https://tallaby.com/products/haqiba"]);
    expect(stats.invalidSlug).toBe(1);
  });
});
