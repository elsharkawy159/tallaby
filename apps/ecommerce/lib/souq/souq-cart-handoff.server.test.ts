import { describe, expect, it, vi } from "vitest";
import { decodeCampaignCookie } from "@workspace/lib/campaigns/utm";
import { signSouqHandoff, souqHandoffKey, SOUQ_HANDOFF_TTL_SECONDS, type SouqHandoffInput } from "@workspace/lib/souq/handoff";
import { souqCartHandoff, type CartHandoffDeps, type HandoffStore } from "./souq-cart-handoff.server";

const key = souqHandoffKey("test-secret-that-is-long-enough-0123456789")!;
const NOW = Date.UTC(2026, 11, 2, 10);
const STORE_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_STORE = "99999999-9999-4999-8999-999999999999";
const PRODUCT_ID = "22222222-2222-4222-8222-222222222222";
const VARIANT_ID = "33333333-3333-4333-8333-333333333333";
const ATTRIBUTION = "ref=souq&utm_source=tallaby_souq&utm_medium=marketplace";

const store = (overrides: Partial<HandoffStore> = {}): HandoffStore => ({
  storeId: STORE_ID,
  sellerId: "55555555-5555-4555-8555-555555555555",
  subdomain: "ward",
  defaultLocale: "ar",
  offline: false,
  ...overrides,
});

const handoff = (overrides: Partial<SouqHandoffInput> = {}): SouqHandoffInput => ({
  storeId: STORE_ID,
  productId: PRODUCT_ID,
  variantId: null,
  quantity: 2,
  buyNow: false,
  ...overrides,
});

const deps = (overrides: Partial<CartHandoffDeps> = {}): CartHandoffDeps => ({
  key: () => key,
  hostStore: async () => store(),
  product: vi.fn(async () => ({ slug: "red-dress", hasVariants: false })),
  addToCart: vi.fn(async () => ({ success: true })),
  allow: () => true,
  ip: () => "1.2.3.4",
  now: () => NOW,
  ...overrides,
});

const call = (
  token: string | null,
  d: CartHandoffDeps = deps(),
  { locale = "ar" as "ar" | "en", subdomain = "ward", headers = {} as Record<string, string> } = {},
) =>
  souqCartHandoff(
    new Request(`https://ward.tallaby.com/${locale}/storefront/ward/souq/add${token === null ? "" : `?t=${token}`}`, {
      headers: { referer: "https://souq.tallaby.com/", ...headers },
    }),
    { subdomain, locale },
    d,
  );

const tokenFor = (overrides: Partial<SouqHandoffInput> = {}, signedAt = NOW) => signSouqHandoff(handoff(overrides), key, signedAt);

