import { describe, expect, it } from "vitest";
import { aiCreditAllowance, isOlderPeriod, nextWeeklyCredits } from "./ai-credits.lib";

const WEEK = "w2026-12-19";

describe("aiCreditAllowance", () => {
  const base = { plan: "free" as const, planExpiresAt: null, locked: false, week: WEEK };

  it("gives Free its weekly allowance when activated", () => {
    expect(aiCreditAllowance(base)).toEqual({ plan: "free", allowance: 30, period: `free:${WEEK}`, notActivated: false, stopped: false });
  });

  it("gives the not-activated weekly allowance (3) under its own key when locked", () => {
    expect(aiCreditAllowance({ ...base, locked: true })).toEqual({ plan: "free", allowance: 3, period: `free-locked:${WEEK}`, notActivated: true, stopped: false });
    expect(aiCreditAllowance({ ...base, locked: true, trialOver: false }).allowance).toBe(3);
  });

  it("gives 0 under its own key once the trial's days are over (not activated)", () => {
    expect(aiCreditAllowance({ ...base, locked: true, trialOver: true })).toEqual({
      plan: "free",
      allowance: 0,
      period: `free-ended:${WEEK}`,
      notActivated: true,
      stopped: true,
    });
  });

  it("ignores the trial on an activated seller and on Pro", () => {
    expect(aiCreditAllowance({ ...base, locked: false, trialOver: true })).toMatchObject({ allowance: 30, period: `free:${WEEK}`, stopped: false });
    expect(aiCreditAllowance({ ...base, plan: "pro" as const, locked: true, trialOver: true })).toMatchObject({ plan: "pro", allowance: 500, stopped: false });
  });

  it("gives Growth 150 a week under a weekly key, not the renewal date, and ignores the lock", () => {
    const growth = aiCreditAllowance({ ...base, plan: "growth", planExpiresAt: "2027-01-19", locked: true, trialOver: true });
    expect(growth).toEqual({ plan: "growth", allowance: 150, period: `growth:${WEEK}`, notActivated: false, stopped: false });
  });

  it("gives Pro 500 a week under a weekly key, not the renewal date", () => {
    const pro = aiCreditAllowance({ ...base, plan: "pro" as const, planExpiresAt: "2026-12-01", locked: true });
    expect(pro).toEqual({ plan: "pro", allowance: 500, period: `pro:${WEEK}`, notActivated: false, stopped: false });
  });
});

