/**
 * Freezes today's Arabic/English store-host routing (ROADMAP.md F-144a T0):
 * N-language routing must leave every row of these tables as it is.
 */
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { routeStorefrontRequest, storeLocaleDecision, storeLocalesOf, type StoreLocales } from "./storefront-routing";

const STORES: Record<string, StoreLocales> = {
  "ar default, ar+en": storeLocalesOf({ defaultLocale: "ar", supportedLocales: ["ar", "en"] }),
  "ar default, ar only": storeLocalesOf({ defaultLocale: "ar", supportedLocales: ["ar"] }),
  "en default, en+ar": storeLocalesOf({ defaultLocale: "en", supportedLocales: ["en", "ar"] }),
  "en default, en only": storeLocalesOf({ defaultLocale: "en", supportedLocales: ["en"] }),
};

const PATHS = ["/", "/x", "/ar/x", "/en/x", "/cart/checkout"];

function table<T>(fn: (path: string, store: StoreLocales) => T): Record<string, Record<string, T>> {
  return Object.fromEntries(
    Object.entries(STORES).map(([name, store]) => [name, Object.fromEntries(PATHS.map((path) => [path, fn(path, store)]))]),
  );
}

function routed(path: string, store: StoreLocales): string {
  const response = routeStorefrontRequest(new NextRequest(new URL(`https://sara.tallaby.com${path}?q=1`)), "sara", store);
  if (!response) return "pass-through";
  const location = response.headers.get("location");
  if (location) return `${response.status} → ${new URL(location).pathname}${new URL(location).search}`;
  const rewrite = response.headers.get("x-middleware-rewrite");
  const target = rewrite ? `${new URL(rewrite).pathname}${new URL(rewrite).search}` : "none";
  return `rewrite ${target} | X-NEXT-INTL-LOCALE=${response.headers.get("x-middleware-request-x-next-intl-locale")}`;
}

describe("storefront routing regression (F-144a T0)", () => {
  it("resolves the stored languages of the four store kinds", () => {
    expect(STORES).toMatchInlineSnapshot(`
      {
        "ar default, ar only": {
          "defaultLocale": "ar",
          "supportedLocales": [
            "ar",
          ],
        },
        "ar default, ar+en": {
          "defaultLocale": "ar",
          "supportedLocales": [
            "en",
            "ar",
          ],
        },
        "en default, en only": {
          "defaultLocale": "en",
          "supportedLocales": [
            "en",
          ],
        },
        "en default, en+ar": {
          "defaultLocale": "en",
          "supportedLocales": [
            "en",
            "ar",
          ],
        },
      }
    `);
  });

  it("keeps the storeLocaleDecision table", () => {
    expect(table((path, store) => storeLocaleDecision(path, store))).toMatchInlineSnapshot(`
      {
        "ar default, ar only": {
          "/": {
            "action": "serve",
            "locale": "ar",
            "path": "/",
          },
          "/ar/x": {
            "action": "serve",
            "locale": "ar",
            "path": "/x",
          },
          "/cart/checkout": {
            "action": "serve",
            "locale": "ar",
            "path": "/cart/checkout",
          },
          "/en/x": {
            "action": "redirect",
            "path": "/x",
          },
          "/x": {
            "action": "serve",
            "locale": "ar",
            "path": "/x",
          },
        },
        "ar default, ar+en": {
          "/": {
            "action": "serve",
            "locale": "ar",
            "path": "/",
          },
          "/ar/x": {
            "action": "serve",
            "locale": "ar",
            "path": "/x",
          },
          "/cart/checkout": {
            "action": "serve",
            "locale": "ar",
            "path": "/cart/checkout",
          },
          "/en/x": {
            "action": "serve",
            "locale": "en",
            "path": "/x",
          },
          "/x": {
            "action": "serve",
            "locale": "ar",
            "path": "/x",
          },
        },
        "en default, en only": {
          "/": {
            "action": "serve",
            "locale": "en",
            "path": "/",
          },
          "/ar/x": {
            "action": "redirect",
            "path": "/x",
          },
          "/cart/checkout": {
            "action": "serve",
            "locale": "en",
            "path": "/cart/checkout",
          },
          "/en/x": {
            "action": "redirect",
            "path": "/x",
          },
          "/x": {
            "action": "serve",
            "locale": "en",
            "path": "/x",
          },
        },
        "en default, en+ar": {
          "/": {
            "action": "serve",
            "locale": "en",
            "path": "/",
          },
          "/ar/x": {
            "action": "serve",
            "locale": "ar",
            "path": "/x",
          },
          "/cart/checkout": {
            "action": "serve",
            "locale": "en",
            "path": "/cart/checkout",
          },
          "/en/x": {
            "action": "redirect",
            "path": "/x",
          },
          "/x": {
            "action": "serve",
            "locale": "en",
            "path": "/x",
          },
        },
      }
    `);
  });

  it("keeps routeStorefrontRequest targets and the X-NEXT-INTL-LOCALE header", () => {
    expect(table(routed)).toMatchInlineSnapshot(`
      {
        "ar default, ar only": {
          "/": "rewrite /ar/storefront/sara?q=1 | X-NEXT-INTL-LOCALE=ar",
          "/ar/x": "rewrite /ar/storefront/sara/pages/x?q=1 | X-NEXT-INTL-LOCALE=ar",
          "/cart/checkout": "pass-through",
          "/en/x": "308 → /x?q=1",
          "/x": "rewrite /ar/storefront/sara/pages/x?q=1 | X-NEXT-INTL-LOCALE=ar",
        },
        "ar default, ar+en": {
          "/": "rewrite /ar/storefront/sara?q=1 | X-NEXT-INTL-LOCALE=ar",
          "/ar/x": "rewrite /ar/storefront/sara/pages/x?q=1 | X-NEXT-INTL-LOCALE=ar",
          "/cart/checkout": "pass-through",
          "/en/x": "rewrite /en/storefront/sara/pages/x?q=1 | X-NEXT-INTL-LOCALE=en",
          "/x": "rewrite /ar/storefront/sara/pages/x?q=1 | X-NEXT-INTL-LOCALE=ar",
        },
        "en default, en only": {
          "/": "rewrite /en/storefront/sara?q=1 | X-NEXT-INTL-LOCALE=en",
          "/ar/x": "308 → /x?q=1",
          "/cart/checkout": "rewrite /en/cart/checkout?q=1 | X-NEXT-INTL-LOCALE=en",
          "/en/x": "308 → /x?q=1",
          "/x": "rewrite /en/storefront/sara/pages/x?q=1 | X-NEXT-INTL-LOCALE=en",
        },
        "en default, en+ar": {
          "/": "rewrite /en/storefront/sara?q=1 | X-NEXT-INTL-LOCALE=en",
          "/ar/x": "rewrite /ar/storefront/sara/pages/x?q=1 | X-NEXT-INTL-LOCALE=ar",
          "/cart/checkout": "rewrite /en/cart/checkout?q=1 | X-NEXT-INTL-LOCALE=en",
          "/en/x": "308 → /x?q=1",
          "/x": "rewrite /en/storefront/sara/pages/x?q=1 | X-NEXT-INTL-LOCALE=en",
        },
      }
    `);
  });
});
