import { describe, expect, it } from "vitest";

import {
  calculateMonth,
  FULL_TIME_RULES,
  type KpiKey,
  MAX_SALES_AMOUNT_PIASTRES,
  MAX_SALES_COUNT,
  type MonthResult,
  monthShare,
  PART_TIME_RULES,
  type PayRules,
  payRulesSchema,
  splitPending,
} from "./index";

const c = (registered: number, paying: number) => ({ registered, paying });
const extra = PART_TIME_RULES.extra!;

describe("calculateMonth", () => {
  it("pays the owner's example", () => {
    const r = calculateMonth(PART_TIME_RULES, c(60, 30));
    expect(r.kpis.map((k) => k.earned)).toEqual([45_000, 105_000]);
    expect(r.extra).toMatchObject({ groups: 2, earned: 60_000, toNext: 5 });
    expect(r.incentive).toBe(210_000);
  });

  it("full-time at target", () => {
    const r = calculateMonth(FULL_TIME_RULES, c(100, 40));
    expect(r.kpis.map((k) => k.max)).toEqual([90_000, 210_000]);
    expect(r.incentive).toBe(300_000);
  });

  it("locks the registration bonus one below", () => {
    expect(calculateMonth(PART_TIME_RULES, c(50, 9)).kpis[0]).toMatchObject({ earned: 0, locked: true, unlockLeft: 1 });
    expect(calculateMonth(PART_TIME_RULES, c(50, 10)).kpis[0]).toMatchObject({ earned: 45_000, locked: false, unlockLeft: 0 });
  });

  it("needs a complete group", () => {
    expect(calculateMonth(PART_TIME_RULES, c(50, 24)).extra).toMatchObject({ groups: 0, toNext: 1 });
    expect(calculateMonth(PART_TIME_RULES, c(50, 25)).extra.groups).toBe(1);
  });

  it("counts to the first group from below the target", () => {
    expect(calculateMonth(PART_TIME_RULES, c(0, 18)).extra).toEqual({ groups: 0, earned: 0, toNext: 7 });
  });

  it("never pays extra for a zero target", () => {
    const rules = { ...PART_TIME_RULES, kpis: PART_TIME_RULES.kpis.map((k) => ({ ...k, target: 0, unlock: undefined })) };
    const r = calculateMonth(rules, c(9, 9));
    expect(r.incentive).toBe(0);
    expect(r.extra).toEqual({ groups: 0, earned: 0, toNext: null });
  });

  it("stops the extra at its cap", () => {
    const rules = { ...PART_TIME_RULES, extra: { ...extra, cap: 50_000 } };
    expect(calculateMonth(rules, c(0, 25)).extra).toEqual({ groups: 1, earned: 30_000, toNext: 5 });
    expect(calculateMonth(rules, c(0, 30)).extra).toEqual({ groups: 2, earned: 50_000, toNext: null });
    expect(calculateMonth(rules, c(0, 90)).extra.earned).toBe(50_000);
  });

  it("works without an extra rule", () => {
    const r = calculateMonth({ ...PART_TIME_RULES, extra: null }, c(60, 30));
    expect(r.extra).toEqual({ groups: 0, earned: 0, toNext: null });
    expect(r.incentive).toBe(150_000);
  });

  it("gives the rounding remainder to the last KPI and keeps the order", () => {
    const kpis: PayRules["kpis"] = [
      { key: "paying", target: 1, weight: 33 },
      { key: "registered", target: 1, weight: 67 },
    ];
    const r = calculateMonth({ ...PART_TIME_RULES, maxBonus: 101, kpis }, c(1, 1));
    expect(r.kpis.map((k) => [k.key, k.max])).toEqual([["paying", 33], ["registered", 68]]);
  });

  it("shares a part month: 10 of 30 days", () => {
    const r = calculateMonth(PART_TIME_RULES, c(17, 7), { days: 10, of: 30 });
    expect(r.kpis.map((k) => k.target)).toEqual([17, 7]);
    expect(r.kpis[0]!.max + r.kpis[1]!.max).toBe(50_000);
    expect(r.incentive).toBe(50_000);
  });

  it("rounds the unlock up and the bonus down in a part month, and keeps the extra rule whole", () => {
    const share = { days: 10, of: 31 };
    // 150,000 x 10 / 31 = 48,387.09; the unlock is 10 x 10 / 31 = 3.2; the paying target 6.4.
    const below = calculateMonth(PART_TIME_RULES, c(17, 3), share);
    expect(below.kpis[0]!.max + below.kpis[1]!.max).toBe(48_387);
    expect(below.kpis[0]).toMatchObject({ locked: true, unlockLeft: 1 });
    expect(calculateMonth(PART_TIME_RULES, c(17, 4), share).kpis[0]!.locked).toBe(false);
    expect(calculateMonth(PART_TIME_RULES, c(17, 12), share).extra).toEqual({ groups: 1, earned: 30_000, toNext: 5 });
  });

  it("keeps full targets when the rules don't share a part month", () => {
    const rules = { ...PART_TIME_RULES, prorate: false };
    expect(calculateMonth(rules, c(17, 7), { days: 10, of: 30 })).toEqual(calculateMonth(rules, c(17, 7)));
  });

  it.each([true, false])("earns nothing in a month with no days (prorate %s)", (prorate) => {
    const share = monthShare("2027-04", "2027-05-01", null);
    const r = calculateMonth({ ...PART_TIME_RULES, prorate }, c(60, 30), share);
    expect(r.incentive).toBe(0);
    expect(r.extra).toEqual({ groups: 0, earned: 0, toNext: null });
  });

  it("someone who joined on the last day has small targets and a small bonus", () => {
    const share = monthShare("2027-04", "2027-04-30", null);
    const r = calculateMonth(PART_TIME_RULES, c(2, 1), share);
    expect(r.kpis.map((k) => k.target)).toEqual([2, 1]);
    expect(r.incentive).toBe(5_000);
  });

  it("refuses counts and shares that can't be true", () => {
    for (const bad of [-1, 1.5, Number.NaN, MAX_SALES_COUNT + 1]) {
      expect(() => calculateMonth(PART_TIME_RULES, c(bad, 0))).toThrow(RangeError);
      expect(() => calculateMonth(PART_TIME_RULES, c(0, bad))).toThrow(RangeError);
    }
    for (const share of [{ days: 31, of: 30 }, { days: -1, of: 30 }, { days: 1.5, of: 30 }, { days: 0, of: 0 }, { days: 1, of: 32 }]) {
      expect(() => calculateMonth(PART_TIME_RULES, c(1, 1), share)).toThrow(RangeError);
    }
  });

  it("stays exact at the largest values", () => {
    const max = MAX_SALES_AMOUNT_PIASTRES;
    const rules = payRulesSchema.parse({
      maxBonus: max,
      kpis: [{ key: "paying", target: MAX_SALES_COUNT, weight: 100 }],
      extra: { key: "paying", groupSize: 1, amount: max, cap: null },
      prorate: true,
    });
    for (const done of [MAX_SALES_COUNT - 1, MAX_SALES_COUNT - 7, 33_333]) {
      expect(calculateMonth(rules, c(0, done)).kpis[0]!.earned).toBe(Number((BigInt(max) * BigInt(done)) / BigInt(MAX_SALES_COUNT)));
    }
    const small = { ...rules, kpis: [{ key: "paying" as const, target: 1, weight: 100 }] };
    const r = calculateMonth(small, c(0, MAX_SALES_COUNT));
    expect(r.extra.earned).toBe(Number(BigInt(max) * BigInt(MAX_SALES_COUNT - 1)));
    expect(Number.isSafeInteger(r.incentive)).toBe(true);
  });
});

