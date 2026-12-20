import { describe, expect, it } from "vitest";
import { MARKETING_MAX_SHOWN_USD_CENTS, quoteTopUp } from "@workspace/lib/billing";
import { ORDER_GRACE_DAYS_NEW } from "@workspace/lib/billing/order-grace";
import { estimatePlans, estimatePlansLocal, fillPriceTokens, structuredDataPriceVars, growthBreakEvenOrders, growthBreakEvenOrdersShown, formatEgp, formatUsd, marketingPriceVars, PRICE_TOKENS, stripBidiIsolates, orderFee, PLAN_PRICES, priceVarsWith, proBreakEvenOrders, proBreakEvenOrdersShown, suggestedPrice, usdCentsToEgp, usdPriceParts } from "./pricing.lib";

describe("PLAN_PRICES", () => {
  it("matches the agreed prices", () => {
    expect(PLAN_PRICES.free).toEqual({ orderFeeCents: 3, aiCredits: 120, emails: 500 });
    expect(PLAN_PRICES.growth).toEqual({ monthlyCents: 1000, aiCredits: 600, emails: 3000 });
    expect(PLAN_PRICES.pro).toEqual({ monthlyCents: 2900, aiCredits: 2000, emails: 10_000 });
    expect(PLAN_PRICES.emailPack).toEqual({ emails: 1000, cents: 150 });
    expect(PLAN_PRICES.creditPack).toEqual({ credits: 100, cents: 100 });
    expect(PLAN_PRICES.topUp).toEqual({ minCents: 500, maxCents: 100_000 });
  });
});

describe("formatUsd", () => {
  it("shows cents only when there are any", () => {
    expect(formatUsd(3)).toBe("$0.03");
    expect(formatUsd(150)).toBe("$1.50");
    expect(formatUsd(2900)).toBe("$29");
    expect(formatUsd(100_000)).toBe("$1,000");
  });
});

describe("usdPriceParts", () => {
  it("gives cents under a dollar and dollars from one, for the plan cards' small USD line", () => {
    expect(usdPriceParts(3)).toEqual({ unit: "cent", cents: "3", dollars: "0.03" });
    expect(usdPriceParts(2900)).toEqual({ unit: "dollar", cents: "2,900", dollars: "29" });
    expect(usdPriceParts(150)).toEqual({ unit: "dollar", cents: "150", dollars: "1.50" });
  });
});

describe("marketingPriceVars", () => {
  it("fills every price token in EGP with the billing module's format (number then EGP)", () => {
    const vars = marketingPriceVars(50, "en");
    expect(vars).toMatchObject({ orderFee: "≈ 1.50 EGP", topUpMin: "≈ 250 EGP", topUpMax: "≈ 50,000 EGP" });
    for (const value of Object.values(marketingPriceVars(50, "ar"))) expect(value).not.toMatch(/[$]|USD|دولار/);
  });

  it("shows Growth and Pro at the hand-set EGP price, never a converted one", () => {
    expect(marketingPriceVars(50, "en")).toMatchObject({ growth: "499 EGP", pro: "1,499 EGP" });
    expect(marketingPriceVars(53.9007, "ar").pro).toBe("\u20661,499\u2069 جنيه");
    expect(marketingPriceVars(53.9007, "ar", { isolate: false }).growth).toBe("499 جنيه");
  });

  it("structured data shows Growth and Pro in USD, as the page renders them by default", () => {
    expect(structuredDataPriceVars(50, "en")).toMatchObject({ growth: "$10", pro: "$29", orderFee: "≈ 1.50 EGP" });
    for (const value of Object.values(structuredDataPriceVars(53.9007, "ar"))) expect(value).not.toMatch(/[⁦-⁩]/);
    expect(structuredDataPriceVars(53.9007, "ar").growth).not.toMatch(/جنيه|EGP/);
  });

  it("writes جنيه in Arabic with the number isolated, or plain for meta text", () => {
    expect(marketingPriceVars(53.9007, "ar").orderFee).toBe("≈ \u20661.62\u2069 جنيه");
    expect(marketingPriceVars(53.9007, "ar", { isolate: false }).orderFee).toBe("≈ 1.62 جنيه");
    expect(stripBidiIsolates("a\u2066b\u2069")).toBe("ab");
  });

  it("keeps tokens through PRICE_TOKENS and leaves unknown tokens in place", () => {
    expect(PRICE_TOKENS.orderFee).toBe("{orderFee}");
    expect(fillPriceTokens("{orderFee} · {other}", { orderFee: "≈ 1.50 EGP" })).toBe("≈ 1.50 EGP · {other}");
  });

  it("fills {days} from ORDER_GRACE_DAYS_NEW everywhere, never as a price token", () => {
    expect(PRICE_TOKENS.days).toBe(String(ORDER_GRACE_DAYS_NEW));
    expect(fillPriceTokens("{days} · {topUpMin}", {})).toBe(`${ORDER_GRACE_DAYS_NEW} · {topUpMin}`);
    expect(marketingPriceVars(50, "en").days).toBe(String(ORDER_GRACE_DAYS_NEW));
  });
});

