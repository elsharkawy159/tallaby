import { describe, expect, it } from "vitest";

import { cairoMonth, monthBounds, monthShare, nextMonth } from "./index";

describe("cairoMonth and monthBounds", () => {
  it("bounds a Cairo month", () => {
    expect(cairoMonth(new Date("2027-01-31T21:59:59Z"))).toBe("2027-01");
    expect(cairoMonth(new Date("2027-01-31T22:00:00Z"))).toBe("2027-02");
  });

  it("follows summer time", () => {
    expect(monthBounds("2027-05")).toEqual({ start: new Date("2027-04-30T21:00:00Z"), end: new Date("2027-05-31T21:00:00Z") });
    expect(monthBounds("2027-04").start).toEqual(new Date("2027-03-31T22:00:00Z"));
    expect(monthBounds("2027-12").end).toEqual(new Date("2027-12-31T22:00:00Z"));
  });

  it("holds when the clocks go back on the last night of October", () => {
    expect(monthBounds("2024-10").end).toEqual(new Date("2024-10-31T22:00:00Z"));
    expect(cairoMonth(new Date("2024-10-31T21:30:00Z"))).toBe("2024-10");
  });

  it("every instant is in exactly one month, 2024 to 2040", () => {
    for (let month = "2024-01"; month < "2041-01"; month = nextMonth(month)) {
      const { start, end } = monthBounds(month);
      expect(cairoMonth(start)).toBe(month);
      expect(cairoMonth(new Date(end.getTime() - 1))).toBe(month);
      expect(cairoMonth(end)).toBe(nextMonth(month));
      expect(monthBounds(nextMonth(month)).start).toEqual(end);
    }
  });

  it("refuses a malformed month", () => {
    for (const month of ["2027-13", "2027-00", "2027-1", "", "2027-01-01"]) {
      expect(() => monthBounds(month)).toThrow(RangeError);
      expect(() => nextMonth(month)).toThrow(RangeError);
      expect(() => monthShare(month, null, null)).toThrow(RangeError);
    }
  });
});

describe("nextMonth", () => {
  it("crosses the year", () => {
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(nextMonth("2027-09")).toBe("2027-10");
  });
});

describe("monthShare", () => {
  it.each([
    ["no dates", null, null, 30],
    ["joined before, still here", "2026-01-15", null, 30],
    ["joined on the first day", "2027-04-01", null, 30],
    ["joined on the 21st", "2027-04-21", null, 10],
    ["joined on the last day", "2027-04-30", null, 1],
    ["joined after the month", "2027-05-01", null, 0],
    ["left on the first day", null, "2027-04-01", 1],
    ["left on the last day", null, "2027-04-30", 30],
    ["left before the month", "2026-01-15", "2027-03-31", 0],
    ["joined and left inside it", "2027-04-10", "2027-04-19", 10],
    ["joined and left on one day", "2027-04-10", "2027-04-10", 1],
    ["left before joining", "2027-04-10", "2027-04-09", 0],
  ])("%s", (_name, joinedOn, endedOn, days) => {
    expect(monthShare("2027-04", joinedOn, endedOn)).toEqual({ days, of: 30 });
  });

  it("knows how long a month is", () => {
    expect(monthShare("2027-02", null, null)).toEqual({ days: 28, of: 28 });
    expect(monthShare("2028-02", "2028-02-29", null)).toEqual({ days: 1, of: 29 });
    expect(monthShare("2027-12", null, null)).toEqual({ days: 31, of: 31 });
  });

  it("refuses a date that doesn't exist", () => {
    for (const date of ["2027-02-30", "2027-4-1", "2027-04-01T00:00:00Z", ""]) {
      expect(() => monthShare("2027-04", date, null)).toThrow(RangeError);
      expect(() => monthShare("2027-04", null, date)).toThrow(RangeError);
    }
  });
});
