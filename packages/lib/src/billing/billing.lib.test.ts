import { describe, expect, it } from "vitest";
import {
  egpRateFromResponse,
  exchangeRateSource,
  formatEgpApprox,
  usdCentsToApproxEgp,
  addOneMonth,
  cairoMonthKey,
  cairoWeekKey,
  nextWeekResetAt,
  isPlausibleRate,
  effectivePlanId,
  addPeriod,
  isPaidActive,
  legacyUsdCentsToPiastres,
  positiveBalanceEntrySql,
  BASIC_MONTHLY_USD_CENTS,
  BASIC_MONTHLY_PIASTRES,
  CREDIT_PACK_CREDITS,
  CREDIT_PACK_PIASTRES,
  CUSTOMER_NOTIFICATIONS_ORDER_STATUS_PIASTRES,
  EMAIL_PACK_EMAILS,
  EMAIL_PACK_PIASTRES,
  FREE_ORDER_FEE_PIASTRES,
  FREE_ORDER_FEE_USD_CENTS,
  PRO_MONTHLY_PIASTRES,
  PRO_MONTHLY_USD_CENTS,
  REFERRAL_QUALIFYING_TOP_UP_PIASTRES,
  REMOVE_BRANDING_APP_PIASTRES,
  TOP_UP_MAX_PIASTRES,
  TOP_UP_MAX_USD_CENTS,
  TOP_UP_MIN_PIASTRES,
  TOP_UP_MIN_USD_CENTS,
  TOP_UP_PRESETS_PIASTRES,
  WHATSAPP_ORDER_STATUS_PIASTRES,
  minorToAmount,
  parseUsdTopUp,
  piastresToUsdCents,
  quoteTopUp,
  usdCentsToPiastres,
  usdRatesFromResponse,
} from "./billing.lib";
import { planPiastres } from "./plan-prices.lib";

const state = { marketRate: 50, taxEnabled: false, taxRateBps: 1400 };

describe("rates", () => {
  it("converts without floats drifting", () => {
    expect(usdCentsToPiastres(500, 51)).toBe(25_500);
    expect(usdCentsToPiastres(3, 50)).toBe(150);
    expect(usdCentsToPiastres(1, 50.0001)).toBe(51);
    expect(piastresToUsdCents(50_000, 50)).toBe(1000);
    expect(piastresToUsdCents(500, 50)).toBe(10);
  });

  it("rejects implausible rates", () => {
    expect(isPlausibleRate(50)).toBe(true);
    expect(isPlausibleRate(0.02)).toBe(false);
    expect(isPlausibleRate(Number.NaN)).toBe(false);
  });
});

describe("EGP display of USD prices", () => {
  it("matches the top-up quote for whole dollars and keeps piastres under a dollar", () => {
    for (const cents of [100, 500, 2900, 4321, 100_000]) {
      expect(usdCentsToApproxEgp(cents, 53.9007)).toBe(quoteTopUp(cents, { ...state, marketRate: 53.9007 })!.basePiastres / 100);
    }
    expect(usdCentsToApproxEgp(2900, 53.9007)).toBe(1563);
    expect(usdCentsToApproxEgp(3, 53.9007)).toBe(1.62);
    expect(usdCentsToApproxEgp(3, 54.2)).toBe(1.63);
    expect(usdCentsToApproxEgp(-500, 50)).toBe(-250);
    expect(usdCentsToApproxEgp(0, 50)).toBe(0);
  });

  it("formats with ≈, Latin digits and en-US grouping", () => {
    expect(formatEgpApprox(3, 54.2, "en")).toBe("≈ 1.63 EGP");
    expect(formatEgpApprox(2900, 54.2, "en")).toBe("≈ 1,571 EGP");
    expect(formatEgpApprox(50, 50, "en")).toBe("≈ 25.00 EGP");
    expect(formatEgpApprox(-500, 50, "en")).toBe("≈ -250 EGP");
    expect(formatEgpApprox(0, 50, "en")).toBe("0 EGP");
  });

  it("isolates only the number in Arabic, so ≈ stays to its right", () => {
    expect(formatEgpApprox(3, 54.2, "ar")).toBe("≈ \u20661.63\u2069 جنيه");
    expect(formatEgpApprox(100_000, 50, "ar")).toBe("≈ \u206650,000\u2069 جنيه");
    expect(formatEgpApprox(-3, 50, "ar")).toBe("≈ \u2066-1.50\u2069 جنيه");
    expect(formatEgpApprox(0, 50, "ar")).toBe("\u20660\u2069 جنيه");
  });
});

