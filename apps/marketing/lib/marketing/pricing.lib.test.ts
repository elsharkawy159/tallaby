import { describe, expect, it } from "vitest";
import { MARKETING_MAX_SHOWN_USD_CENTS } from "@workspace/lib/billing";
import { ORDER_GRACE_DAYS_NEW } from "@workspace/lib/billing/order-grace";
import { estimatePlans, fillPriceTokens, basicBreakEvenOrders, basicBreakEvenOrdersShown, formatEgp, formatEgpPrice, marketingPriceVars, PRICE_TOKENS, stripBidiIsolates, orderFee, PLAN_PRICES, priceVarsWith, proBreakEvenOrders, proBreakEvenOrdersShown, suggestedPrice } from "./pricing.lib";

describe("PLAN_PRICES", () => {
  it("matches the agreed EGP prices, in piastres", () => {
    expect(PLAN_PRICES.free).toEqual({ orderFeePiastres: 200, aiCredits: 120, emails: 500 });
    expect(PLAN_PRICES.basic).toEqual({ monthlyPiastres: 49_900, aiCredits: 600, emails: 3000 });
    expect(PLAN_PRICES.pro).toEqual({ monthlyPiastres: 149_900, aiCredits: 2000, emails: 10_000 });
    expect(PLAN_PRICES.emailPack).toEqual({ emails: 1000, piastres: 8000 });
    expect(PLAN_PRICES.creditPack).toEqual({ credits: 100, piastres: 5000 });
    expect(PLAN_PRICES.topUp).toEqual({ minPiastres: 20_000, maxPiastres: 2_000_000 });
  });
});

describe("formatEgpPrice", () => {
  it("writes our own price exactly: no ≈, Latin digits, جنيه in Arabic with the number isolated", () => {
    expect(formatEgpPrice(200, "en")).toBe("2 EGP");
    expect(formatEgpPrice(49_900, "en")).toBe("499 EGP");
    expect(formatEgpPrice(2_000_000, "en")).toBe("20,000 EGP");
    expect(formatEgpPrice(150, "en")).toBe("1.5 EGP");
    expect(formatEgpPrice(149_900, "ar")).toBe("⁦1,499⁩ جنيه");
  });
});

describe("marketingPriceVars", () => {
  it("fills our price tokens in exact EGP, whatever the rate", () => {
    for (const rate of [47, 50, 53.9007]) {
      expect(marketingPriceVars(rate, "en")).toMatchObject({ orderFee: "2 EGP", basic: "499 EGP", pro: "1,499 EGP", topUpMin: "200 EGP", topUpMax: "20,000 EGP", freeAtVolume: "1,000 EGP" });
    }
    expect(marketingPriceVars(53.9007, "ar").pro).toBe("⁦1,499⁩ جنيه");
    expect(marketingPriceVars(53.9007, "ar", { isolate: false }).basic).toBe("499 جنيه");
  });

  it("never shows a dollar or a euro price of ours", () => {
    for (const locale of ["en", "ar"]) {
      const vars = marketingPriceVars(50, locale);
      for (const key of ["orderFee", "basic", "pro", "topUpMin", "topUpMax", "freeAtVolume"] as const) expect(vars[key]).not.toMatch(/[$€≈]|USD|دولار|SAR|ريال/);
    }
  });

  it("converts only a competitor's USD price, as ≈ EGP at the rate", () => {
    expect(marketingPriceVars(50, "en").shopifyBasic).toBe("≈ 1,350 EGP");
    expect(marketingPriceVars(50, "en").eoAtVolume).toBe("≈ 1,000 EGP");
    expect(marketingPriceVars(50, "en").ecStandard).toBe("599 EGP");
  });

  it("writes جنيه in Arabic with the number isolated, or plain for meta text", () => {
    expect(marketingPriceVars(53.9007, "ar").orderFee).toBe("⁦2⁩ جنيه");
    expect(marketingPriceVars(53.9007, "ar", { isolate: false }).orderFee).toBe("2 جنيه");
    expect(stripBidiIsolates("a⁦b⁩")).toBe("ab");
  });

  it("keeps tokens through PRICE_TOKENS and leaves unknown tokens in place", () => {
    expect(PRICE_TOKENS.orderFee).toBe("{orderFee}");
    expect(fillPriceTokens("{orderFee} · {other}", { orderFee: "2 EGP" })).toBe("2 EGP · {other}");
  });

  it("fills {days} from ORDER_GRACE_DAYS_NEW everywhere, never as a price token", () => {
    expect(PRICE_TOKENS.days).toBe(String(ORDER_GRACE_DAYS_NEW));
    expect(fillPriceTokens("{days} · {topUpMin}", {})).toBe(`${ORDER_GRACE_DAYS_NEW} · {topUpMin}`);
    expect(marketingPriceVars(50, "en").days).toBe(String(ORDER_GRACE_DAYS_NEW));
  });
});

