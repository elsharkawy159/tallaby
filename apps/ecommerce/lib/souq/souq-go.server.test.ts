import { describe, expect, it, vi } from "vitest";
import { souqHandoffKey, verifySouqHandoff } from "@workspace/lib/souq/handoff";
import { souqGo, type SouqGoDeps, type SouqGoProduct } from "./souq-go.server";

const key = souqHandoffKey("test-secret-that-is-long-enough-0123456789")!;
const NOW = Date.UTC(2026, 11, 2, 10);
const STORE_ID = "11111111-1111-4111-8111-111111111111";
const PRODUCT_ID = "22222222-2222-4222-8222-222222222222";
const V1 = "33333333-3333-4333-8333-333333333333";
const V2 = "44444444-4444-4444-8444-444444444444";

const META_CRAWLER =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 (compatible; meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

const product = (overrides: Partial<SouqGoProduct> = {}): SouqGoProduct => ({
  productId: PRODUCT_ID,
  store: { id: STORE_ID, subdomain: "ward", customDomain: null, defaultLocale: "ar" },
  trackStock: true,
  variants: [],
  hasCustomerFields: false,
  ...overrides,
});

const deps = (overrides: Partial<SouqGoDeps> = {}): SouqGoDeps => ({
  findProduct: vi.fn(async () => product()),
  key: () => key,
  allow: () => true,
  ip: () => "1.2.3.4",
  now: () => NOW,
  ...overrides,
});

const go = (query: string, d = deps(), init: Record<string, string> = { "sec-fetch-site": "same-origin" }) =>
  souqGo(new Request(`https://souq.tallaby.com/ar/souq-site/go?${query}`, { headers: { "user-agent": CHROME, ...init } }), "ar", d);

const tokenOf = (location: string | null) => {
  const url = new URL(location ?? "");
  const check = verifySouqHandoff(url.searchParams.get("t"), key, NOW);
  return { url, handoff: check.ok ? check.handoff : null };
};

describe("Souq /go (F-118e)", () => {
  it("signs a handoff for the catalog's store and product and sends the shopper to the store, never cached", async () => {
    const res = await go("s=ward&p=red-dress&q=2&buy=1");
    expect(res.status).toBe(303);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    const { url, handoff } = tokenOf(res.headers.get("location"));
    expect(`${url.origin}${url.pathname}`).toBe("https://ward.tallaby.com/souq/add");
    expect(handoff).toMatchObject({ storeId: STORE_ID, productId: PRODUCT_ID, variantId: null, quantity: 2, buyNow: true });
  });

  it("names the chosen variant, or the seller's default with stock for a card", async () => {
    const variants = [
      { id: V1, isDefault: false, stock: 5 },
      { id: V2, isDefault: true, stock: 3 },
    ];
    const d = deps({ findProduct: async () => product({ variants }) });
    expect(tokenOf((await go(`s=ward&p=x&v=${V1}`, d)).headers.get("location")).handoff?.variantId).toBe(V1);
    expect(tokenOf((await go("s=ward&p=x", d)).headers.get("location")).handoff?.variantId).toBe(V2);
  });

  it("opens the Souq product page when there is a choice to make", async () => {
    const noDefault = deps({ findProduct: async () => product({ variants: [{ id: V1, isDefault: false, stock: 5 }] }) });
    expect((await go("s=ward&p=x", noDefault)).headers.get("location")).toBe("/p/ward/x");
    const defaultOut = deps({ findProduct: async () => product({ variants: [{ id: V1, isDefault: true, stock: 0 }] }) });
    expect((await go("s=ward&p=x", defaultOut)).headers.get("location")).toBe("/p/ward/x");
    // A variant of another product.
    expect((await go(`s=ward&p=x&v=${V2}`, noDefault)).headers.get("location")).toBe("/p/ward/x");
    expect((await go(`s=ward&p=x&v=${V2}`)).headers.get("location")).toBe("/p/ward/x");
  });

  it("refuses a product that isn't listed on Souq", async () => {
    const res = await go("s=ward&p=gone", deps({ findProduct: async () => null }));
    expect(res.headers.get("location")).toBe("/p/ward/gone");
  });

  it("sends customer requirements, and everything when the secret is missing, to the store's product page", async () => {
    const storePage = "https://ward.tallaby.com/products/x?ref=souq&utm_source=tallaby_souq&utm_medium=marketplace";
    expect((await go("s=ward&p=x", deps({ findProduct: async () => product({ hasCustomerFields: true }) }))).headers.get("location")).toBe(storePage);
    expect((await go("s=ward&p=x", deps({ key: () => null }))).headers.get("location")).toBe(storePage);
    const withVariant = deps({ key: () => null, findProduct: async () => product({ variants: [{ id: V1, isDefault: true, stock: 1 }] }) });
    expect((await go("s=ward&p=x", withVariant)).headers.get("location")).toBe(`${storePage}&variant=${V1}`);
  });

  it("signs nothing for a link from another site, a prefetch, or an IP over the limit", async () => {
    const findProduct = vi.fn(async () => product());
    expect((await go("s=ward&p=x", deps({ findProduct }), { "sec-fetch-site": "cross-site" })).headers.get("location")).toBe("/p/ward/x");
    expect((await go("s=ward&p=x", deps({ findProduct }), { "sec-purpose": "prefetch" })).status).toBe(204);
    expect((await go("s=ward&p=x", deps({ findProduct, allow: () => false }))).headers.get("location")).toBe("/p/ward/x");
    expect(findProduct).not.toHaveBeenCalled();
  });

  it("signs nothing for a crawler that follows the buy link: the Souq product page", async () => {
    const d = deps();
    const res = await go("s=ward&p=red-dress&q=1&buy=1", d, { "user-agent": META_CRAWLER });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/p/ward/red-dress");
    expect(d.findProduct).not.toHaveBeenCalled();
  });

  it("goes home on a query that names nothing", async () => {
    expect((await go("p=x")).headers.get("location")).toBe("/");
  });

  it("uses the store's own domain and the shopper's language", async () => {
    const d = deps({ findProduct: async () => product({ store: { id: STORE_ID, subdomain: "ward", customDomain: "ward.com", defaultLocale: "ar" } }) });
    const res = await souqGo(new Request("https://souq.tallaby.com/en/souq-site/go?s=ward&p=x", { headers: { "user-agent": CHROME } }), "en", d);
    expect(res.headers.get("location")).toMatch(/^https:\/\/ward\.com\/en\/souq\/add\?t=/);
  });
});
