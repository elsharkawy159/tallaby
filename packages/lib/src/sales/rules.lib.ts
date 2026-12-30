/**
 * The monthly bonus of the sales team (ROADMAP.md F-202d): the rules of a plan and the
 * one calculation every page, report and month close uses. Money is integer piastres.
 *
 * Exact by size: every product below is a whole number under 2^53 (about 9.007e15).
 * The largest are amount x target = 1e8 x 1e5 = 1e13, which is why `payRulesSchema`
 * and `calculateMonth` refuse anything above the two limits.
 */
import { z } from "zod";

/** EGP 1,000,000: the largest bonus, extra amount or cap a plan may hold. */
export const MAX_SALES_AMOUNT_PIASTRES = 100_000_000;
/** The largest target, unlock, group size or monthly count. */
export const MAX_SALES_COUNT = 100_000;
/** How many people can get a template in one go. */
export const MAX_PEOPLE_AT_ONCE = 50;

export const KPI_KEYS = ["registered", "paying"] as const;
export type KpiKey = (typeof KPI_KEYS)[number];

export type PayRules = {
  /** Piastres for every KPI at its target. */
  maxBonus: number;
  /** Weights are whole percents that add up to 100. The last KPI takes the rounding remainder. */
  kpis: { key: KpiKey; target: number; weight: number; unlock?: { key: KpiKey; min: number } }[];
  /** `amount` for every complete group above the KPI's target, up to `cap`. */
  extra: { key: KpiKey; groupSize: number; amount: number; cap: number | null } | null;
  /** Share targets, unlocks and the maximum bonus by the days worked in a part month. */
  prorate: boolean;
};

export type Counts = Record<KpiKey, number>;
/** Days worked out of the days in the month (`monthShare`). */
export type MonthShare = { days: number; of: number };

export type MonthResult = {
  kpis: { key: KpiKey; done: number; target: number; max: number; earned: number; locked: boolean; unlockLeft: number }[];
  /** `toNext`: how many more until the next amount, or null when there is none to reach. */
  extra: { groups: number; earned: number; toNext: number | null };
  incentive: number;
};

const kpiKeySchema = z.enum(KPI_KEYS);
const countSchema = z.number().int().min(0).max(MAX_SALES_COUNT);
const amountSchema = z.number().int().min(0).max(MAX_SALES_AMOUNT_PIASTRES);

export const payRulesSchema: z.ZodType<PayRules> = z
  .strictObject({
    maxBonus: amountSchema,
    kpis: z
      .array(
        z.strictObject({
          key: kpiKeySchema,
          target: countSchema,
          weight: z.number().int().min(0).max(100),
          unlock: z.strictObject({ key: kpiKeySchema, min: countSchema }).optional(),
        }),
      )
      .min(1)
      .max(KPI_KEYS.length),
    extra: z
      .strictObject({ key: kpiKeySchema, groupSize: countSchema.min(1), amount: amountSchema.min(1), cap: amountSchema.nullable() })
      .nullable(),
    prorate: z.boolean(),
  })
  .superRefine((rules, ctx) => {
    const keys = new Set(rules.kpis.map((kpi) => kpi.key));
    if (keys.size !== rules.kpis.length) ctx.addIssue({ code: "custom", path: ["kpis"], message: "repeated_kpi" });
    if (rules.kpis.reduce((sum, kpi) => sum + kpi.weight, 0) !== 100) ctx.addIssue({ code: "custom", path: ["kpis"], message: "weights_not_100" });
    rules.kpis.forEach((kpi, index) => {
      if (kpi.unlock && !keys.has(kpi.unlock.key)) ctx.addIssue({ code: "custom", path: ["kpis", index, "unlock", "key"], message: "unknown_kpi" });
    });
    if (rules.extra && !keys.has(rules.extra.key)) ctx.addIssue({ code: "custom", path: ["extra", "key"], message: "unknown_kpi" });
  });

/** Whole-number division: the remainder is taken off first, so the division itself is exact. */
const divideDown = (value: number, by: number) => (value - (value % by)) / by;
const divideUp = (value: number, by: number) => divideDown(value + by - 1, by);

