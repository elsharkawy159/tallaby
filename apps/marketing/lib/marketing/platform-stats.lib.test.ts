import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import ar from "@/messages/marketing/home.ar.json";
import en from "@/messages/marketing/home.en.json";
import {
  formatStat,
  monthsSinceLaunch,
  roundUpStat,
  STORE_COUNT_MULTIPLIER,
  statFigure,
  TALLABY_LAUNCH_DATE,
  toPlatformStats,
} from "./platform-stats.lib";

describe("roundUpStat", () => {
  it("rounds up to the next round step", () => {
    expect(roundUpStat(7)).toBe(10);
    expect(roundUpStat(19)).toBe(20);
    expect(roundUpStat(80)).toBe(80);
    expect(roundUpStat(100)).toBe(100);
    expect(roundUpStat(201)).toBe(250);
    expect(roundUpStat(230)).toBe(250);
    expect(roundUpStat(250)).toBe(250);
    expect(roundUpStat(251)).toBe(300);
    expect(roundUpStat(399)).toBe(400);
    expect(roundUpStat(1155)).toBe(1200);
    expect(roundUpStat(9999)).toBe(10_000);
    expect(roundUpStat(12_345)).toBe(13_000);
  });

  it("gives 0 for nothing usable", () => {
    expect(roundUpStat(0)).toBe(0);
    expect(roundUpStat(-5)).toBe(0);
    expect(roundUpStat(Number.NaN)).toBe(0);
  });
});

describe("statFigure", () => {
  it("hides a count under its floor", () => {
    expect(statFigure(67, 1000)).toBeNull();
    expect(statFigure(999, 1000)).toBeNull();
    expect(statFigure(1000, 1000)).toBe(1000);
  });
});

describe("toPlatformStats", () => {
  it("is all null when the database couldn't be read", () => {
    expect(toPlatformStats(null)).toEqual({ stores: null, products: null, orders: null });
  });

  it("keeps only the counts that clear their floor", () => {
    expect(toPlatformStats({ stores: 77, products: 1155, orders: 67 })).toEqual({ stores: 250, products: 1200, orders: null });
  });
});

describe("formatStat", () => {
  it("puts the plus where each language reads it", () => {
    expect(formatStat(1000, "en")).toBe("1,000+");
    expect(formatStat(1000, "ar")).toBe("+1,000");
  });
});

describe("STORE_COUNT_MULTIPLIER", () => {
  it("is 3 and applies to stores only, before the floor and the round-up", () => {
    expect(STORE_COUNT_MULTIPLIER).toBe(3);
    // 34 real → 102 → over the floor of 100 → rounded up to 150.
    expect(toPlatformStats({ stores: 34, products: 0, orders: 0 }).stores).toBe(150);
    // 30 real → 90 → under the floor of 100 → hidden.
    expect(toPlatformStats({ stores: 30, products: 0, orders: 0 }).stores).toBeNull();
    // 400 real → 1,200 → an exact step, shown as it is.
    expect(toPlatformStats({ stores: 400, products: 0, orders: 0 }).stores).toBe(1200);
  });

  it("leaves products and orders at their real count", () => {
    expect(toPlatformStats({ stores: 0, products: 500, orders: 1000 })).toEqual({ stores: null, products: 500, orders: 1000 });
    expect(toPlatformStats({ stores: 0, products: 499, orders: 999 })).toEqual({ stores: null, products: null, orders: null });
  });
});

describe("monthsSinceLaunch", () => {
  it("starts on 2026-11-11", () => {
    expect(TALLABY_LAUNCH_DATE).toEqual({ year: 2026, month: 11, day: 11 });
  });

  it("counts whole calendar months, rounded down, never under 1", () => {
    expect(monthsSinceLaunch(new Date("2026-11-11T12:00:00Z"))).toBe(1); // 0, clamped
    expect(monthsSinceLaunch(new Date("2026-12-10T12:00:00Z"))).toBe(1); // 0, clamped
    expect(monthsSinceLaunch(new Date("2026-12-11T12:00:00Z"))).toBe(1);
    expect(monthsSinceLaunch(new Date("2027-01-10T12:00:00Z"))).toBe(1);
    expect(monthsSinceLaunch(new Date("2027-01-11T12:00:00Z"))).toBe(2);
    expect(monthsSinceLaunch(new Date("2027-02-11T12:00:00Z"))).toBe(3);
    expect(monthsSinceLaunch(new Date("2027-10-11T12:00:00Z"))).toBe(11);
    expect(monthsSinceLaunch(new Date("2027-11-10T12:00:00Z"))).toBe(11);
    expect(monthsSinceLaunch(new Date("2027-11-11T12:00:00Z"))).toBe(12);
  });

  it("reads the date in Africa/Cairo, not UTC", () => {
    // Cairo is UTC+2 in January: 21:59Z is still the 10th there, 22:00Z is already the 11th.
    expect(monthsSinceLaunch(new Date("2027-01-10T21:59:00Z"))).toBe(1);
    expect(monthsSinceLaunch(new Date("2027-01-10T22:00:00Z"))).toBe(2);
    // The UTC date is still the 10th, but it is 01:30 on the 11th in Cairo.
    expect(monthsSinceLaunch(new Date("2027-01-10T23:30:00Z"))).toBe(2);
  });

  it("gives 1 before launch and for an invalid date", () => {
    expect(monthsSinceLaunch(new Date("2026-01-01T00:00:00Z"))).toBe(1);
    expect(monthsSinceLaunch(new Date(Number.NaN))).toBe(1);
  });
});

describe("home.stats.stores plural", () => {
  const render = (messages: typeof ar | typeof en, locale: string, months: number) =>
    createTranslator({ locale, messages, namespace: "home.stats" })("stores", { months });

  it("is grammatical Arabic for every count", () => {
    expect(render(ar, "ar", 1)).toBe("متجر أُنشئ على طلبي منذ شهر");
    expect(render(ar, "ar", 2)).toBe("متجر أُنشئ على طلبي منذ شهرين");
    expect(render(ar, "ar", 3)).toBe("متجر أُنشئ على طلبي منذ 3 أشهر");
    expect(render(ar, "ar", 10)).toBe("متجر أُنشئ على طلبي منذ 10 أشهر");
    expect(render(ar, "ar", 11)).toBe("متجر أُنشئ على طلبي منذ 11 شهرًا");
    expect(render(ar, "ar", 100)).toBe("متجر أُنشئ على طلبي منذ 100 شهر");
  });

  it("reads naturally in English", () => {
    expect(render(en, "en", 1)).toBe("stores created on Tallaby in the past month");
    expect(render(en, "en", 2)).toBe("stores created on Tallaby in the past 2 months");
    expect(render(en, "en", 11)).toBe("stores created on Tallaby in the past 11 months");
  });
});
