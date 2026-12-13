/**
 * Freezes today's Arabic/English store sitemap (ROADMAP.md F-144a T0):
 * N-language sitemaps must leave these entries as they are.
 */
import { describe, expect, it } from "vitest";
import { buildStoreSitemapEntries, type StoreSitemapInput } from "./store-sitemap.lib";

const input: StoreSitemapInput = {
  baseUrl: "https://sara.tallaby.com",
  indexable: true,
  pages: [
    { slug: "home", isHome: true },
    { slug: "about", isHome: false },
  ],
  products: [
    { productId: "p1", locale: "ar", slug: "haqiba", title: "حقيبة", updatedAt: "2026-12-01T10:00:00.000Z", createdAt: "2026-11-01T10:00:00.000000Z" },
    { productId: "p1", locale: "en", slug: "bag", title: "Bag", updatedAt: "2026-12-01T10:00:00.000Z", createdAt: "2026-11-01T10:00:00.000000Z" },
    { productId: "p2", locale: "ar", slug: "kob", title: "كوب", updatedAt: "2026-12-02T10:00:00.000Z", createdAt: "2026-11-02T10:00:00.000000Z" },
  ],
  catalogPage: true,
  categoryKeys: ["mugs"],
  publishedAt: "2026-12-03T10:00:00.000Z",
};

const compact = (entries: ReturnType<typeof buildStoreSitemapEntries>) =>
  entries.map(({ url, locale, type, path, label, lastModified, alternates }) => ({ url, locale, type, path, label, lastModified, alternates }));