function assertCounts(counts: Counts): void {
  for (const key of KPI_KEYS) {
    const count = counts[key];
    if (!Number.isInteger(count) || count < 0 || count > MAX_SALES_COUNT) throw new RangeError(`Invalid ${key} count`);
  }
}

function assertShare({ days, of }: MonthShare): void {
  if (!Number.isInteger(days) || !Number.isInteger(of) || of < 1 || of > 31 || days < 0 || days > of) throw new RangeError("Invalid share of a month");
}

/** One person's month. `rules` must have passed `payRulesSchema`. */
export function calculateMonth(rules: PayRules, counts: Counts, share: MonthShare = { days: 1, of: 1 }): MonthResult {
  assertCounts(counts);
  assertShare(share);
  // A month without a single day earns nothing, also when the plan doesn't share part months.
  const { days, of } = rules.prorate || share.days === 0 ? share : { days: 1, of: 1 };
  const shared = (count: number) => divideUp(count * days, of);
  const maxBonus = divideDown(rules.maxBonus * days, of);

  let left = maxBonus;
  const kpis = rules.kpis.map((kpi, index) => {
    const max = index === rules.kpis.length - 1 ? left : divideDown(maxBonus * kpi.weight, 100);
    left -= max;
    const done = counts[kpi.key];
    const target = shared(kpi.target);
    const unlockLeft = kpi.unlock ? Math.max(0, shared(kpi.unlock.min) - counts[kpi.unlock.key]) : 0;
    const locked = unlockLeft > 0;
    const earned = locked || target === 0 ? 0 : divideDown(max * Math.min(done, target), target);
    return { key: kpi.key, done, target, max, earned, locked, unlockLeft };
  });

  const extra = calculateExtra(rules.extra, kpis);
  return { kpis, extra, incentive: kpis.reduce((sum, kpi) => sum + kpi.earned, extra.earned) };
}

function calculateExtra(rule: PayRules["extra"], kpis: MonthResult["kpis"]): MonthResult["extra"] {
  const kpi = rule && kpis.find(({ key }) => key === rule.key);
  // With a target of 0 every merchant would count as "above target".
  if (!kpi || kpi.target === 0) return { groups: 0, earned: 0, toNext: null };

  const above = Math.max(0, kpi.done - kpi.target);
  const groups = divideDown(above, rule.groupSize);
  const full = groups * rule.amount;
  const earned = rule.cap === null ? full : Math.min(full, rule.cap);
  const capped = rule.cap !== null && full >= rule.cap;
  return { groups, earned, toNext: capped ? null : kpi.target + (groups + 1) * rule.groupSize - kpi.done };
}

/**
 * The approved part of a month and what the waiting payments would add. `all` counts
 * approved and pending together, so the two always add up, unlocks included.
 */
export function splitPending(rules: PayRules, approved: Counts, all: Counts, share?: MonthShare): { approved: MonthResult; pending: number } {
  if (KPI_KEYS.some((key) => approved[key] > all[key])) throw new RangeError("More approved than counted");
  const result = calculateMonth(rules, approved, share);
  return { approved: result, pending: calculateMonth(rules, all, share).incentive - result.incentive };
}

/** Starting values of the two templates (owner, 2026-12-30). Admin edits the saved copies, not these. */
export const PART_TIME_RULES: PayRules = {
  maxBonus: 150_000,
  kpis: [
    { key: "registered", target: 50, weight: 30, unlock: { key: "paying", min: 10 } },
    { key: "paying", target: 20, weight: 70 },
  ],
  extra: { key: "paying", groupSize: 5, amount: 30_000, cap: null },
  prorate: true,
};

export const FULL_TIME_RULES: PayRules = {
  maxBonus: 300_000,
  kpis: [
    { key: "registered", target: 100, weight: 30, unlock: { key: "paying", min: 20 } },
    { key: "paying", target: 40, weight: 70 },
  ],
  extra: { key: "paying", groupSize: 5, amount: 30_000, cap: null },
  prorate: true,
};