describe("proBreakEvenOrders", () => {
  it("is where the order fees reach Pro's price", () => {
    expect(proBreakEvenOrders()).toBe(967);
  });
  it("is shown rounded up to a clean hundred", () => {
    expect(proBreakEvenOrdersShown()).toBe(1000);
  });
});

describe("usdCentsToEgp", () => {
  const billing = { marketRate: 49.8567, taxEnabled: false, taxRateBps: 1400 };

  it("matches /wallet's top-up quote for whole dollars", () => {
    for (const cents of [100, 500, 2900, 4321, 100_000]) {
      expect(usdCentsToEgp(cents, billing.marketRate)).toBe(quoteTopUp(cents, billing)!.basePiastres / 100);
    }
    expect(usdCentsToEgp(2900, 49.8567)).toBe(1445);
  });

  it("keeps the piastres under a dollar, rounded up", () => {
    expect(usdCentsToEgp(3, 50)).toBe(1.5);
    expect(usdCentsToEgp(3, 49.8567)).toBe(1.5);
    expect(usdCentsToEgp(3, 47.12)).toBe(1.42);
  });

  it("formats like /wallet: Latin digits, up to two decimals", () => {
    expect(formatEgp(1445)).toBe("1,445");
    expect(formatEgp(49.8567)).toBe("49.86");
    expect(formatEgp(1.5)).toBe("1.5");
  });
});

describe("growthBreakEvenOrders", () => {
  it("is where the order fees reach Growth's price, shown rounded up to 50", () => {
    expect(growthBreakEvenOrders()).toBe(334);
    expect(growthBreakEvenOrdersShown()).toBe(350);
  });
});

describe("estimatePlans", () => {
  it("charges Free per order and Growth and Pro a flat price", () => {
    expect(estimatePlans({ orders: 100 })).toEqual({
      freeCents: 300,
      growthCents: 1000,
      proCents: 2900,
      cheaper: "free",
      savingCents: 700,
    });
  });

  it("makes Growth cheaper past the break-even", () => {
    const estimate = estimatePlans({ orders: 2000 });
    expect(estimate.cheaper).toBe("growth");
    expect(estimate.freeCents).toBe(6000);
    expect(estimate.savingCents).toBe(5000);
  });

  it("counts only orders: emails and packs are not in the estimate", () => {
    expect(estimatePlans({ orders: 0 })).toEqual({ freeCents: 0, growthCents: 1000, proCents: 2900, cheaper: "free", savingCents: 1000 });
  });

  it("treats a negative order count as none", () => {
    expect(estimatePlans({ orders: -5 }).freeCents).toBe(0);
  });
});

describe("estimatePlansLocal", () => {
  it("prices Growth and Pro from the hand-set table and Free at the rate", () => {
    expect(estimatePlansLocal({ orders: 100, currency: "EGP", rate: 50 })).toEqual({ free: 150, growth: 499, pro: 1499, cheaper: "free", saving: 349 });
    expect(estimatePlansLocal({ orders: 1000, currency: "USD", rate: 1 })).toEqual({ free: 30, growth: 10, pro: 29, cheaper: "growth", saving: 20 });
  });

  it("calls it even when both cost the same", () => {
    expect(estimatePlansLocal({ orders: 1000, currency: "SAR", rate: 35 / 30 })).toMatchObject({ free: 35, growth: 35, cheaper: "same", saving: 0 });
  });
});

describe("orderFee", () => {
  it("is flat for any positive order and zero for none", () => {
    expect(orderFee(150)).toBe(5);
    expect(orderFee(0)).toBe(0);
  });
});

describe("suggestedPrice", () => {
  it("matches the design's default inputs", () => {
    // (180 + 15 + 45) × 1.6 = 384, + 5 = 389 → 389
    expect(suggestedPrice({ unitCost: 180, packaging: 15, shipping: 45, marginPct: 60 })).toEqual({
      price: 389,
      cost: 240,
      fee: 5,
      profit: 144,
    });
  });

  it("treats empty and negative inputs as zero", () => {
    expect(suggestedPrice({ unitCost: Number.NaN, packaging: -4, shipping: 0, marginPct: 0 }).price).toBe(9);
  });
});

describe("MARKETING_MAX_SHOWN_USD_CENTS", () => {
  // The exchange-rate cron only clears the cached rate when an EGP figure up to this amount changes.
  it("covers every USD amount a price token or plan card shows", () => {
    const amounts: number[] = [];
    priceVarsWith((cents) => {
      amounts.push(cents);
      return "";
    });
    const plan = PLAN_PRICES;
    amounts.push(plan.free.orderFeeCents, plan.pro.monthlyCents, plan.emailPack.cents, plan.creditPack.cents, plan.topUp.minCents, plan.topUp.maxCents);
    // The fee estimator's slider goes up to 3,000 orders a month.
    amounts.push(estimatePlans({ orders: 3000 }).freeCents);
    for (const cents of amounts) {
      expect(Number.isInteger(cents)).toBe(true);
      expect(cents).toBeLessThanOrEqual(MARKETING_MAX_SHOWN_USD_CENTS);
    }
  });
});
