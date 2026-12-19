import { describe, expect, it } from "vitest";
import { aiCreditAllowance, nextMonthlyCredits } from "./ai-credits.lib";

describe("aiCreditAllowance", () => {
  const base = { plan: "free" as const, planExpiresAt: null, locked: false, month: "2026-11" };

  it("gives Free its normal allowance when activated", () => {
    expect(aiCreditAllowance(base)).toEqual({ plan: "free", allowance: 30, period: "free:2026-11", notActivated: false, stopped: false });
  });

  it("gives the not-activated allowance under its own key when locked", () => {
    expect(aiCreditAllowance({ ...base, locked: true })).toEqual({ plan: "free", allowance: 3, period: "free-locked:2026-11", notActivated: true, stopped: false });
    expect(aiCreditAllowance({ ...base, locked: true, trialOver: false }).allowance).toBe(3);
  });

  it("gives 0 under its own key once the trial's days are over (not activated)", () => {
    expect(aiCreditAllowance({ ...base, locked: true, trialOver: true })).toEqual({
      plan: "free",
      allowance: 0,
      period: "free-ended:2026-11",
      notActivated: true,
      stopped: true,
    });
  });

  it("ignores the trial on an activated seller and on Pro", () => {
    expect(aiCreditAllowance({ ...base, locked: false, trialOver: true })).toMatchObject({ allowance: 30, period: "free:2026-11", stopped: false });
    expect(aiCreditAllowance({ ...base, plan: "pro" as const, locked: true, trialOver: true })).toMatchObject({ plan: "pro", allowance: 500, stopped: false });
  });

  it("gives Growth its own allowance under its own key, and ignores the lock (Growth plan)", () => {
    const growth = aiCreditAllowance({ ...base, plan: "growth", planExpiresAt: "2027-01-19", locked: true, trialOver: true });
    expect(growth).toEqual({ plan: "growth", allowance: 150, period: "growth:2027-01-19", notActivated: false, stopped: false });
  });

  it("ignores the lock on Pro", () => {
    const pro = aiCreditAllowance({ ...base, plan: "pro" as const, planExpiresAt: "2026-12-01", locked: true });
    expect(pro).toEqual({ plan: "pro", allowance: 500, period: "pro:2026-12-01", notActivated: false, stopped: false });
  });
});

describe("nextMonthlyCredits", () => {
  const move = (previousPeriod: string | null, remaining: number, nextPeriod: string, allowance: number, usedSinceGrant: number | null = null) =>
    nextMonthlyCredits({ previousPeriod, remaining, nextPeriod, allowance, usedSinceGrant });

  it("keeps nothing when the trial's days end, and activation then loads the Free allowance", () => {
    expect(move("free-locked:2026-11", 4, "free-ended:2026-11", 0)).toBe(0);
    expect(move(null, 0, "free-ended:2026-11", 0)).toBe(0);
    expect(move("free-ended:2026-11", 0, "free-ended:2026-12", 0)).toBe(0);
    // Activated in the same month: the full Free allowance the first time, less what was used if the key had loaded before.
    expect(move("free-ended:2026-11", 0, "free:2026-11", 100)).toBe(100);
    expect(move("free-ended:2026-11", 0, "free:2026-11", 100, 30)).toBe(70);
  });

  it("loads the full allowance on a first load, a new month, or from Pro", () => {
    expect(move(null, 0, "free-locked:2026-11", 5)).toBe(5);
    expect(move("free:2026-10", 3, "free-locked:2026-11", 5)).toBe(5);
    expect(move("free-locked:2026-10", 3, "free:2026-11", 100)).toBe(100);
    expect(move("pro:2026-11-01", 900, "free:2026-11", 100)).toBe(100);
  });

  it("loads Free straight away when a locked seller activates mid-month", () => {
    expect(move("free-locked:2026-11", 4, "free:2026-11", 100)).toBe(100);
  });

  it("caps instead of resetting when going locked in the same month", () => {
    expect(move("free:2026-11", 80, "free-locked:2026-11", 5)).toBe(5);
    expect(move("free:2026-11", 3, "free-locked:2026-11", 5)).toBe(3);
    expect(move("free:2026-11", 0, "free-locked:2026-11", 5)).toBe(0);
  });

  it("caps a locked period loaded when the allowance was larger", () => {
    expect(move("free-locked:2026-11", 17, "free-locked:2026-11", 5, 3)).toBe(5);
  });

  it("doesn't refill when the same month's Free comes back", () => {
    // 100 loaded, 25 used across both states: 75 is what the month still has.
    expect(move("free-locked:2026-11", 4, "free:2026-11", 100, 25)).toBe(75);
    expect(move("free-locked:2026-11", 0, "free:2026-11", 100, 100)).toBe(0);
    expect(move("free-locked:2026-11", 3, "free:2026-11", 100, 140)).toBe(3);
  });
});
