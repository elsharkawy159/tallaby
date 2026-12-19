import { describe, expect, it } from "vitest";
import { parsePriceCurrency, priceCurrencyCookie, resolveCurrency } from "./price-currency.lib";

describe("plan page currency", () => {
  it("takes the cookie, else the country, else USD", () => {
    expect(resolveCurrency({ cookie: "sar", country: "EG" })).toBe("SAR");
    expect(resolveCurrency({ cookie: "GBP", country: "EG" })).toBe("EGP");
    expect(resolveCurrency({ cookie: null, country: "DE" })).toBe("EUR");
    expect(resolveCurrency({ cookie: undefined, country: null })).toBe("USD");
    expect(parsePriceCurrency(" aed ")).toBe("AED");
    expect(parsePriceCurrency("")).toBeNull();
  });

  it("shares the cookie on .tallaby.com in production only", () => {
    expect(priceCurrencyCookie("EGP", { host: "dashboard.tallaby.com", production: true })).toBe(
      "tl_currency=EGP; Path=/; Max-Age=31536000; SameSite=Lax; Domain=.tallaby.com; Secure",
    );
    expect(priceCurrencyCookie("USD", { host: "localhost:3001", production: false })).toBe(
      "tl_currency=USD; Path=/; Max-Age=31536000; SameSite=Lax",
    );
    expect(priceCurrencyCookie("USD", { host: "preview.vercel.app", production: true })).toBe(
      "tl_currency=USD; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
    );
  });
});