describe("nextWeeklyCredits", () => {
  const move = (previousPeriod: string | null, remaining: number, nextPeriod: string, allowance: number, usedSinceGrant: number | null = null) =>
    nextWeeklyCredits({ previousPeriod, remaining, nextPeriod, allowance, usedSinceGrant });

  describe("switch from the monthly keys", () => {
    it("gives exactly the weekly allowance on the first weekly key: never added to leftover month credits", () => {
      // 20 of 120 left in the old Free month: exactly 30 now.
      expect(move("free:2026-12", 20, `free:${WEEK}`, 30)).toBe(30);
      // A big leftover is capped, not kept.
      expect(move("free:2026-12", 95, `free:${WEEK}`, 30)).toBe(30);
      expect(move("free-locked:2026-12", 3, `free-locked:${WEEK}`, 3)).toBe(3);
      expect(move("free-ended:2026-12", 0, `free-ended:${WEEK}`, 0)).toBe(0);
      // Old paid keys were the renewal date (or "open" for an Admin grant).
      expect(move("pro:2027-01-05T10:00:00.000Z", 1700, `pro:${WEEK}`, 500)).toBe(500);
      expect(move("pro:open", 12, `pro:${WEEK}`, 500)).toBe(500);
      expect(move("growth:2027-01-19", 400, `growth:${WEEK}`, 150)).toBe(150);
    });
  });

  it("loads the full allowance on a first load, a new week, or a new week after any plan", () => {
    expect(move(null, 0, `free-locked:${WEEK}`, 3)).toBe(3);
    expect(move("free:w2026-12-12", 1, `free-locked:${WEEK}`, 3)).toBe(3);
    expect(move("free-locked:w2026-12-12", 3, `free:${WEEK}`, 30)).toBe(30);
    expect(move("pro:w2026-12-12", 400, `free:${WEEK}`, 30)).toBe(30);
    expect(move("free:w2026-12-12", 0, `growth:${WEEK}`, 150)).toBe(150);
  });

  it("keeps nothing when the trial's days end, and activation then loads the Free allowance", () => {
    expect(move(`free-locked:${WEEK}`, 2, `free-ended:${WEEK}`, 0)).toBe(0);
    expect(move(null, 0, `free-ended:${WEEK}`, 0)).toBe(0);
    expect(move(`free-ended:${WEEK}`, 0, `free:${WEEK}`, 30)).toBe(30);
    expect(move(`free-ended:${WEEK}`, 0, `free:${WEEK}`, 30, 10)).toBe(20);
  });

  it("loads Free straight away when a locked seller activates mid-week", () => {
    expect(move(`free-locked:${WEEK}`, 2, `free:${WEEK}`, 30)).toBe(30);
  });

  it("caps instead of resetting when going locked in the same week", () => {
    expect(move(`free:${WEEK}`, 25, `free-locked:${WEEK}`, 3)).toBe(3);
    expect(move(`free:${WEEK}`, 2, `free-locked:${WEEK}`, 3)).toBe(2);
    expect(move(`free:${WEEK}`, 0, `free-locked:${WEEK}`, 3)).toBe(0);
  });

  it("caps a locked period loaded when the allowance was larger", () => {
    expect(move(`free-locked:${WEEK}`, 17, `free-locked:${WEEK}`, 3, 3)).toBe(3);
  });

  it("doesn't refill when the same week's Free comes back", () => {
    // 30 loaded, 12 used across both states: 18 is what the week still has.
    expect(move(`free-locked:${WEEK}`, 2, `free:${WEEK}`, 30, 12)).toBe(18);
    expect(move(`free-locked:${WEEK}`, 0, `free:${WEEK}`, 30, 30)).toBe(0);
    expect(move(`free-locked:${WEEK}`, 2, `free:${WEEK}`, 30, 45)).toBe(2);
  });

  describe("plan change mid-week", () => {
    it("Free to Growth: the Growth allowance replaces what is left of Free, never added on top", () => {
      // Used 20 of 30 this week on Free, 10 left: Growth loads 150, not 160.
      expect(move(`free:${WEEK}`, 10, `growth:${WEEK}`, 150)).toBe(150);
    });

    it("Free to Growth to Free to Growth in one week: the second Growth load doesn't refill", () => {
      // Growth first loaded (150); 60 used since. Back on Free: capped to Free's 30 (not kept at 90).
      expect(move(`growth:${WEEK}`, 90, `free:${WEEK}`, 30, 0)).toBe(30);
      // Growth again: what the week's Growth still has after the 60 + 5 used since it first loaded.
      expect(move(`free:${WEEK}`, 25, `growth:${WEEK}`, 150, 65)).toBe(85);
    });

    it("Growth to Pro mid-week loads Pro's allowance once; a second Pro load uses the same rule", () => {
      expect(move(`growth:${WEEK}`, 40, `pro:${WEEK}`, 500)).toBe(500);
      expect(move(`growth:${WEEK}`, 40, `pro:${WEEK}`, 500, 480)).toBe(40);
    });
  });
});

describe("isOlderPeriod (a stale `now` never moves the key back a week)", () => {
  it("a request that read the clock before Saturday 00:00 finds the row already in the new week: no move, no second grant", () => {
    expect(isOlderPeriod("free:w2026-12-26", "free:w2026-12-19")).toBe(true);
    expect(isOlderPeriod("pro:w2026-12-26", "growth:w2026-12-19")).toBe(true);
    expect(isOlderPeriod("free-locked:w2026-12-26", "free:w2026-12-19")).toBe(true);
  });

  it("moving from a legacy monthly key to the first week still happens, and grants the allowance once", () => {
    expect(isOlderPeriod("free:2026-12", "free:w2026-12-19")).toBe(false);
    expect(isOlderPeriod("pro:2026-12-01T00:00:00.000Z", "pro:w2026-12-19")).toBe(false);
    expect(nextWeeklyCredits({ previousPeriod: "free:2026-12", remaining: 90, nextPeriod: "free:w2026-12-19", allowance: 30, usedSinceGrant: null })).toBe(30);
  });

  it("the same week twice is not older (the row is already settled, nothing is granted again)", () => {
    expect(isOlderPeriod("free:w2026-12-19", "free:w2026-12-19")).toBe(false);
    expect(isOlderPeriod("free:w2026-12-19", "growth:w2026-12-19")).toBe(false);
    expect(nextWeeklyCredits({ previousPeriod: "growth:w2026-12-19", remaining: 100, nextPeriod: "free:w2026-12-19", allowance: 30, usedSinceGrant: 5 })).toBeLessThanOrEqual(30);
  });

  it("a newer week, a first load or an unreadable key is never older", () => {
    expect(isOlderPeriod("free:w2026-12-19", "free:w2026-12-26")).toBe(false);
    expect(isOlderPeriod(null, "free:w2026-12-19")).toBe(false);
    expect(isOlderPeriod("junk", "free:w2026-12-19")).toBe(false);
  });
});
