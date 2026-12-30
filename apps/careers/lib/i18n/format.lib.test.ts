import { describe, expect, it } from "vitest";
import { formatDate, formatNumber } from "./format.lib";

describe("numbers and dates", () => {
  it("uses English digits in both languages", () => {
    expect([formatNumber(1234, "ar"), formatNumber(1234, "en")]).toEqual(["1,234", "1,234"]);
    expect(formatDate("2026-03-05T10:00:00Z", "ar")).toMatch(/2026/);
  });
  it("shows the day in Cairo", () => {
    expect(formatDate("2026-03-05T23:00:00Z", "en")).toBe("6 Mar 2026");
  });
});
