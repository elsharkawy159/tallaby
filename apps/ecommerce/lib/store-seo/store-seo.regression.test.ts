/**
 * Freezes today's Arabic/English canonical and hreflang rules (ROADMAP.md
 * F-144a T0): N-language SEO must leave these outputs as they are.
 */
import { describe, expect, it } from "vitest";
import { storeAlternates, storeIndexLocales } from "./store-seo.lib";

const STORES = {
  "ar default, ar+en": { defaultLocale: "ar", supportedLocales: ["ar", "en"] },
  "ar default, ar only": { defaultLocale: "ar", supportedLocales: ["ar"] },
  "en default, en+ar": { defaultLocale: "en", supportedLocales: ["en", "ar"] },
  "en default, en only": { defaultLocale: "en", supportedLocales: ["en"] },
} as const;

describe("store SEO regression (F-144a T0)", () => {
  it("keeps storeIndexLocales", () => {
    const inputs: (readonly string[] | null | undefined)[] = [null, undefined, [], ["ar"], ["en"], ["en", "ar"], ["fr"], ["fr", "en"]];
    expect(inputs.map((input) => [input, storeIndexLocales(input)])).toMatchInlineSnapshot(`
      [
        [
          null,
          [
            "ar",
            "en",
          ],
        ],
        [
          undefined,
          [
            "ar",
            "en",
          ],
        ],
        [
          [],
          [
            "ar",
            "en",
          ],
        ],
        [
          [
            "ar",
          ],
          [
            "ar",
          ],
        ],
        [
          [
            "en",
          ],
          [
            "en",
          ],
        ],
        [
          [
            "en",
            "ar",
          ],
          [
            "ar",
            "en",
          ],
        ],
        [
          [
            "fr",
          ],
          [
            "ar",
            "en",
          ],
        ],
        [
          [
            "fr",
            "en",
          ],
          [
            "en",
          ],
        ],
      ]
    `);
  });

  it("keeps storeAlternates for a shared path and for per-language slugs", () => {
    const out = Object.fromEntries(
      Object.entries(STORES).map(([name, langs]) => {
        const store = { subdomain: "sara", customDomain: null, ...langs, supportedLocales: [...langs.supportedLocales] };
        return [
          name,
          {
            "ar /about": storeAlternates(store, "ar", "/about"),
            "en /about": storeAlternates(store, "en", "/about"),
            "ar home": storeAlternates(store, "ar", ""),
            "en product": storeAlternates(store, "en", { ar: "/products/haqiba", en: "/products/bag" }),
            "ar product (en slug only)": storeAlternates(store, "ar", { en: "/products/bag" }),
          },
        ];
      }),
    );
    expect(out).toMatchInlineSnapshot(`
      {
        "ar default, ar only": {
          "ar /about": {
            "canonical": "https://sara.tallaby.com/about",
          },
          "ar home": {
            "canonical": "https://sara.tallaby.com",
          },
          "ar product (en slug only)": {
            "canonical": "https://sara.tallaby.com/products/bag",
          },
          "en /about": {
            "canonical": "https://sara.tallaby.com/about",
          },
          "en product": {
            "canonical": "https://sara.tallaby.com/products/haqiba",
          },
        },
        "ar default, ar+en": {
          "ar /about": {
            "canonical": "https://sara.tallaby.com/about",
            "languages": {
              "ar": "https://sara.tallaby.com/about",
              "en": "https://sara.tallaby.com/en/about",
              "x-default": "https://sara.tallaby.com/about",
            },
          },
          "ar home": {
            "canonical": "https://sara.tallaby.com",
            "languages": {
              "ar": "https://sara.tallaby.com",
              "en": "https://sara.tallaby.com/en",
              "x-default": "https://sara.tallaby.com",
            },
          },
          "ar product (en slug only)": {
            "canonical": "https://sara.tallaby.com/en/products/bag",
          },
          "en /about": {
            "canonical": "https://sara.tallaby.com/en/about",
            "languages": {
              "ar": "https://sara.tallaby.com/about",
              "en": "https://sara.tallaby.com/en/about",
              "x-default": "https://sara.tallaby.com/about",
            },
          },
          "en product": {
            "canonical": "https://sara.tallaby.com/en/products/bag",
            "languages": {
              "ar": "https://sara.tallaby.com/products/haqiba",
              "en": "https://sara.tallaby.com/en/products/bag",
              "x-default": "https://sara.tallaby.com/products/haqiba",
            },
          },
        },
        "en default, en only": {
          "ar /about": {
            "canonical": "https://sara.tallaby.com/about",
          },
          "ar home": {
            "canonical": "https://sara.tallaby.com",
          },
          "ar product (en slug only)": {
            "canonical": "https://sara.tallaby.com/products/bag",
          },
          "en /about": {
            "canonical": "https://sara.tallaby.com/about",
          },
          "en product": {
            "canonical": "https://sara.tallaby.com/products/bag",
          },
        },
        "en default, en+ar": {
          "ar /about": {
            "canonical": "https://sara.tallaby.com/ar/about",
            "languages": {
              "ar": "https://sara.tallaby.com/ar/about",
              "en": "https://sara.tallaby.com/about",
              "x-default": "https://sara.tallaby.com/about",
            },
          },
          "ar home": {
            "canonical": "https://sara.tallaby.com/ar",
            "languages": {
              "ar": "https://sara.tallaby.com/ar",
              "en": "https://sara.tallaby.com",
              "x-default": "https://sara.tallaby.com",
            },
          },
          "ar product (en slug only)": {
            "canonical": "https://sara.tallaby.com/products/bag",
          },
          "en /about": {
            "canonical": "https://sara.tallaby.com/about",
            "languages": {
              "ar": "https://sara.tallaby.com/ar/about",
              "en": "https://sara.tallaby.com/about",
              "x-default": "https://sara.tallaby.com/about",
            },
          },
          "en product": {
            "canonical": "https://sara.tallaby.com/products/bag",
            "languages": {
              "ar": "https://sara.tallaby.com/ar/products/haqiba",
              "en": "https://sara.tallaby.com/products/bag",
              "x-default": "https://sara.tallaby.com/products/bag",
            },
          },
        },
      }
    `);
  });

  it("keeps storeAlternates on a custom domain", () => {
    const store = { subdomain: "sara", customDomain: "sara-shop.com", defaultLocale: "ar", supportedLocales: ["ar", "en"] };
    expect(storeAlternates(store, "en", "/blog")).toMatchInlineSnapshot(`
      {
        "canonical": "https://sara-shop.com/en/blog",
        "languages": {
          "ar": "https://sara-shop.com/blog",
          "en": "https://sara-shop.com/en/blog",
          "x-default": "https://sara-shop.com/blog",
        },
      }
    `);
  });
});