describe("top-up quote", () => {
  it("prices $5 at the market rate, with no margin and no tax while tax is off", () => {
    expect(quoteTopUp(500, state)).toEqual({
      usdCents: 500,
      rate: 50,
      basePiastres: 25_000,
      taxPiastres: 0,
      totalPiastres: 25_000,
    });
  });

  it("rounds the EGP down to a whole pound, never up", () => {
    // $30 at 49.0523 is 1471.57 EGP.
    expect(quoteTopUp(3000, { ...state, marketRate: 49.0523 })!.totalPiastres).toBe(147_100);
  });

  it("adds 14% once when tax is on, in whole pounds", () => {
    const quote = quoteTopUp(500, { ...state, taxEnabled: true })!;
    expect(quote.taxPiastres).toBe(3500);
    expect(quote.totalPiastres).toBe(28_500);
  });

  it("can't quote before there is a rate", () => {
    expect(quoteTopUp(500, { ...state, marketRate: null })).toBeNull();
  });
});

describe("parseUsdTopUp", () => {
  it("accepts $5 to $1,000", () => {
    expect(parseUsdTopUp("5")).toEqual({ success: true, usdCents: 500 });
    expect(parseUsdTopUp(1000)).toEqual({ success: true, usdCents: 100_000 });
    expect(parseUsdTopUp("12,50")).toEqual({ success: true, usdCents: 1250 });
  });

  it("refuses anything else", () => {
    expect(parseUsdTopUp("4.99")).toEqual({ success: false, error: "too_small" });
    expect(parseUsdTopUp("1000.01")).toEqual({ success: false, error: "too_large" });
    expect(parseUsdTopUp("abc")).toEqual({ success: false, error: "invalid" });
    expect(parseUsdTopUp("-5")).toEqual({ success: false, error: "invalid" });
    expect(parseUsdTopUp(null)).toEqual({ success: false, error: "invalid" });
  });
});

describe("plan dates", () => {
  const now = new Date("2026-11-10T00:00:00Z");

  it("is Pro only on the pro plan and inside the paid period", () => {
    expect(isPaidActive({ plan: "free" }, now)).toBe(false);
    expect(isPaidActive({ plan: "pro", planExpiresAt: "2026-12-01T00:00:00Z" }, now)).toBe(true);
    expect(isPaidActive({ plan: "pro", planExpiresAt: "2026-11-01T00:00:00Z" }, now)).toBe(false);
  });

  it("keeps Pro during grace", () => {
    expect(
      isPaidActive({ plan: "pro", planExpiresAt: "2026-11-09T00:00:00Z", planGraceUntil: "2026-11-12T00:00:00Z" }, now),
    ).toBe(true);
  });

  it("treats no end date as an open-ended grant", () => {
    expect(isPaidActive({ plan: "pro" }, now)).toBe(true);
  });

  it("adds a month without spilling over", () => {
    expect(addOneMonth(new Date("2026-01-31T10:00:00Z")).toISOString()).toBe("2026-02-28T10:00:00.000Z");
    expect(addOneMonth(new Date("2026-11-03T10:00:00Z")).toISOString()).toBe("2026-12-03T10:00:00.000Z");
  });
});

describe("helpers", () => {
  it("formats ledger amounts", () => {
    expect(minorToAmount(3)).toBe("0.03");
    expect(minorToAmount(2900)).toBe("29.00");
  });

  it("uses the Cairo month", () => {
    expect(cairoMonthKey(new Date("2026-10-31T22:30:00Z"))).toBe("2026-11");
    expect(cairoMonthKey(new Date("2026-10-31T20:00:00Z"))).toBe("2026-10");
  });
});

