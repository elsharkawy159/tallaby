import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  SELLER_REMINDERS_DAILY_CAP,
  TRIAL_EMAILS,
  TRIAL_EMAIL_STAGES,
  addCalendarDays,
  cairoDate,
  deriveSellerEmailOptOutKey,
  isTrialEmailDue,
  latestFinishedWeek,
  parseStoreSessionsReport,
  qualifiesForWeeklyInsights,
  sendBudget,
  signSellerEmailOptOutToken,
  verifySellerEmailOptOutToken,
  weeklyInsightsReferenceId,
} from "./seller-insights.lib";

const SELLER = "0b9f5c3e-6a1d-4f7e-9c2b-1a2b3c4d5e6f";
const key = deriveSellerEmailOptOutKey(Buffer.alloc(32, 7));

it("requires five orders across the seller's stores in the reported week", () => {
  const store = (current: number) => ({ orders: { current, previous: 20 } });
  expect(qualifiesForWeeklyInsights([])).toBe(false);
  expect(qualifiesForWeeklyInsights([store(4)])).toBe(false);
  expect(qualifiesForWeeklyInsights([store(2), store(3)])).toBe(true);
  expect(qualifiesForWeeklyInsights([store(6)])).toBe(true);
});

describe("send budget", () => {
  it("is what is left of the day, at most the run cap", () => {
    expect(sendBudget(15, 5, 0)).toBe(5);
    expect(sendBudget(15, 5, 12)).toBe(3);
    expect(sendBudget(15, 5, 15)).toBe(0);
    expect(sendBudget(15, 5, 40)).toBe(0);
  });
});

