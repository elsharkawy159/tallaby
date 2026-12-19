import { describe, expect, it } from "vitest";
import { formatPlanPrice, planLocalPrice } from "@workspace/lib/billing/plan-prices";
import {
  PRICE_CURRENCY_COOKIE,
  parsePriceCurrency,
  priceCurrencyCookieOptions,
  readCookieValue,
  resolveCurrency,
  serializePriceCurrencyCookie,
} from "./currency.lib";

describe("parsePriceCurrency", () => {
  it("accepts a supported currency in any case, else null", () => {
    expect(parsePriceCurrency(" eur ")).toBe("EUR");
    expect(parsePriceCurrency("KWD")).toBeNull();
    expect(parsePriceCurrency(undefined)).toBeNull();
  });
});

describe("readCookieValue", () => {
  it("finds one cookie in a document.cookie string", () => {
    expect(readCookieValue("a=1; tl_currency=SAR; b=2", "tl_currency")).toBe("SAR");
    expect(readCookieValue("tl_currency_x=SAR", "tl_currency")).toBeNull();
    expect(readCookieValue("", "tl_currency")).toBeNull();
  });
});

describe("serializePriceCurrencyCookie", () => {
  it("writes the switcher's choice with the cookie options", () => {
    expect(serializePriceCurrencyCookie("EGP", priceCurrencyCookieOptions({ host: "tallaby.com", production: true }))).toBe(
      "tl_currency=EGP; Path=/; Max-Age=31536000; SameSite=Lax; Domain=.tallaby.com; Secure",
    );
    expect(serializePriceCurrencyCookie("USD", priceCurrencyCookieOptions({ host: "localhost", production: false }))).toBe(
      "tl_currency=USD; Path=/; Max-Age=31536000; SameSite=Lax",
    );
  });
});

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