describe("Cairo week (weekly AI credits, Saturday 00:00 Cairo)", () => {
  it("keeps one key from Saturday 00:00 to Friday 23:59 Cairo and changes at Saturday 00:00", () => {
    // Winter (UTC+2): Saturday 2026-12-19 00:00 Cairo = 2026-12-18T22:00Z.
    expect(cairoWeekKey(new Date("2026-12-12T22:00:00Z"))).toBe("w2026-12-12"); // Sat 00:00
    expect(cairoWeekKey(new Date("2026-12-16T10:00:00Z"))).toBe("w2026-12-12"); // Wed
    expect(cairoWeekKey(new Date("2026-12-18T21:59:00Z"))).toBe("w2026-12-12"); // Fri 23:59
    expect(cairoWeekKey(new Date("2026-12-18T22:00:00Z"))).toBe("w2026-12-19"); // Sat 00:00
    expect(cairoWeekKey(new Date("2026-12-25T21:59:59Z"))).toBe("w2026-12-19"); // Fri 23:59:59
  });

  it("is unique across a year boundary", () => {
    // Saturday 2027-01-02 00:00 Cairo = 2027-01-01T22:00Z; the week before starts 2026-12-26.
    expect(cairoWeekKey(new Date("2027-01-01T21:59:00Z"))).toBe("w2026-12-26");
    expect(cairoWeekKey(new Date("2027-01-01T22:00:00Z"))).toBe("w2027-01-02");
  });

  it("handles the weeks with an Egypt DST change", () => {
    // Summer time starts Friday 2026-04-24 00:00 (to 01:00): Saturday 04-25 00:00 Cairo = 04-24T21:00Z (UTC+3).
    expect(cairoWeekKey(new Date("2026-04-17T22:00:00Z"))).toBe("w2026-04-18"); // Sat 04-18 00:00, UTC+2
    expect(cairoWeekKey(new Date("2026-04-24T20:59:00Z"))).toBe("w2026-04-18"); // Fri 23:59, UTC+3
    expect(cairoWeekKey(new Date("2026-04-24T21:00:00Z"))).toBe("w2026-04-25");
    // Summer time ends Thursday 2026-10-29 24:00 (to 23:00): Saturday 10-31 00:00 Cairo = 10-30T22:00Z (UTC+2).
    expect(cairoWeekKey(new Date("2026-10-23T21:00:00Z"))).toBe("w2026-10-24"); // Sat 10-24 00:00, UTC+3
    expect(cairoWeekKey(new Date("2026-10-30T21:59:00Z"))).toBe("w2026-10-24");
    expect(cairoWeekKey(new Date("2026-10-30T22:00:00Z"))).toBe("w2026-10-31");
  });

  it("gives the next Saturday 00:00 Cairo, strictly after the instant", () => {
    expect(nextWeekResetAt(new Date("2026-12-16T10:00:00Z")).toISOString()).toBe("2026-12-18T22:00:00.000Z");
    expect(nextWeekResetAt(new Date("2026-12-18T21:59:59Z")).toISOString()).toBe("2026-12-18T22:00:00.000Z");
    // Exactly at the boundary: the new week has started, so the next reset is a week later.
    expect(nextWeekResetAt(new Date("2026-12-18T22:00:00Z")).toISOString()).toBe("2026-12-25T22:00:00.000Z");
    // Across DST changes the instant moves by an hour; the Cairo time stays 00:00.
    expect(nextWeekResetAt(new Date("2026-04-20T12:00:00Z")).toISOString()).toBe("2026-04-24T21:00:00.000Z");
    expect(nextWeekResetAt(new Date("2026-10-26T12:00:00Z")).toISOString()).toBe("2026-10-30T22:00:00.000Z");
  });
});

describe("exchange rate source", () => {
  it("uses the keyed endpoint only when a key is set", () => {
    expect(exchangeRateSource("abc").url).toBe("https://v6.exchangerate-api.com/v6/abc/latest/USD");
    expect(exchangeRateSource("  ").url).toBe("https://open.er-api.com/v6/latest/USD");
    expect(exchangeRateSource(undefined).source).toBe("open.er-api.com");
  });

  it("reads EGP from either response shape and refuses bad answers", () => {
    expect(egpRateFromResponse({ result: "success", rates: { EGP: 50 } })).toBe(50);
    expect(egpRateFromResponse({ result: "success", conversion_rates: { EGP: 51 } })).toBe(51);
    expect(egpRateFromResponse({ result: "error", rates: { EGP: 50 } })).toBeNull();
    expect(egpRateFromResponse({ result: "success", rates: { EGP: 0 } })).toBeNull();
    expect(egpRateFromResponse(null)).toBeNull();
  });

  it("reads the asked-for USD rates from either shape and drops bad ones", () => {
    const codes = ["SAR", "KWD", "IQD", "EUR", "XYZ"];
    expect(
      usdRatesFromResponse({ result: "success", rates: { SAR: 3.75, KWD: 0.307, IQD: 1310, EUR: "0.92", GBP: 0.78 } }, codes),
    ).toEqual({ SAR: 3.75, KWD: 0.307, IQD: 1310, EUR: 0.92 });
    expect(usdRatesFromResponse({ result: "success", conversion_rates: { SAR: 3.75 } }, codes)).toEqual({ SAR: 3.75 });
    expect(usdRatesFromResponse({ result: "success", rates: { SAR: 0, KWD: -1, IQD: 1e9, EUR: null } }, codes)).toEqual({});
    expect(usdRatesFromResponse({ result: "error", rates: { SAR: 3.75 } }, codes)).toEqual({});
    expect(usdRatesFromResponse(null, codes)).toEqual({});
    expect(usdRatesFromResponse({ result: "success", rates: "nope" }, codes)).toEqual({});
  });
});