describe("cairo dates", () => {
  it("uses the Cairo calendar day", () => {
    // 23:30 UTC on 2026-11-25 is already 01:30 on the 26th in Cairo (UTC+2).
    expect(cairoDate(new Date("2026-11-25T23:30:00Z"))).toBe("2026-11-26");
    expect(addCalendarDays("2026-12-29", 7)).toBe("2027-01-05");
    expect(addCalendarDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("latest finished week", () => {
  const signup = "2026-11-01T10:00:00+02:00"; // Cairo day 2026-11-01

  it("is null until the first 7 Cairo days are over", () => {
    expect(latestFinishedWeek(signup, new Date("2026-11-07T21:59:00Z"))).toBeNull(); // 23:59 Cairo on day 7
  });

  it("week 1 starts on the sign-up day and has no week before it", () => {
    expect(latestFinishedWeek(signup, new Date("2026-11-07T22:00:00Z"))).toEqual({
      index: 1,
      start: "2026-11-01",
      lastDay: "2026-11-07",
      end: "2026-11-08",
      previousStart: null,
    });
  });

  it("only ever names the latest finished week", () => {
    expect(latestFinishedWeek(signup, new Date("2026-11-26T12:00:00Z"))).toEqual({
      index: 3,
      start: "2026-11-15",
      lastDay: "2026-11-21",
      end: "2026-11-22",
      previousStart: "2026-11-08",
    });
  });

  it("rejects an unreadable sign-up time", () => {
    expect(latestFinishedWeek("not a date")).toBeNull();
  });
});

describe("weekly reference id", () => {
  it("is the md5 of the type, seller and week, as a uuid (the SQL computes the same)", () => {
    const id = weeklyInsightsReferenceId(SELLER.toUpperCase(), "2026-11-15");
    const hex = createHash("md5").update(`seller_weekly_insights:${SELLER}:2026-11-15`).digest("hex");
    expect(id.replace(/-/g, "")).toBe(hex);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(weeklyInsightsReferenceId(SELLER, "2026-11-22")).not.toBe(id);
    expect(() => weeklyInsightsReferenceId("x", "2026-11-15")).toThrow();
  });
});

describe("trial emails", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const HOUR = 3_600_000;
  /** Stores that go (or went) offline `hours` from now. */
  const lock = (hours: number, over: Partial<{ activated: boolean; storeOffline: boolean; pendingReview: boolean }> = {}) => {
    const offlineAt = new Date(now.getTime() + hours * HOUR).toISOString();
    return {
      activated: false,
      pendingReview: false,
      storeOffline: hours <= 0,
      grace: { endsAt: offlineAt, firstOrderReceived: false, endedBy: null, offlineAt },
      ...over,
    };
  };
  const due = (hours: number, over = {}) => TRIAL_EMAIL_STAGES.filter((stage) => isTrialEmailDue(stage, lock(hours, over), now));

  it("one after the other: 24 hours before, when offline, 2 days later", () => {
    expect(due(24.01)).toEqual([]);
    expect(due(24)).toEqual(["soon"]);
    expect(due(0.1)).toEqual(["soon"]);
    expect(due(0)).toEqual(["offline"]);
    expect(due(-47)).toEqual(["offline"]);
    expect(due(-48)).toEqual(["offline", "reminder"]);
    expect(due(-7 * 24)).toEqual(["offline", "reminder"]);
    expect(due(-7 * 24 - 1)).toEqual(["reminder"]);
    expect(due(-10 * 24 - 1)).toEqual([]);
  });

  it("never to an activated seller or while a top-up is in review", () => {
    for (const hours of [12, 0, -72]) {
      expect(due(hours, { activated: true })).toEqual([]);
      expect(due(hours, { pendingReview: true })).toEqual([]);
    }
    expect(isTrialEmailDue("soon", { activated: true, pendingReview: false, storeOffline: false, grace: null }, now)).toBe(false);
  });

  it("the kinds' caps leave room in Resend's 100 a day", () => {
    expect(SELLER_REMINDERS_DAILY_CAP).toBeLessThanOrEqual(60);
    for (const stage of TRIAL_EMAIL_STAGES) expect(TRIAL_EMAILS[stage].dailyCap).toBeLessThan(SELLER_REMINDERS_DAILY_CAP);
  });
});

describe("opt-out token", () => {
  it("round-trips the seller id", () => {
    const token = signSellerEmailOptOutToken(SELLER, "weekly_insights", key);
    expect(verifySellerEmailOptOutToken(token, "weekly_insights", key)).toBe(SELLER);
  });

  it("rejects another key, an edited id or mac, and junk", () => {
    const token = signSellerEmailOptOutToken(SELLER, "weekly_insights", key);
    expect(verifySellerEmailOptOutToken(token, "weekly_insights", deriveSellerEmailOptOutKey(Buffer.alloc(32, 8)))).toBeNull();
    const [hex, mac] = token.split(".") as [string, string];
    const otherHex = `${hex.slice(0, -1)}${hex.endsWith("0") ? "1" : "0"}`;
    expect(verifySellerEmailOptOutToken(`${otherHex}.${mac}`, "weekly_insights", key)).toBeNull();
    const otherMac = `${mac.slice(0, -1)}${mac.endsWith("A") ? "B" : "A"}`;
    expect(verifySellerEmailOptOutToken(`${hex}.${otherMac}`, "weekly_insights", key)).toBeNull();
    for (const junk of [null, "", "abc", `${hex}`, 42]) expect(verifySellerEmailOptOutToken(junk, "weekly_insights", key)).toBeNull();
  });
});

describe("GA4 sessions per store", () => {
  const storeIds = ["s1", "s2", "s3"];
  const storeDimension = "customEvent:store_id";

  it("reads both ranges and gives 0 to stores with no row", () => {
    const report = {
      dimensionHeaders: [{ name: storeDimension }, { name: "dateRange" }],
      rows: [
        { dimensionValues: [{ value: "s1" }, { value: "current" }], metricValues: [{ value: "120" }] },
        { dimensionValues: [{ value: "s1" }, { value: "previous" }], metricValues: [{ value: "80" }] },
        { dimensionValues: [{ value: "s2" }, { value: "current" }], metricValues: [{ value: "x" }] },
        { dimensionValues: [{ value: "other" }, { value: "current" }], metricValues: [{ value: "9" }] },
      ],
    };
    const out = parseStoreSessionsReport(report, { storeIds, storeDimension, hasPrevious: true });
    expect(out.get("s1")).toEqual({ current: 120, previous: 80 });
    expect(out.get("s2")).toEqual({ current: null, previous: 0 });
    expect(out.get("s3")).toEqual({ current: 0, previous: 0 });
    expect(out.has("other")).toBe(false);
  });

  it("week 1 has one range and no previous", () => {
    const report = { dimensionHeaders: [{ name: storeDimension }], rows: [{ dimensionValues: [{ value: "s1" }], metricValues: [{ value: "5" }] }] };
    const out = parseStoreSessionsReport(report, { storeIds, storeDimension, hasPrevious: false });
    expect(out.get("s1")).toEqual({ current: 5, previous: null });
    expect(out.get("s2")).toEqual({ current: 0, previous: null });
  });
});
