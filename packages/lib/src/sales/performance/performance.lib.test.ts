import { describe, expect, it } from "vitest";
import { FULL_TIME_RULES, PART_TIME_RULES, type PayRules } from "../rules.lib";
import { isOfPerson, monthCounts, ownMonth, teamTotal, type MonthRecord } from "./index";

const c = (registered: number, paying: number) => ({ registered, paying });
/** January 2026, worked whole, everything approved. */
const record = (values: Partial<MonthRecord> = {}): MonthRecord => {
  const all = values.all ?? c(0, 0);
  return { month: "2026-01", periods: [{ joinedOn: "2025-06-01", endedOn: null }], rules: PART_TIME_RULES, all, approved: all, paidSince: 0, ...values };
};
const withTargets = (rules: PayRules, target: number): PayRules => ({ ...rules, kpis: rules.kpis.map((kpi) => ({ ...kpi, target })) });

describe("a person's own month", () => {
  it("the owner's example: 60 registered and 30 paying bring 450 + 1,050 + 600", () => {
    expect(ownMonth(record({ all: c(60, 30), paidSince: 7 }))).toEqual({
      month: "2026-01",
      registered: { done: 60, pending: 0, target: 50 },
      paying: { done: 30, pending: 0, target: 20 },
      share: { days: 31, of: 31, prorated: false },
      money: {
        bonus: c(45_000, 105_000),
        maxBonus: c(45_000, 105_000),
        lowered: [],
        extra: 60_000,
        approved: 210_000,
        pending: 0,
        unlock: [{ bonus: "registered", key: "paying", needs: 10, left: 0 }],
        nextExtra: { key: "paying", left: 5, amount: 30_000 },
      },
      cohort: { registered: 60, paidSince: 7 },
    });
  });

  it("30 payments of which 12 wait: the progress has all, the money is told apart", () => {
    const { paying, money } = ownMonth(record({ all: c(60, 30), approved: c(60, 18) }));
    expect(paying).toEqual({ done: 30, pending: 12, target: 20 });
    // By hand: 18 of 20 payments bring 90 % of 1,050, and open the 450. The rest waits.
    const approved = 45_000 + Math.floor((105_000 * 18) / 20);
    expect(money).toMatchObject({ bonus: c(45_000, 105_000), extra: 60_000, approved, pending: 45_000 + 105_000 + 60_000 - approved });
  });

  it("the registration bonus that only waiting payments open is waiting too", () => {
    const { money } = ownMonth(record({ all: c(50, 10), approved: c(50, 9) }));
    expect(money).toMatchObject({ approved: Math.floor((105_000 * 9) / 20), pending: 45_000 + 5_250, unlock: [{ bonus: "registered", key: "paying", needs: 10, left: 0 }] });
  });

  it("exactly at target: the whole bonus, and no extra", () => {
    expect(ownMonth(record({ all: c(50, 20) })).money).toMatchObject({ approved: 150_000, extra: 0, nextExtra: { key: "paying", left: 5, amount: 30_000 } });
  });

  it("one below the unlock, and one below a group", () => {
    expect(ownMonth(record({ all: c(50, 9) })).money).toMatchObject({ bonus: { registered: 0 }, unlock: [{ bonus: "registered", key: "paying", needs: 10, left: 1 }] });
    expect(ownMonth(record({ all: c(50, 24) })).money).toMatchObject({ extra: 0, nextExtra: { key: "paying", left: 1, amount: 30_000 } });
  });

  it("an extra with a cap: the last amount is what the cap leaves, then there is none", () => {
    const rules = { ...PART_TIME_RULES, extra: { ...PART_TIME_RULES.extra!, cap: 50_000 } };
    expect(ownMonth(record({ rules, all: c(0, 25) })).money).toMatchObject({ extra: 30_000, nextExtra: { key: "paying", left: 5, amount: 20_000 } });
    expect(ownMonth(record({ rules, all: c(0, 30) })).money).toMatchObject({ extra: 50_000, nextExtra: null });
  });

  it("a plan without an extra rule, an unlock or a registration part", () => {
    const rules: PayRules = { ...PART_TIME_RULES, extra: null, kpis: [{ key: "paying", target: 20, weight: 100 }] };
    const month = ownMonth(record({ rules, all: c(3, 20) }));
    expect(month).toMatchObject({ registered: { done: 3, target: null }, money: { bonus: c(0, 150_000), maxBonus: c(0, 150_000), unlock: null, nextExtra: null } });
  });

  it("tells every bonus that has an unlock, whichever count opens it", () => {
    const [registered, paying] = PART_TIME_RULES.kpis as [PayRules["kpis"][number], PayRules["kpis"][number]];
    const both: PayRules = { ...PART_TIME_RULES, kpis: [registered, { ...paying, unlock: { key: "registered", min: 30 } }] };
    expect(ownMonth(record({ rules: both, all: c(25, 20) })).money).toMatchObject({
      bonus: { registered: 22_500, paying: 0 },
      unlock: [{ bonus: "registered", key: "paying", needs: 10, left: 0 }, { bonus: "paying", key: "registered", needs: 30, left: 5 }],
    });
    const one: PayRules = { ...both, kpis: [{ ...registered, unlock: undefined }, both.kpis[1]!] };
    expect(ownMonth(record({ rules: one, all: c(30, 20) })).money!.unlock).toEqual([{ bonus: "paying", key: "registered", needs: 30, left: 0 }]);
  });

  it("an unlock that opens nothing isn't told: nobody is needed, or there is no bonus behind it", () => {
    const [registered, paying] = PART_TIME_RULES.kpis as [PayRules["kpis"][number], PayRules["kpis"][number]];
    const nobody: PayRules = { ...PART_TIME_RULES, kpis: [{ ...registered, unlock: { key: "paying", min: 0 } }, paying] };
    const noBonus: PayRules = { ...PART_TIME_RULES, kpis: [{ ...registered, weight: 0 }, { ...paying, weight: 100 }] };
    for (const rules of [nobody, noBonus]) expect(ownMonth(record({ rules })).money!.unlock).toBeNull();
  });

  it("an extra rule on registrations says that registrations bring it", () => {
    const rules: PayRules = { ...PART_TIME_RULES, extra: { ...PART_TIME_RULES.extra!, key: "registered" } };
    expect(ownMonth(record({ rules, all: c(52, 30) })).money).toMatchObject({ extra: 0, nextExtra: { key: "registered", left: 3, amount: 30_000 } });
  });

  it("the next amount is never more merchants away than a month can hold", () => {
    const rules = { ...withTargets(PART_TIME_RULES, 100_000), extra: { ...PART_TIME_RULES.extra!, groupSize: 100_000 } };
    expect(ownMonth(record({ rules, all: c(1, 1) })).money!.nextExtra).toBeNull();
  });

  it("no plan: counts without a target, and no money", () => {
    expect(ownMonth(record({ rules: null, all: c(3, 1) }))).toMatchObject({ registered: { done: 3, target: null }, paying: { done: 1, target: null }, money: null });
  });

  it("a target of 0 is no target, and brings nothing", () => {
    const month = ownMonth(record({ rules: withTargets(PART_TIME_RULES, 0), all: c(9, 9) }));
    expect(month).toMatchObject({ registered: { target: null }, paying: { target: null }, money: { bonus: c(0, 0), extra: 0, approved: 0, pending: 0, unlock: null, nextExtra: null } });
  });

  it("joined on the 20th: 12 of 31 days of the targets, rounded up", () => {
    const month = ownMonth(record({ periods: [{ joinedOn: "2026-01-20", endedOn: null }], all: c(20, 4) }));
    expect(month).toMatchObject({ share: { days: 12, of: 31, prorated: true }, registered: { target: 20 }, paying: { target: 8 }, money: { unlock: [{ bonus: "registered", key: "paying", needs: 4, left: 0 }] } });
    const { maxBonus } = month.money!;
    expect(maxBonus.registered + maxBonus.paying).toBe(Math.floor((150_000 * 12) / 31));
  });

  it("says the targets were reduced only when they were", () => {
    const periods = [{ joinedOn: "2026-01-20", endedOn: null }];
    const whole = monthCounts(record({ periods, rules: { ...PART_TIME_RULES, prorate: false } }));
    expect(whole).toMatchObject({ share: { days: 12, of: 31, prorated: false }, registered: { target: 50 }, paying: { target: 20 } });
    // Rounded up, 12 of 31 days of one merchant is still one.
    expect(monthCounts(record({ periods, rules: withTargets(PART_TIME_RULES, 1) }))).toMatchObject({ share: { prorated: false }, paying: { target: 1 } });
    expect(monthCounts(record({ periods, rules: null })).share).toEqual({ days: 12, of: 31, prorated: false });
  });

  it("left on the 5th and came back on the 20th: the days of both times", () => {
    expect(monthCounts(record({ periods: [{ joinedOn: "2026-01-20", endedOn: null }, { joinedOn: "2025-01-01", endedOn: "2026-01-05" }] })).share).toEqual({ days: 17, of: 31, prorated: true });
  });
});