describe("effectivePlanId", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  it("is the paid plan while active or in grace, free once past grace", () => {
    expect(effectivePlanId({ plan: "basic", planExpiresAt: "2026-12-20T00:00:00Z" }, now)).toBe("basic");
    expect(effectivePlanId({ plan: "pro", planExpiresAt: "2026-12-01T00:00:00Z", planGraceUntil: "2026-12-12T00:00:00Z" }, now)).toBe("pro");
    expect(effectivePlanId({ plan: "basic", planExpiresAt: "2026-12-01T00:00:00Z" }, now)).toBe("free");
    expect(effectivePlanId({ plan: "free" }, now)).toBe("free");
    expect(effectivePlanId({ plan: null }, now)).toBe("free");
  });
  it("is true for both paid plans in isPaidActive", () => {
    expect(isPaidActive({ plan: "basic" }, now)).toBe(true);
    expect(isPaidActive({ plan: "free" }, now)).toBe(false);
    expect(isPaidActive({ plan: "pro" }, now)).toBe(true);
  });
  it("is free once the grace period has passed too", () => {
    expect(
      effectivePlanId({ plan: "basic", planExpiresAt: "2026-12-01T00:00:00Z", planGraceUntil: "2026-12-04T00:00:00Z" }, now),
    ).toBe("free");
    expect(effectivePlanId({ plan: "pro", planExpiresAt: null, planGraceUntil: "2026-12-04T00:00:00Z" }, now)).toBe("free");
  });
  it("treats a null end date as an open-ended grant", () => {
    expect(effectivePlanId({ plan: "pro", planExpiresAt: null, planGraceUntil: null }, now)).toBe("pro");
    expect(effectivePlanId({ plan: "basic", planExpiresAt: null }, now)).toBe("basic");
  });
  it("reads an unknown plan id as free", () => {
    expect(effectivePlanId({ plan: "enterprise", planExpiresAt: "2027-01-01T00:00:00Z" }, now)).toBe("free");
    expect(isPaidActive({ plan: "enterprise" }, now)).toBe(false);
  });
  it("prices Basic monthly at 1000 cents", () => {
    expect(BASIC_MONTHLY_USD_CENTS).toBe(1000);
  });
});

describe("addPeriod", () => {
  it("adds a month or a year", () => {
    expect(addPeriod(new Date("2026-01-31T00:00:00Z"), "monthly").toISOString()).toBe("2026-02-28T00:00:00.000Z");
    expect(addPeriod(new Date("2026-03-10T00:00:00Z"), "yearly").toISOString()).toBe("2027-03-10T00:00:00.000Z");
    expect(addPeriod(new Date("2028-02-29T00:00:00Z"), "yearly").toISOString()).toBe("2029-02-28T00:00:00.000Z");
  });
});