describe("store sitemap regression (F-144a T0)", () => {
  it("keeps an Arabic-default store offering both languages", () => {
    expect(compact(buildStoreSitemapEntries(input))).toMatchInlineSnapshot(`
      [
        {
          "alternates": {
            "ar": "https://sara.tallaby.com",
            "en": "https://sara.tallaby.com/en",
            "x-default": "https://sara.tallaby.com",
          },
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "en",
          "path": "",
          "type": "page",
          "url": "https://sara.tallaby.com/en",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com",
            "en": "https://sara.tallaby.com/en",
            "x-default": "https://sara.tallaby.com",
          },
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "ar",
          "path": "",
          "type": "page",
          "url": "https://sara.tallaby.com",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/about",
            "en": "https://sara.tallaby.com/en/about",
            "x-default": "https://sara.tallaby.com/about",
          },
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "en",
          "path": "/about",
          "type": "page",
          "url": "https://sara.tallaby.com/en/about",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/about",
            "en": "https://sara.tallaby.com/en/about",
            "x-default": "https://sara.tallaby.com/about",
          },
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "ar",
          "path": "/about",
          "type": "page",
          "url": "https://sara.tallaby.com/about",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/products",
            "en": "https://sara.tallaby.com/en/products",
            "x-default": "https://sara.tallaby.com/products",
          },
          "label": null,
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "en",
          "path": "/products",
          "type": "page",
          "url": "https://sara.tallaby.com/en/products",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/products",
            "en": "https://sara.tallaby.com/en/products",
            "x-default": "https://sara.tallaby.com/products",
          },
          "label": null,
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "ar",
          "path": "/products",
          "type": "page",
          "url": "https://sara.tallaby.com/products",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/products?category=mugs",
            "en": "https://sara.tallaby.com/en/products?category=mugs",
            "x-default": "https://sara.tallaby.com/products?category=mugs",
          },
          "label": null,
          "lastModified": null,
          "locale": "en",
          "path": "/products?category=mugs",
          "type": "page",
          "url": "https://sara.tallaby.com/en/products?category=mugs",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/products?category=mugs",
            "en": "https://sara.tallaby.com/en/products?category=mugs",
            "x-default": "https://sara.tallaby.com/products?category=mugs",
          },
          "label": null,
          "lastModified": null,
          "locale": "ar",
          "path": "/products?category=mugs",
          "type": "page",
          "url": "https://sara.tallaby.com/products?category=mugs",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/products/haqiba",
            "en": "https://sara.tallaby.com/en/products/bag",
            "x-default": "https://sara.tallaby.com/products/haqiba",
          },
          "label": "Bag",
          "lastModified": "2026-12-01T10:00:00.000Z",
          "locale": "en",
          "path": "/products/bag",
          "type": "product",
          "url": "https://sara.tallaby.com/en/products/bag",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/products/haqiba",
            "en": "https://sara.tallaby.com/en/products/bag",
            "x-default": "https://sara.tallaby.com/products/haqiba",
          },
          "label": "حقيبة",
          "lastModified": "2026-12-01T10:00:00.000Z",
          "locale": "ar",
          "path": "/products/haqiba",
          "type": "product",
          "url": "https://sara.tallaby.com/products/haqiba",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/products/kob",
            "x-default": "https://sara.tallaby.com/products/kob",
          },
          "label": "كوب",
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "ar",
          "path": "/products/kob",
          "type": "product",
          "url": "https://sara.tallaby.com/products/kob",
        },
      ]
    `);
  });

  it("keeps an English-default store offering both languages", () => {
    expect(compact(buildStoreSitemapEntries({ ...input, defaultLocale: "en", locales: ["en", "ar"] }))).toMatchInlineSnapshot(`
      [
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar",
            "en": "https://sara.tallaby.com",
            "x-default": "https://sara.tallaby.com",
          },
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "en",
          "path": "",
          "type": "page",
          "url": "https://sara.tallaby.com",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar",
            "en": "https://sara.tallaby.com",
            "x-default": "https://sara.tallaby.com",
          },
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "ar",
          "path": "",
          "type": "page",
          "url": "https://sara.tallaby.com/ar",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar/about",
            "en": "https://sara.tallaby.com/about",
            "x-default": "https://sara.tallaby.com/about",
          },
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "en",
          "path": "/about",
          "type": "page",
          "url": "https://sara.tallaby.com/about",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar/about",
            "en": "https://sara.tallaby.com/about",
            "x-default": "https://sara.tallaby.com/about",
          },
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "ar",
          "path": "/about",
          "type": "page",
          "url": "https://sara.tallaby.com/ar/about",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar/products",
            "en": "https://sara.tallaby.com/products",
            "x-default": "https://sara.tallaby.com/products",
          },
          "label": null,
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "en",
          "path": "/products",
          "type": "page",
          "url": "https://sara.tallaby.com/products",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar/products",
            "en": "https://sara.tallaby.com/products",
            "x-default": "https://sara.tallaby.com/products",
          },
          "label": null,
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "ar",
          "path": "/products",
          "type": "page",
          "url": "https://sara.tallaby.com/ar/products",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar/products?category=mugs",
            "en": "https://sara.tallaby.com/products?category=mugs",
            "x-default": "https://sara.tallaby.com/products?category=mugs",
          },
          "label": null,
          "lastModified": null,
          "locale": "en",
          "path": "/products?category=mugs",
          "type": "page",
          "url": "https://sara.tallaby.com/products?category=mugs",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar/products?category=mugs",
            "en": "https://sara.tallaby.com/products?category=mugs",
            "x-default": "https://sara.tallaby.com/products?category=mugs",
          },
          "label": null,
          "lastModified": null,
          "locale": "ar",
          "path": "/products?category=mugs",
          "type": "page",
          "url": "https://sara.tallaby.com/ar/products?category=mugs",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar/products/haqiba",
            "en": "https://sara.tallaby.com/products/bag",
            "x-default": "https://sara.tallaby.com/products/bag",
          },
          "label": "حقيبة",
          "lastModified": "2026-12-01T10:00:00.000Z",
          "locale": "ar",
          "path": "/products/haqiba",
          "type": "product",
          "url": "https://sara.tallaby.com/ar/products/haqiba",
        },
        {
          "alternates": {},
          "label": "كوب",
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "ar",
          "path": "/products/kob",
          "type": "product",
          "url": "https://sara.tallaby.com/ar/products/kob",
        },
        {
          "alternates": {
            "ar": "https://sara.tallaby.com/ar/products/haqiba",
            "en": "https://sara.tallaby.com/products/bag",
            "x-default": "https://sara.tallaby.com/products/bag",
          },
          "label": "Bag",
          "lastModified": "2026-12-01T10:00:00.000Z",
          "locale": "en",
          "path": "/products/bag",
          "type": "product",
          "url": "https://sara.tallaby.com/products/bag",
        },
      ]
    `);
  });

  it("keeps a one-language store (Arabic only, English only)", () => {
    expect(compact(buildStoreSitemapEntries({ ...input, locales: ["ar"] }))).toMatchInlineSnapshot(`
      [
        {
          "alternates": {},
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "ar",
          "path": "",
          "type": "page",
          "url": "https://sara.tallaby.com",
        },
        {
          "alternates": {},
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "ar",
          "path": "/about",
          "type": "page",
          "url": "https://sara.tallaby.com/about",
        },
        {
          "alternates": {},
          "label": null,
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "ar",
          "path": "/products",
          "type": "page",
          "url": "https://sara.tallaby.com/products",
        },
        {
          "alternates": {},
          "label": null,
          "lastModified": null,
          "locale": "ar",
          "path": "/products?category=mugs",
          "type": "page",
          "url": "https://sara.tallaby.com/products?category=mugs",
        },
        {
          "alternates": {},
          "label": "حقيبة",
          "lastModified": "2026-12-01T10:00:00.000Z",
          "locale": "ar",
          "path": "/products/haqiba",
          "type": "product",
          "url": "https://sara.tallaby.com/products/haqiba",
        },
        {
          "alternates": {},
          "label": "كوب",
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "ar",
          "path": "/products/kob",
          "type": "product",
          "url": "https://sara.tallaby.com/products/kob",
        },
      ]
    `);
    expect(compact(buildStoreSitemapEntries({ ...input, defaultLocale: "en", locales: ["en"] }))).toMatchInlineSnapshot(`
      [
        {
          "alternates": {},
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "en",
          "path": "",
          "type": "page",
          "url": "https://sara.tallaby.com",
        },
        {
          "alternates": {},
          "label": null,
          "lastModified": "2026-12-03T10:00:00.000Z",
          "locale": "en",
          "path": "/about",
          "type": "page",
          "url": "https://sara.tallaby.com/about",
        },
        {
          "alternates": {},
          "label": null,
          "lastModified": "2026-12-02T10:00:00.000Z",
          "locale": "en",
          "path": "/products",
          "type": "page",
          "url": "https://sara.tallaby.com/products",
        },
        {
          "alternates": {},
          "label": null,
          "lastModified": null,
          "locale": "en",
          "path": "/products?category=mugs",
          "type": "page",
          "url": "https://sara.tallaby.com/products?category=mugs",
        },
        {
          "alternates": {},
          "label": "Bag",
          "lastModified": "2026-12-01T10:00:00.000Z",
          "locale": "en",
          "path": "/products/bag",
          "type": "product",
          "url": "https://sara.tallaby.com/products/bag",
        },
      ]
    `);
  });
});
