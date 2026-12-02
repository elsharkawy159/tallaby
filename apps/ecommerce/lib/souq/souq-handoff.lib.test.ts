import { describe, expect, it } from "vitest";
import { isCrossSiteRequest, isPrefetchRequest, parseSouqGoQuery, souqAttributionQuery, souqHandoffHref } from "./souq-handoff.lib";

const V = "33333333-3333-4333-8333-333333333333";
const headers = (init: Record<string, string>) => new Headers(init);

describe("souqHandoffHref / parseSouqGoQuery", () => {
  it("builds Souq's /go link and reads it back", () => {
    const href = souqHandoffHref("en", { subdomain: "ward", slug: "فستان-احمر", variantId: V, quantity: 3, buyNow: true });
    expect(href.startsWith("/en/go?s=ward&p=")).toBe(true);
    expect(parseSouqGoQuery(new URL(href, "https://souq.tallaby.com").searchParams)).toEqual({
      subdomain: "ward",
      slug: "فستان-احمر",
      variantId: V,
      quantity: 3,
      buyNow: true,
    });
    expect(souqHandoffHref("ar", { subdomain: "ward", slug: "x", variantId: null, quantity: 1, buyNow: false })).toBe("/go?s=ward&p=x&q=1");
  });

  it("clamps the quantity and refuses what can't name a product", () => {
    const parse = (q: string) => parseSouqGoQuery(new URLSearchParams(q));
    expect(parse("s=ward&p=x&q=500")?.quantity).toBe(99);
    expect(parse("s=ward&p=x&q=-1")?.quantity).toBe(1);
    expect(parse("s=ward&p=x")?.quantity).toBe(1);
    expect(parse("s=Ward&p=x")?.subdomain).toBe("ward");
    expect(parse("p=x")).toBeNull();
    expect(parse("s=ward")).toBeNull();
    expect(parse("s=a.b&p=x")).toBeNull();
    expect(parse("s=ward&p=x&v=not-a-uuid")).toBeNull();
    expect(parse("s=ward&p=x&buy=yes")?.buyNow).toBe(false);
  });

  it("carries the Souq attribution", () => {
    expect(souqAttributionQuery()).toBe("ref=souq&utm_source=tallaby_souq&utm_medium=marketplace");
  });
});

describe("request checks", () => {
  it("spots a prefetch or prerender", () => {
    expect(isPrefetchRequest(headers({ "sec-purpose": "prefetch" }))).toBe(true);
    expect(isPrefetchRequest(headers({ "sec-purpose": "prefetch;prerender" }))).toBe(true);
    expect(isPrefetchRequest(headers({ purpose: "prefetch" }))).toBe(true);
    expect(isPrefetchRequest(headers({}))).toBe(false);
  });

  it("spots a navigation from another site; same origin, typed and old browsers pass", () => {
    expect(isCrossSiteRequest(headers({ "sec-fetch-site": "cross-site" }))).toBe(true);
    expect(isCrossSiteRequest(headers({ "sec-fetch-site": "same-site" }))).toBe(true);
    expect(isCrossSiteRequest(headers({ "sec-fetch-site": "same-origin" }))).toBe(false);
    expect(isCrossSiteRequest(headers({ "sec-fetch-site": "none" }))).toBe(false);
    expect(isCrossSiteRequest(headers({}))).toBe(false);
  });
});