describe("what the days worked lower", () => {
  const lowered = (joinedOn: string, rules: PayRules | null = PART_TIME_RULES) => ownMonth(record({ rules, periods: [{ joinedOn, endedOn: null }] })).money?.lowered;
  const [registered, paying] = PART_TIME_RULES.kpis as [PayRules["kpis"][number], PayRules["kpis"][number]];
  const targets = (first: number, second: number): PayRules => ({ ...PART_TIME_RULES, kpis: [{ ...registered, target: first }, { ...paying, target: second }] });

  it("joined on the 20th: both targets, the bonus and the count that opens one", () => {
    expect(lowered("2026-01-20")).toEqual(["registered", "paying", "bonus", "unlock"]);
  });

  it("the bonus alone, when both targets round back up to whole", () => {
    expect(lowered("2026-01-02", targets(10, 5))).toEqual(["bonus"]);
  });

  it("only the target that is lower", () => {
    expect(lowered("2026-01-02", targets(50, 5))).toEqual(["registered", "bonus"]);
  });

  it("the count that opens a bonus, only when it is lower and something is behind it", () => {
    // 10 of 31 days: 1 rounds back up to 1, 10 becomes 4.
    const opens = (min: number, more: Partial<typeof registered> = {}): PayRules => ({ ...PART_TIME_RULES, kpis: [{ ...registered, unlock: { key: "paying", min }, ...more }, paying] });
    expect(lowered("2026-01-22", opens(1))).not.toContain("unlock");
    expect(lowered("2026-01-22", opens(10))).toContain("unlock");
    expect(lowered("2026-01-22", opens(10, { weight: 0 }))).not.toContain("unlock");
    expect(lowered("2026-01-22", opens(0))).not.toContain("unlock");
  });

  it("nothing in a whole month, in a plan that keeps months whole, or without a plan", () => {
    expect(lowered("2026-01-01")).toEqual([]);
    expect(lowered("2026-01-20", { ...PART_TIME_RULES, prorate: false })).toEqual([]);
    expect(lowered("2026-01-20", null)).toBeUndefined();
  });

  it("no bonus is lower when none is tied to a target", () => {
    expect(lowered("2026-01-20", { ...PART_TIME_RULES, maxBonus: 0 })).toEqual(["registered", "paying"]);
    expect(lowered("2026-01-20", { ...PART_TIME_RULES, kpis: [{ ...registered, target: 0, weight: 100, unlock: undefined }, { ...paying, weight: 0 }] })).toEqual(["paying"]);
  });

  it("a manager's counts don't say a word about the bonus", () => {
    expect(JSON.stringify(monthCounts(record({ periods: [{ joinedOn: "2026-01-20", endedOn: null }] })))).not.toMatch(/bonus|lowered|money/i);
  });
});

