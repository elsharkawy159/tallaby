import { describe, expect, it } from "vitest";
import type { OutsideAccount } from "../accounts/chat-account.server";
import { allowancesOf, dailyCapOf } from "./allowances.lib";

const now = new Date("2027-02-10T10:00:00Z");
const outside = (more: Partial<OutsideAccount>): OutsideAccount => ({ kind: "outside", trialEndsAt: null, plan: null, paidFrom: null, paidUntil: null, boughtReplies: 0, siteVerified: true, ...more });
const paid = (until: string, more: Partial<OutsideAccount> = {}) => outside({ plan: "start", paidFrom: "2027-01-31", paidUntil: new Date(until), ...more });

describe("allowancesOf", () => {
  it("keeps a Tallaby seller's one allowance", () => {
    expect(allowancesOf({ kind: "seller", plan: "basic" }, now)).toMatchObject([{ period: "2027-02", limit: 1000 }]);
  });

  it("gives a trial 100 replies, 20 until our code is on the website, and none before or after its days", () => {
    const ends = new Date("2027-02-12T00:00:00Z");
    expect(allowancesOf(outside({ trialEndsAt: ends }), now)).toEqual([{ period: "trial", limit: 100, resetsAt: null }]);
    expect(allowancesOf(outside({ trialEndsAt: ends, siteVerified: false }), now)[0]!.limit).toBe(20);
    expect(allowancesOf(outside({ trialEndsAt: now }), now)).toEqual([]);
    expect(allowancesOf(outside({}), now)).toEqual([]);
    // Bought replies work only with a plan.
    expect(allowancesOf(outside({ boughtReplies: 1000 }), now)).toEqual([]);
  });

  it("uses the paid month first, then the packs", () => {
    expect(allowancesOf(paid("2027-02-27T22:00:00Z", { boughtReplies: 1000 }), now)).toEqual([
      { period: "p-2027-01-31", limit: 1000, resetsAt: new Date("2027-02-27T22:00:00Z") },
      { period: "packs", limit: 1000, resetsAt: null },
    ]);
  });

  it("keeps the last month's replies for three days of grace, then closes, trial or not", () => {
    const account = paid("2027-02-07T22:00:00Z", { trialEndsAt: new Date("2027-03-01T00:00:00Z") });
    expect(allowancesOf(account, now)[0]!.period).toBe("p-2027-01-31");
    expect(allowancesOf(account, new Date("2027-02-10T21:59:59Z"))).toHaveLength(1);
    expect(allowancesOf(account, new Date("2027-02-10T22:00:00Z"))).toEqual([]);
  });
});

describe("dailyCapOf", () => {
  it("is a tenth of the month, the chosen number, or the whole trial", () => {
    const of = (period: string, ...limits: number[]) => limits.map((limit) => ({ period, limit, resetsAt: null }));
    expect([dailyCapOf(of("p-2027-01-31", 1000, 1000), null), dailyCapOf(of("2027-02", 1000), 30), dailyCapOf(of("trial", 100), null), dailyCapOf(of("trial", 100), 10), dailyCapOf([], null)]).toEqual([200, 30, 100, 10, 0]);
  });
});
