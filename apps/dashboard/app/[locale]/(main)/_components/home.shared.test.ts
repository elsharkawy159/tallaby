import { describe, expect, it } from "vitest";
import { customHomeRange, homeRangeBounds, parseHomeChannel, parseHomeRange, previousHomeRangeBounds, resolveHomeChannel } from "./home.shared";

const STORE = "33333333-3333-4333-8333-333333333333";

// Wed Dec 23 2026, 12:00 in Cairo.
const NOW = new Date("2026-12-23T10:00:00Z");

describe("parseHomeRange", () => {
  it("defaults to 30 days", () => {
    expect(parseHomeRange(undefined, NOW)).toBe("30");
    expect(parseHomeRange("", NOW)).toBe("30");
    expect(parseHomeRange("14", NOW)).toBe("30");
    expect(parseHomeRange("abc", NOW)).toBe("30");
    expect(parseHomeRange("7.5", NOW)).toBe("30");
  });

  it("keeps an explicit choice", () => {
    expect(parseHomeRange("7", NOW)).toBe("7");
    expect(parseHomeRange("30", NOW)).toBe("30");
    expect(parseHomeRange(["90", "7"], NOW)).toBe("90");
  });

  it("keeps a custom period of real days, in order, not in the future, and not too long", () => {
    expect(parseHomeRange("2026-12-01_2026-12-20", NOW)).toBe("2026-12-01_2026-12-20");
    expect(parseHomeRange("2026-12-23_2026-12-23", NOW)).toBe("2026-12-23_2026-12-23");
    expect(parseHomeRange("2025-12-23_2026-12-23", NOW)).toBe("2025-12-23_2026-12-23"); // 366 days
  });

  it("falls back to the default for a bad custom period", () => {
    expect(parseHomeRange("2026-12-20_2026-12-01", NOW)).toBe("30"); // start after end
    expect(parseHomeRange("2026-12-01_2026-12-24", NOW)).toBe("30"); // ends tomorrow
    expect(parseHomeRange("2026-02-30_2026-03-05", NOW)).toBe("30"); // not a day
    expect(parseHomeRange("2025-12-22_2026-12-23", NOW)).toBe("30"); // 367 days
    expect(parseHomeRange("2026-12-01", NOW)).toBe("30"); // one date only
    expect(parseHomeRange("2026-12-01_2026-12-20_x", NOW)).toBe("30");
  });

  it("counts today as Cairo does", () => {
    // 23:30 UTC on Dec 22 is Dec 23 in Cairo, so Dec 23 is not in the future.
    expect(parseHomeRange("2026-12-23_2026-12-23", new Date("2026-12-22T23:30:00Z"))).toBe("2026-12-23_2026-12-23");
    expect(parseHomeRange("2026-12-23_2026-12-23", new Date("2026-12-22T10:00:00Z"))).toBe("30");
  });
});

describe("homeRangeBounds", () => {
  it("makes a quick period the last N days, ending today", () => {
    expect(homeRangeBounds("7", NOW)).toEqual({ start: "2026-12-17", end: "2026-12-23", days: 7, custom: false });
    expect(homeRangeBounds("30", NOW)).toEqual({ start: "2026-11-24", end: "2026-12-23", days: 30, custom: false });
  });

  it("reads a custom period's days, both included", () => {
    expect(homeRangeBounds(customHomeRange("2026-12-01", "2026-12-20"), NOW)).toEqual({ start: "2026-12-01", end: "2026-12-20", days: 20, custom: true });
    expect(homeRangeBounds("2026-12-05_2026-12-05", NOW).days).toBe(1);
  });

  it("puts the comparison period right before, with the same length", () => {
    expect(previousHomeRangeBounds(homeRangeBounds("7", NOW))).toEqual({ start: "2026-12-10", end: "2026-12-16" });
    expect(previousHomeRangeBounds(homeRangeBounds("2026-12-01_2026-12-20", NOW))).toEqual({ start: "2026-11-11", end: "2026-11-30" });
  });
});

describe("parseHomeChannel", () => {
  it("accepts all and a store id", () => {
    expect(parseHomeChannel("all")).toBe("all");
    expect(parseHomeChannel(STORE)).toBe(STORE);
    expect(parseHomeChannel([STORE, "x"])).toBe(STORE);
  });

  it("is the default (null) for none, the hidden marketplace and anything else", () => {
    expect(parseHomeChannel(undefined)).toBeNull();
    expect(parseHomeChannel("marketplace")).toBeNull();
    expect(parseHomeChannel("'; drop table orders;--")).toBeNull();
    expect(parseHomeChannel("123")).toBeNull();
  });
});

describe("resolveHomeChannel", () => {
  const OTHER = "44444444-4444-4444-8444-444444444444";

  it("keeps a store id only when it is one of the seller's stores", () => {
    expect(resolveHomeChannel(STORE, [STORE, OTHER], OTHER)).toBe(STORE);
    expect(resolveHomeChannel(STORE, [OTHER], OTHER)).toBe(OTHER);
    expect(resolveHomeChannel(STORE, [OTHER], null)).toBe("all");
  });

  it("follows the active store by default, and keeps an explicit all", () => {
    expect(resolveHomeChannel(null, [STORE, OTHER], OTHER)).toBe(OTHER);
    expect(resolveHomeChannel(null, [], null)).toBe("all");
    expect(resolveHomeChannel(null, [STORE], OTHER)).toBe("all");
    expect(resolveHomeChannel("all", [STORE], STORE)).toBe("all");
  });
});
