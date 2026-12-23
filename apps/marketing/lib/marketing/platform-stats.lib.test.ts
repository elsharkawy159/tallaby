import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import ar from "@/messages/marketing/home.ar.json";
import en from "@/messages/marketing/home.en.json";
import {
  formatStat,
  monthsSinceLaunch,
  formatMoneyStat,
  roundDownMoney,
  roundDownStat,
  roundUpStat,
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

describe("roundDownStat", () => {
  it("rounds down to a round step, exact under 10", () => {
    expect(roundDownStat(7)).toBe(7);
    expect(roundDownStat(34)).toBe(30);
    expect(roundDownStat(251)).toBe(250);
    expect(roundDownStat(1155)).toBe(1100);
    expect(roundDownStat(12_345)).toBe(12_000);
    expect(roundDownStat(0)).toBe(0);
  });
});

describe("roundDownMoney", () => {
  it("keeps two significant figures, rounded down", () => {
    expect(roundDownMoney(1_234_567)).toBe(1_200_000);
    expect(roundDownMoney(87_345)).toBe(87_000);
    expect(roundDownMoney(9876)).toBe(9800);
    expect(roundDownMoney(-1)).toBe(0);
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
    expect(toPlatformStats(null)).toEqual({ stores: null, gmv: null, orders: null });
  });

  it("shows the real store count, rounded down, with no multiplier", () => {
    expect(toPlatformStats({ stores: 1, gmv: 0, orders: 0 }).stores).toBe(1);
    expect(toPlatformStats({ stores: 34, gmv: 0, orders: 0 }).stores).toBe(30);
    expect(toPlatformStats({ stores: 0, gmv: 0, orders: 0 }).stores).toBeNull();
  });

  it("keeps only the figures that clear their floor", () => {
    expect(toPlatformStats({ stores: 77, gmv: 1_234_567, orders: 67 })).toEqual({ stores: 70, gmv: 1_200_000, orders: null });
    expect(toPlatformStats({ stores: 5, gmv: 9999, orders: 1000 })).toEqual({ stores: 5, gmv: null, orders: 1000 });
  });
});

describe("formatStat", () => {
  it("puts the plus where each language reads it", () => {
    expect(formatStat(1000, "en")).toBe("1,000+");
    expect(formatStat(1000, "ar")).toBe("+1,000");
  });
});

describe("formatMoneyStat", () => {
  it("is compact, with the plus where each language reads it", () => {
    expect(formatMoneyStat(1_200_000, "en")).toBe("1.2M+");
    expect(formatMoneyStat(1_200_000, "ar")).toBe("+1.2M");
    expect(formatMoneyStat(87_000, "en")).toBe("87K+");
    expect(formatMoneyStat(2_000_000, "en")).toBe("2M+");
    expect(formatMoneyStat(500, "en")).toBe("500+");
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