describe("EGP prices in piastres (docs/plans/egp-pricing.md)", () => {
  it("fixes the Free fee, the top-up range and the presets", () => {
    expect(FREE_ORDER_FEE_PIASTRES).toBe(200);
    expect(TOP_UP_MIN_PIASTRES).toBe(20_000);
    expect(TOP_UP_MAX_PIASTRES).toBe(2_000_000);
    expect(TOP_UP_PRESETS_PIASTRES).toEqual([20_000, 50_000, 100_000, 200_000, 500_000]);
    expect(TOP_UP_PRESETS_PIASTRES.every((amount) => amount >= TOP_UP_MIN_PIASTRES && amount <= TOP_UP_MAX_PIASTRES)).toBe(true);
    // The minimum covers 100 Free orders.
    expect(TOP_UP_MIN_PIASTRES / FREE_ORDER_FEE_PIASTRES).toBe(100);
  });

  it("prices the plans, and a year at 10 months", () => {
    expect(BASIC_MONTHLY_PIASTRES).toBe(49_900);
    expect(PRO_MONTHLY_PIASTRES).toBe(149_900);
    expect(planPiastres("basic", "monthly")).toBe(49_900);
    expect(planPiastres("basic", "yearly")).toBe(499_000);
    expect(planPiastres("pro", "monthly")).toBe(149_900);
    expect(planPiastres("pro", "yearly")).toBe(1_499_000);
  });

  it("prices packs, the affiliate threshold and the paid apps", () => {
    expect(CREDIT_PACK_CREDITS).toBe(100);
    expect(CREDIT_PACK_PIASTRES).toBe(5_000);
    expect(EMAIL_PACK_EMAILS).toBe(1000);
    expect(EMAIL_PACK_PIASTRES).toBe(8_000);
    expect(REFERRAL_QUALIFYING_TOP_UP_PIASTRES).toBe(20_000);
    expect(REMOVE_BRANDING_APP_PIASTRES).toBe(5_000);
    expect(CUSTOMER_NOTIFICATIONS_ORDER_STATUS_PIASTRES).toBe(50);
    expect(WHATSAPP_ORDER_STATUS_PIASTRES).toBe(400);
  });

  it("keeps every amount a whole number of piastres", () => {
    for (const amount of [
      FREE_ORDER_FEE_PIASTRES,
      TOP_UP_MIN_PIASTRES,
      TOP_UP_MAX_PIASTRES,
      BASIC_MONTHLY_PIASTRES,
      PRO_MONTHLY_PIASTRES,
      CREDIT_PACK_PIASTRES,
      EMAIL_PACK_PIASTRES,
      REFERRAL_QUALIFYING_TOP_UP_PIASTRES,
      REMOVE_BRANDING_APP_PIASTRES,
      CUSTOMER_NOTIFICATIONS_ORDER_STATUS_PIASTRES,
      WHATSAPP_ORDER_STATUS_PIASTRES,
      ...TOP_UP_PRESETS_PIASTRES,
    ]) {
      expect(Number.isInteger(amount)).toBe(true);
    }
  });

  it("leaves the USD wallet's prices as they are", () => {
    expect(FREE_ORDER_FEE_USD_CENTS).toBe(3);
    expect(BASIC_MONTHLY_USD_CENTS).toBe(1000);
    expect(PRO_MONTHLY_USD_CENTS).toBe(2900);
    expect(TOP_UP_MIN_USD_CENTS).toBe(500);
    expect(TOP_UP_MAX_USD_CENTS).toBe(100_000);
  });
});

describe("legacyUsdCentsToPiastres (a USD amount from before the EGP conversion)", () => {
  it("is cents x the conversion rate, rounded up to a whole piastre", () => {
    expect(legacyUsdCentsToPiastres(3, 53.9007)).toBe(162);
    expect(legacyUsdCentsToPiastres(3, "53.9007")).toBe(162);
    expect(legacyUsdCentsToPiastres(100, 50)).toBe(5000);
    expect(legacyUsdCentsToPiastres(0, 50)).toBe(0);
  });

  it("has no answer without a usable rate", () => {
    for (const rate of [null, undefined, "", 0, -3, "abc", Number.NaN]) expect(legacyUsdCentsToPiastres(3, rate)).toBeNull();
  });
});

describe("positiveBalanceEntrySql (activation by a balance that was once above zero)", () => {
  it("counts USD history and every entry since the USD switch, but not an EGP entry from before it", () => {
    const sql = positiveBalanceEntrySql("w");
    expect(sql).toContain("w.balance_after > 0");
    expect(sql).toContain("w.currency = 'USD'");
    expect(sql).toContain("w.created_at >= coalesce((SELECT b.usd_live_at FROM billing_settings b WHERE b.id), '-infinity'::timestamptz)");
  });

  it("takes the alias it is given, and nothing else", () => {
    expect(positiveBalanceEntrySql("act_u")).toContain("act_u.balance_after");
    expect(positiveBalanceEntrySql("act_u")).not.toContain("w.");
  });
});
