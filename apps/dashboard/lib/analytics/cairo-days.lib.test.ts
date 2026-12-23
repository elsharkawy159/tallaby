import { describe, expect, it } from "vitest";
import { addDays, cairoToday, daysBetween, isValidDay } from "./cairo-days.lib";

describe("cairo days", () => {
  it("adds days across month and year ends and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addDays("2026-12-23", -29)).toBe("2026-11-24");
  });

  it("counts the days between two days", () => {
    expect(daysBetween("2026-12-01", "2026-12-01")).toBe(0);
    expect(daysBetween("2026-12-01", "2026-12-23")).toBe(22);
    expect(daysBetween("2026-12-23", "2026-12-01")).toBe(-22);
  });

  it("accepts only real calendar days", () => {
    expect(isValidDay("2026-12-23")).toBe(true);
    expect(isValidDay("2026-02-30")).toBe(false);
    expect(isValidDay("2026-13-01")).toBe(false);
    expect(isValidDay("26-12-23")).toBe(false);
    expect(isValidDay("2026-12-23T00:00")).toBe(false);
  });

  it("reads today in Cairo, not UTC", () => {
    // 22:30 UTC on Dec 22 is already Dec 23 in Cairo (UTC+2 in winter).
    expect(cairoToday(new Date("2026-12-22T22:30:00Z"))).toBe("2026-12-23");
    expect(cairoToday(new Date("2026-12-22T10:00:00Z"))).toBe("2026-12-22");
  });
});
