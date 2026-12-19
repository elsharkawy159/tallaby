import { describe, expect, it } from "vitest";
import { aiCreditsReset } from "./ai-credits-reset.lib";

// Saturday 2026-12-26 00:00 Cairo (UTC+2).
const RESETS_AT = "2026-12-25T22:00:00.000Z";

describe("aiCreditsReset", () => {
  it("counts whole days left, rounding up, and at least 1", () => {
    // Saturday 2026-12-19 00:00 Cairo: a full week.
    expect(aiCreditsReset(RESETS_AT, "en", new Date("2026-12-18T22:00:00Z"))?.days).toBe(7);
    // Wednesday noon Cairo: 2.5 days left reads as 3.
    expect(aiCreditsReset(RESETS_AT, "en", new Date("2026-12-23T10:00:00Z"))?.days).toBe(3);
    // One minute before: 1 day, never 0.
    expect(aiCreditsReset(RESETS_AT, "en", new Date("2026-12-25T21:59:00Z"))?.days).toBe(1);
  });

  it("shows the exact day and time in Cairo time, in both languages", () => {
    const now = new Date("2026-12-23T10:00:00Z");
    const en = aiCreditsReset(RESETS_AT, "en", now)!.date;
    const ar = aiCreditsReset(RESETS_AT, "ar", now)!.date;
    expect(en).toContain("Saturday");
    expect(en).toContain("December 26");
    expect(en).toContain("12:00");
    expect(ar).toContain("السبت");
    expect(ar).toContain("26 ديسمبر");
    // Western digits in Arabic too, like the rest of the dashboard.
    expect(ar).toContain("12:00");
  });

  it("returns null when the reset time is missing or broken", () => {
    expect(aiCreditsReset(null, "en")).toBeNull();
    expect(aiCreditsReset(undefined, "ar")).toBeNull();
    expect(aiCreditsReset("not a date", "en")).toBeNull();
  });
});
