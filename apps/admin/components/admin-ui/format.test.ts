import { describe, expect, it } from "vitest";
import { ago, date, dateTime, isolate, money, number, percent } from "./format";

it("isolate keeps a name apart from the sentence around it", () => {
  expect(isolate("متجر نور")).toBe("\u2068متجر نور\u2069");
});

describe("money", () => {
  it("writes EGP after the amount, with piastres only when they are not zero", () => {
    expect(money(1234)).toBe("1,234 EGP");
    expect(money(1234.5)).toBe("1,234.50 EGP");
    expect(money("250.00")).toBe("250 EGP");
    expect(money(0)).toBe("0 EGP");
    expect(money(-0.03, "USD")).toBe("-0.03 USD");
  });

  it("rounds to a whole piastre and never shows minus zero", () => {
    expect(money(10.999)).toBe("11 EGP");
    expect(money(-0.001)).toBe("0 EGP");
  });

  it("shows a dash when there is no amount", () => {
    for (const empty of [null, undefined, "", "abc", Number.NaN]) expect(money(empty)).toBe("—");
  });
});

describe("number and percent", () => {
  it("formats whole numbers", () => {
    expect(number(1234567)).toBe("1,234,567");
    expect(number("12.6")).toBe("13");
    expect(number(-0.2)).toBe("0");
    expect(number(null)).toBe("—");
  });

  it("formats a percent value, or the whole-number share of a total", () => {
    expect(percent(12.34)).toBe("12.3%");
    expect(percent(50)).toBe("50%");
    expect(percent(null)).toBe("—");
    expect(percent(3, 7)).toBe("43%");
    expect(percent(0, 0)).toBe("—");
  });
});

describe("dates", () => {
  it("uses the Cairo day and a 24-hour clock", () => {
    // 22:30 UTC on Dec 24 is 00:30 on Dec 25 in Cairo.
    expect(date("2026-12-24T22:30:00Z")).toBe("Dec 25, 2026");
    expect(dateTime("2026-12-24T22:30:00Z")).toBe("Dec 25, 2026, 00:30");
    // Summer time, and the text Postgres returns.
    expect(dateTime("2026-07-01 11:05:00+00")).toBe("Jul 1, 2026, 14:05");
    // A plain day stays that day.
    expect(date("2026-12-25")).toBe("Dec 25, 2026");
  });

  it("shows a dash for a missing or broken date", () => {
    for (const format of [date, dateTime, (value: string | null) => ago(value)]) {
      expect(format(null)).toBe("—");
      expect(format("not a date")).toBe("—");
    }
  });

  it("says how long ago", () => {
    const now = Date.parse("2026-12-25T12:00:00Z");
    expect(ago("2026-12-25T11:59:40Z", now)).toBe("just now");
    expect(ago("2026-12-25T11:55:00Z", now)).toBe("5 minutes ago");
    expect(ago("2026-12-24T11:00:00Z", now)).toBe("yesterday");
  });
});