describe("splitPending", () => {
  it("approved and pending always add up", () => {
    const r = splitPending(PART_TIME_RULES, c(50, 9), c(50, 26));
    expect(r.approved.incentive + r.pending).toBe(calculateMonth(PART_TIME_RULES, c(50, 26)).incentive);
  });

  it("a pending payment that would unlock a bonus makes that bonus pending", () => {
    const r = splitPending(PART_TIME_RULES, c(50, 9), c(50, 10));
    // 1,050 x 9 / 20 = 472.50 approved; the tenth adds 52.50 and unlocks 450.
    expect(r.approved.incentive).toBe(47_250);
    expect(r.pending).toBe(5_250 + 45_000);
  });

  it("shares both sides of a part month", () => {
    const share = { days: 10, of: 30 };
    const r = splitPending(PART_TIME_RULES, c(17, 0), c(17, 7), share);
    expect(r).toMatchObject({ approved: { incentive: 0 }, pending: 50_000 });
  });

  it("refuses more approved than all", () => {
    expect(() => splitPending(PART_TIME_RULES, c(50, 10), c(50, 9))).toThrow(RangeError);
  });
});

describe("payRulesSchema", () => {
  const kpis = PART_TIME_RULES.kpis;
  const [registered, paying] = kpis as [PayRules["kpis"][number], PayRules["kpis"][number]];
  const refused = (change: object) => expect(payRulesSchema.safeParse({ ...PART_TIME_RULES, ...change }).success, JSON.stringify(change)).toBe(false);

  it("accepts the two templates unchanged", () => {
    expect(payRulesSchema.parse(PART_TIME_RULES)).toEqual(PART_TIME_RULES);
    expect(payRulesSchema.parse(FULL_TIME_RULES)).toEqual(FULL_TIME_RULES);
  });

  it("accepts zero targets, a cap and no extra", () => {
    expect(payRulesSchema.safeParse({ ...PART_TIME_RULES, kpis: kpis.map((k) => ({ ...k, target: 0 })) }).success).toBe(true);
    expect(payRulesSchema.safeParse({ ...PART_TIME_RULES, extra: { ...extra, cap: 90_000 } }).success).toBe(true);
    expect(payRulesSchema.safeParse({ ...PART_TIME_RULES, extra: null }).success).toBe(true);
  });

  it("refuses weights that don't total 100", () => {
    refused({ kpis: [registered, { ...paying, weight: 69 }] });
    refused({ kpis: [registered, { ...paying, weight: 71 }] });
    refused({ kpis: [{ ...registered, weight: 30.5 }, { ...paying, weight: 69.5 }] });
    refused({ kpis: [{ ...registered, weight: -10 }, { ...paying, weight: 110 }] });
    refused({ kpis: [] });
  });

  it("refuses a repeated KPI", () => refused({ kpis: [{ ...paying, weight: 30 }, paying] }));

  it("refuses an unlock or an extra on a KPI that isn't in the rules", () => {
    refused({ kpis: [{ ...registered, weight: 100 }], extra: null });
    refused({ kpis: [{ key: "registered", target: 50, weight: 100 }] });
    refused({ kpis: [{ ...registered, key: "leads" }, paying] });
  });

  it("refuses negative, fractional and too large numbers", () => {
    for (const bad of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, MAX_SALES_AMOUNT_PIASTRES + 1]) {
      refused({ maxBonus: bad });
      refused({ extra: { ...extra, amount: bad } });
      refused({ extra: { ...extra, cap: bad } });
    }
    for (const bad of [-1, 0.5, MAX_SALES_COUNT + 1]) {
      refused({ kpis: [{ ...registered, target: bad }, paying] });
      refused({ kpis: [{ ...registered, unlock: { key: "paying", min: bad } }, paying] });
      refused({ extra: { ...extra, groupSize: bad } });
    }
    refused({ extra: { ...extra, groupSize: 0 } });
  });

  it("refuses a field it doesn't know, so pay can't be saved inside the rules", () => {
    refused({ base: 1 });
  });
});