describe("the counts of a month", () => {
  it("have no money, whatever the plan", () => {
    expect(Object.keys(monthCounts(record({ all: c(60, 30) }))).sort()).toEqual(["month", "paying", "registered", "share"]);
  });

  it("are the person's when they worked a day of it, or something was credited in it", () => {
    const before = { periods: [{ joinedOn: "2026-02-01", endedOn: null }] };
    expect([isOfPerson(record()), isOfPerson(record(before)), isOfPerson(record({ ...before, all: c(0, 1) }))]).toEqual([true, false, true]);
  });

  it("of a team: everything done, and the targets of those who have one", () => {
    const people = [record({ all: c(5, 3), approved: c(5, 1) }), record({ rules: FULL_TIME_RULES, all: c(7, 2) }), record({ rules: null, all: c(1, 1) })].map(monthCounts);
    expect(teamTotal("2026-01", people)).toEqual({ month: "2026-01", registered: { done: 13, pending: 0, target: 150 }, paying: { done: 6, pending: 2, target: 60 }, share: { days: 31, of: 31, prorated: false }, ofTarget: { registered: 12, paying: 5 } });
    expect(teamTotal("2026-02", [])).toMatchObject({ registered: { done: 0, target: null }, share: { days: 28, of: 28, prorated: false } });
  });
});