describe("store /souq/add (F-118e)", () => {
  it("adds to the host's cart and shows the cart, with the attribution, never cached or indexed", async () => {
    const d = deps();
    const res = await call(tokenFor(), d);
    expect(d.addToCart).toHaveBeenCalledWith({ productId: PRODUCT_ID, quantity: 2 });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/cart?${ATTRIBUTION}`);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("Buy now goes to checkout, with the variant added", async () => {
    const d = deps({ product: async () => ({ slug: "red-dress", hasVariants: true }) });
    const res = await call(tokenFor({ variantId: VARIANT_ID, buyNow: true }), d);
    expect(d.addToCart).toHaveBeenCalledWith({ productId: PRODUCT_ID, variantId: VARIANT_ID, quantity: 2 });
    expect(res.headers.get("location")).toBe(`/cart/checkout?${ATTRIBUTION}`);
  });

  it("keeps the Souq visit in the campaign cookie (first touch only), so the order carries utm_source", async () => {
    const res = await call(tokenFor({ buyNow: true }));
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/^tallaby_utm=[^;]+; Max-Age=2592000; Path=\/; SameSite=Lax; Secure$/);
    const touch = decodeCampaignCookie(setCookie.slice("tallaby_utm=".length).split(";")[0]);
    expect(touch).toMatchObject({ source: "tallaby_souq", medium: "marketplace", referrerHost: "souq.tallaby.com" });
    const again = await call(tokenFor(), deps(), { headers: { cookie: "a=1; tallaby_utm=%7B%7D" } });
    expect(again.headers.get("set-cookie")).toBeNull();
  });

  it("uses the shopper's language prefix only when it isn't the store's default", async () => {
    expect((await call(tokenFor(), deps(), { locale: "en" })).headers.get("location")).toBe(`/en/cart?${ATTRIBUTION}`);
    const english = deps({ hostStore: async () => store({ defaultLocale: "en" }) });
    expect((await call(tokenFor(), english, { locale: "en" })).headers.get("location")).toBe(`/cart?${ATTRIBUTION}`);
  });

  it("refuses a forged, tampered, expired or missing token, adding nothing", async () => {
    const d = deps();
    const valid = tokenFor();
    const [body, mac] = valid.split(".") as [string, string];
    const forged = signSouqHandoff(handoff(), souqHandoffKey("an-attacker-secret-that-is-long-enough")!, NOW);
    const expired = tokenFor({}, NOW - (SOUQ_HANDOFF_TTL_SECONDS + 1) * 1000);
    for (const token of [forged, `${body}x.${mac}`, expired, "nonsense", null]) {
      const res = await call(token, d);
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe(`/?${ATTRIBUTION}`);
    }
    expect(d.addToCart).not.toHaveBeenCalled();
    expect(d.product).not.toHaveBeenCalled();
  });

  it("refuses a token for another store (wrong host)", async () => {
    const d = deps();
    const res = await call(tokenFor({ storeId: OTHER_STORE }), d);
    expect(res.headers.get("location")).toBe(`/?${ATTRIBUTION}`);
    expect(d.addToCart).not.toHaveBeenCalled();
  });

  it("404s when the host isn't this route's store", async () => {
    const d = deps();
    expect((await call(tokenFor(), d, { subdomain: "other" })).status).toBe(404);
    expect((await call(tokenFor(), deps({ hostStore: async () => null }))).status).toBe(404);
    expect(d.addToCart).not.toHaveBeenCalled();
  });

  it("refuses a product of another seller (or in Trash): the store's home", async () => {
    const d = deps({ product: async () => null });
    expect((await call(tokenFor(), d)).headers.get("location")).toBe(`/?${ATTRIBUTION}`);
    expect(d.addToCart).not.toHaveBeenCalled();
  });

  it("sends an offline store's shopper to the product page without adding", async () => {
    const d = deps({ hostStore: async () => store({ offline: true }) });
    expect((await call(tokenFor(), d)).headers.get("location")).toBe(`/products/red-dress?${ATTRIBUTION}`);
    expect(d.addToCart).not.toHaveBeenCalled();
  });

  it("sends a product with variants but none named to its page", async () => {
    const d = deps({ product: async () => ({ slug: "red-dress", hasVariants: true }) });
    expect((await call(tokenFor(), d)).headers.get("location")).toBe(`/products/red-dress?${ATTRIBUTION}`);
    expect(d.addToCart).not.toHaveBeenCalled();
  });

  it("sends the shopper to the product page when the store's addToCart refuses (stock, minimum, customer input, not in this store)", async () => {
    for (const error of ["Insufficient stock", "Fill these on the product page", "This product isn't sold in this store"]) {
      const d = deps({ addToCart: vi.fn(async () => ({ success: false, error })) });
      const res = await call(tokenFor({ variantId: VARIANT_ID }), d);
      expect(res.headers.get("location")).toBe(`/products/red-dress?${ATTRIBUTION}&variant=${VARIANT_ID}`);
      expect(res.headers.get("set-cookie")).toBeNull();
    }
    const throws = deps({ addToCart: vi.fn(async () => Promise.reject(new Error("db down"))) });
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect((await call(tokenFor(), throws)).headers.get("location")).toBe(`/products/red-dress?${ATTRIBUTION}`);
  });

  it("adds nothing when the secret is missing, an IP is over the limit, or it is a prefetch", async () => {
    const d = deps({ key: () => null });
    expect((await call(tokenFor(), d)).headers.get("location")).toBe(`/?${ATTRIBUTION}`);
    const limited = deps({ allow: () => false });
    expect((await call(tokenFor(), limited)).headers.get("location")).toBe(`/?${ATTRIBUTION}`);
    const prefetch = deps();
    expect((await call(tokenFor(), prefetch, { headers: { "sec-purpose": "prefetch" } })).status).toBe(204);
    for (const x of [d, limited, prefetch]) expect(x.addToCart).not.toHaveBeenCalled();
  });
});
