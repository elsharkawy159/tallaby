import { describe, expect, it } from "vitest";
import { isCrawlerRequest, isCrossSiteRequest, isPrefetchRequest, parseSouqGoQuery, souqAttributionQuery, souqHandoffHref } from "./souq-handoff.lib";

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

const META_CRAWLER =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 (compatible; meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

describe("isCrawlerRequest", () => {
  const is = (ua: string) => isCrawlerRequest(headers({ "user-agent": ua }));

  it("spots crawlers, link previews, headless browsers, HTTP libraries and a missing user agent", () => {
    for (const ua of [
      META_CRAWLER,
      "meta-externalfetcher/1.1",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0) Chrome/116.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko; compatible; Bytespider)",
      "Mozilla/5.0 (compatible; Yahoo! Slurp)",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/145.0.0.0 Safari/537.36",
      "WhatsApp/2.23.20.0 A",
      "curl/8.4.0",
      "python-requests/2.31",
      "Go-http-client/2.0",
      "node",
      "",
    ]) {
      expect(is(ua), ua).toBe(true);
    }
    expect(isCrawlerRequest(headers({}))).toBe(true);
  });

  it("lets shoppers through: browsers, in-app browsers and phones named like a bot", () => {
    for (const ua of [
      CHROME,
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (X11; Linux x86_64; rv:147.0) Gecko/20100101 Firefox/147.0",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.35.107;FBBV/611;FBDV/iPhone15,2]",
      "Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0.0.35.107;]",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 335.0.0.31.94 (iPhone15,2; iOS 17_5; ar_EG)",
      "Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile Safari/537.36 musical_ly_2023 trill BytedanceWebview/d8a21c6",
      "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile Safari/537.36 WhatsApp/2.24",
      "Mozilla/5.0 (Linux; Android 11; CUBOT NOTE 20) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36",
    ]) {
      expect(is(ua), ua).toBe(false);
    }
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