/** Small seeded generator (mulberry32): the same cases on every run. */
function random(seed: number) {
  let state = seed;
  return (min: number, max: number) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) % (max - min + 1));
  };
}

function randomRules(int: ReturnType<typeof random>): PayRules {
  const keys: KpiKey[] = [["registered", "paying"], ["paying", "registered"], ["registered"], ["paying"]][int(0, 3)] as KpiKey[];
  const pick = () => keys[int(0, keys.length - 1)]!;
  const first = keys.length === 1 ? 100 : int(0, 100);
  return payRulesSchema.parse({
    maxBonus: int(0, 9) === 0 ? 0 : int(1, 700_001),
    kpis: keys.map((key, i) => ({
      key,
      target: int(0, 7) === 0 ? 0 : int(1, 60),
      weight: i === 0 ? first : 100 - first,
      ...(int(0, 1) ? { unlock: { key: pick(), min: int(0, 40) } } : {}),
    })),
    extra: int(0, 4) === 0 ? null : { key: pick(), groupSize: int(1, 9), amount: int(1, 50_000), cap: int(0, 1) ? int(0, 200_000) : null },
    prorate: int(0, 3) > 0,
  });
}

const numbers = (r: MonthResult) => [
  r.incentive,
  r.extra.groups,
  r.extra.earned,
  r.extra.toNext ?? 0,
  ...r.kpis.flatMap((k) => [k.done, k.target, k.max, k.earned, k.unlockLeft]),
];

it("holds for thousands of random rules, counts and shares", () => {
  const int = random(20261230);
  for (let i = 0; i < 5_000; i++) {
    const rules = randomRules(int);
    const of = int(28, 31);
    const share = int(0, 1) ? { days: int(0, of), of } : undefined;
    const approved = c(int(0, 90), int(0, 90));
    const all = c(approved.registered + int(0, 12), approved.paying + int(0, 12));
    const result = calculateMonth(rules, all, share);
    const split = splitPending(rules, approved, all, share);
    const max = share && (rules.prorate || share.days === 0) ? Number((BigInt(rules.maxBonus) * BigInt(share.days)) / BigInt(of)) : rules.maxBonus;
    const sum = (pick: (k: MonthResult["kpis"][number]) => number) => result.kpis.reduce((total, k) => total + pick(k), 0);

    const ok =
      [...numbers(result), ...numbers(split.approved), split.pending].every((n) => Number.isSafeInteger(n) && n >= 0) &&
      sum((k) => k.max) === max &&
      sum((k) => k.earned) <= max &&
      result.kpis.every((k) => k.earned <= k.max && (!k.locked || k.earned === 0)) &&
      result.incentive === sum((k) => k.earned) + result.extra.earned &&
      split.approved.incentive + split.pending === result.incentive &&
      calculateMonth(rules, c(all.registered + 1, all.paying), share).incentive >= result.incentive &&
      calculateMonth(rules, c(all.registered, all.paying + 1), share).incentive >= result.incentive;
    if (!ok) expect.fail(JSON.stringify({ i, rules, share, approved, all, result, split }));
  }
});
