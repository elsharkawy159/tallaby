import { describe, expect, it } from "vitest";
import { formatPlanPrice, planLocalPrice } from "@workspace/lib/billing/plan-prices";
import { PRICE_CURRENCY_COOKIE, priceCurrencyCookieOptions, resolveCurrency } from "./currency.lib";

describe("resolveCurrency", () => {
  it("a valid cookie wins over the country", () => {
    expect(resolveCurrency({ cookie: "SAR", country: "EG" })).toBe("SAR");
    expect(resolveCurrency({ cookie: "sar", country: "EG" })).toBe("SAR");
  });
  it("ignores an invalid cookie", () => {
    expect(resolveCurrency({ cookie: "XXX", country: "EG" })).toBe("EGP");
  });
  it("falls back to the country, then USD", () => {
    expect(resolveCurrency({ country: "de" })).toBe("EUR");
    expect(resolveCurrency({ country: null })).toBe("USD");
    expect(resolveCurrency({})).toBe("USD");
  });
});

describe("priceCurrencyCookieOptions", () => {
  it("uses the cookie name", () => {
    expect(PRICE_CURRENCY_COOKIE).toBe("tl_currency");
  });
  it("shares the cookie across tallaby.com in production", () => {
    const o = priceCurrencyCookieOptions({ host: "www.tallaby.com", production: true });
    expect(o).toMatchObject({ domain: ".tallaby.com", path: "/", maxAge: 31_536_000, sameSite: "lax", secure: true, httpOnly: false });
  });
  it("is host-only on localhost and previews", () => {
    const o = priceCurrencyCookieOptions({ host: "localhost:3004", production: false });
    expect(o.domain).toBeUndefined();
    expect(o.secure).toBe(false);
    expect(priceCurrencyCookieOptions({ host: "x-git-y.vercel.app", production: true }).domain).toBeUndefined();
  });
});

describe("plan price table", () => {
  it("formats yearly prices in whole units", () => {
    expect(formatPlanPrice("EGP", planLocalPrice("EGP", "growth", "yearly"), "en")).toBe("4,990 EGP");
    expect(formatPlanPrice("USD", planLocalPrice("USD", "growth", "yearly"), "en")).toBe("$100");
  });
});