describe("proBreakEvenOrders", () => {
  it("is where the order fees reach Pro's price", () => {
    expect(proBreakEvenOrders()).toBe(750);
  });
  it("is shown rounded up to a clean hundred", () => {
    expect(proBreakEvenOrdersShown()).toBe(800);
  });
});

describe("formatEgp", () => {
  it("formats Latin digits, up to two decimals", () => {
    expect(formatEgp(1445)).toBe("1,445");
    expect(formatEgp(49.8567)).toBe("49.86");
    expect(formatEgp(1.5)).toBe("1.5");
  });
});

describe("basicBreakEvenOrders", () => {
  it("is where the order fees reach Basic's price, shown rounded up to 50", () => {
    expect(basicBreakEvenOrders()).toBe(250);
    expect(basicBreakEvenOrdersShown()).toBe(250);
  });
});

describe("estimatePlans", () => {
  it("charges Free per order and Basic and Pro a flat price", () => {
    expect(estimatePlans({ orders: 100 })).toEqual({
      freePiastres: 20_000,
      basicPiastres: 49_900,
      proPiastres: 149_900,
      cheaper: "free",
      savingPiastres: 29_900,
    });
  });

  it("makes Basic cheaper past the break-even", () => {
    const estimate = estimatePlans({ orders: 2000 });
    expect(estimate.cheaper).toBe("basic");
    expect(estimate.freePiastres).toBe(400_000);
    expect(estimate.savingPiastres).toBe(350_100);
  });

  it("counts only orders: emails and packs are not in the estimate", () => {
    expect(estimatePlans({ orders: 0 })).toEqual({ freePiastres: 0, basicPiastres: 49_900, proPiastres: 149_900, cheaper: "free", savingPiastres: 49_900 });
  });

  it("treats a negative order count as none", () => {
    expect(estimatePlans({ orders: -5 }).freePiastres).toBe(0);
  });
});

describe("orderFee", () => {
  it("is the Free plan's EGP 2 for any positive order and zero for none", () => {
    expect(orderFee(150)).toBe(2);
    expect(orderFee(0)).toBe(0);
  });
});

describe("suggestedPrice", () => {
  it("matches the design's default inputs", () => {
    // (180 + 15 + 45) × 1.6 = 384, + 2 = 386 → 389
    expect(suggestedPrice({ unitCost: 180, packaging: 15, shipping: 45, marginPct: 60 })).toEqual({
      price: 389,
      cost: 240,
      fee: 2,
      profit: 147,
    });
  });

  it("treats empty and negative inputs as zero", () => {
    expect(suggestedPrice({ unitCost: Number.NaN, packaging: -4, shipping: 0, marginPct: 0 }).price).toBe(9);
  });
});

describe("MARKETING_MAX_SHOWN_USD_CENTS", () => {
  // The exchange-rate cron only clears the cached rate when an EGP figure up to this amount changes:
  // now only competitors' USD prices are converted.
  it("covers every USD amount a competitor price token shows", () => {
    const amounts: number[] = [];
    priceVarsWith((cents) => {
      amounts.push(cents);
      return "";
    });
    expect(amounts.length).toBeGreaterThan(0);
    for (const cents of amounts) {
      expect(Number.isInteger(cents)).toBe(true);
      expect(cents).toBeLessThanOrEqual(MARKETING_MAX_SHOWN_USD_CENTS);
    }
  });
});
