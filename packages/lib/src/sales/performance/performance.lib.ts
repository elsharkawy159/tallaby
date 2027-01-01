/**
 * A month of the sales team in numbers (ROADMAP.md F-202d; spec, sections 5 and 7), safe on the
 * client. The counts a manager may see and the person's own money are two types, made by two
 * functions: an answer about a team has no field that could hold an amount. Every amount and
 * target comes from `calculateMonth` and `splitPending`.
 */
import type { SalesMemberStatus } from "../members.server";
import { monthShare } from "../month.lib";
import { calculateMonth, KPI_KEYS, MAX_SALES_COUNT, splitPending, type Counts, type KpiKey, type MonthResult, type MonthShare, type PayRules } from "../rules.lib";

export type KpiCount = {
  /** Progress: approved and pending together. Rejected ones don't count. */
  done: number;
  /** How many of `done` still wait to be approved. Registrations don't wait, unless an admin reopened one. */
  pending: number;
  /** What the person's share of the month leaves of the target, rounded up. Null: none is set, or it is 0. */
  target: number | null;
};

export type MonthCounts = {
  /** YYYY-MM, Cairo. The running month is what is so far. */
  month: string;
  registered: KpiCount;
  paying: KpiCount;
  /**
   * Days worked, of the days in the month. `prorated`: a target is lower because of them, so not when the
   * plan keeps its targets whole. Of a whole team: all days, as its target adds up targets that are shared already.
   */
  share: MonthShare & { prorated: boolean };
};

export type OwnMonth = MonthCounts & {
  /**
   * Piastres, or null: no plan had started in this month. `bonus`, `maxBonus`, `extra`, `unlock` and
   * `nextExtra` go by the counts of `done`, so the payments that still wait are in them.
   */
  money: null | {
    /** Both bonuses and `extra` add up to `approved` + `pending`. */
    bonus: Counts;
    maxBonus: Counts;
    /** What is lower than in a full month, because the plan goes by the days worked: a target, the most that the targets can bring, or the count that opens a bonus. */
    lowered: (KpiKey | "bonus" | "unlock")[];
    extra: number;
    /** By the approved payments alone. */
    approved: number;
    /** What the waiting ones would add. */
    pending: number;
    /** For each `bonus` that opens only once the count of `key` reaches `needs`: how many are missing, 0 once it is open. Null: there is none. */
    unlock: null | { bonus: KpiKey; key: KpiKey; needs: number; left: number }[];
    /** How many more of `key` bring the next extra amount. Null: no extra rule, or its cap is reached. */
    nextExtra: null | { key: KpiKey; left: number; amount: number };
  };
  /** Of this month's registrations, how many have paid by now: with a live payment credit of this same person, in whatever month. */
  cohort: { registered: number; paidSince: number };
};

/** A team's month: the counts of everybody in it. */
export type TeamTotal = MonthCounts & {
  /** What the people who have a target did: only this is compared with the team's target. */
  ofTarget: Counts;
};

/** One of a manager's people. Counts only. */
export type TeamPerson = {
  memberId: string;
  name: string;
  avatarUrl: string | null;
  status: SalesMemberStatus;
  month: MonthCounts;
  /** `open`, `dueToday` and `late` are of now; `contactedThisMonth` is the leads they called, wrote to or met in `month`. */
  leads: { open: number; dueToday: number; late: number; contactedThisMonth: number };
};

/** One of a manager's people whose first day is still to come, a Cairo day. */
export type LaterPerson = { memberId: string; name: string; startsOn: string };

/**
 * The leads given to a manager's people in the month, each once, by how far they got by now
 * from the moment they were given: what happened before it counts nowhere (ruling D-6). Who got
 * to a step counts for the ones before it too, as somebody may register without an invite.
 */
export type TeamFunnel = { given: number; contacted: number; invited: number; registered: number; paid: number };

/** What the database has of one person's month (`readMonth`). */
export type MonthRecord = {
  month: string;
  /** Every time they worked here, in Cairo days: someone who came back has several. */
  periods: { joinedOn: string; endedOn: string | null }[];
  rules: PayRules | null;
  /** Live credits. */
  all: Counts;
  approved: Counts;
  /** Of the registrations, how many have a live payment credit too. */
  paidSince: number;
};

const NONE: Counts = { registered: 0, paying: 0 };

/** The times never overlap, so their days add up. */
function shareOf({ month, periods }: MonthRecord): MonthShare {
  const shares = periods.map(({ joinedOn, endedOn }) => monthShare(month, joinedOn, endedOn));
  return { days: shares.reduce((sum, { days }) => sum + days, 0), of: monthShare(month, null, null).of };
}

/** Whether the month is one of theirs: they worked a day of it, or something was credited in it. */
export const isOfPerson = (record: MonthRecord): boolean => shareOf(record).days > 0 || KPI_KEYS.some((key) => record.all[key] > 0);

const kpiOf = (result: MonthResult, key: KpiKey) => result.kpis.find((kpi) => kpi.key === key);

/** The targets that the days worked make lower. Rounded up, a small one can stay whole. */
function loweredTargets(rules: PayRules | null, share: MonthShare): KpiKey[] {
  if (!rules) return [];
  const [plan, whole] = [calculateMonth(rules, NONE, share), calculateMonth(rules, NONE)];
  return KPI_KEYS.filter((key) => kpiOf(plan, key)?.target !== kpiOf(whole, key)?.target);
}

/** The counts of a month and their targets: all that a manager gets. */
export function monthCounts(record: MonthRecord): MonthCounts {
  const { month, rules, all, approved } = record;
  const share = shareOf(record);
  const plan = rules && calculateMonth(rules, NONE, share);
  const prorated = loweredTargets(rules, share).length > 0;
  const count = (key: KpiKey): KpiCount => ({ done: all[key], pending: all[key] - approved[key], target: (plan && kpiOf(plan, key)?.target) || null });
  return { month, registered: count("registered"), paying: count("paying"), share: { ...share, prorated } };
}

/** A person's own month, with their bonus. */
export function ownMonth(record: MonthRecord): OwnMonth {
  return { ...monthCounts(record), money: moneyOf(record), cohort: { registered: record.all.registered, paidSince: record.paidSince } };
}

type Money = NonNullable<OwnMonth["money"]>;

function moneyOf(record: MonthRecord): OwnMonth["money"] {
  const { rules, all, approved } = record;
  if (!rules) return null;
  const share = shareOf(record);
  const result = calculateMonth(rules, all, share);
  const split = splitPending(rules, approved, all, share);
  const whole = calculateMonth(rules, NONE);
  // What is tied to a target of 0 can't be earned, so nobody misses it.
  const lessBonus = result.kpis.some(({ key, target, max }) => target > 0 && max < kpiOf(whole, key)!.max);
  const unlock = unlockOf(rules, result, share);
  const wholeUnlock = unlockOf(rules, whole, { days: share.of, of: share.of });
  const lessNeeded = unlock?.some(({ bonus, needs }) => wholeUnlock?.some((one) => one.bonus === bonus && needs < one.needs));
  const perKpi = (field: "earned" | "max"): Counts => ({ registered: kpiOf(result, "registered")?.[field] ?? 0, paying: kpiOf(result, "paying")?.[field] ?? 0 });
  return {
    bonus: perKpi("earned"),
    maxBonus: perKpi("max"),
    lowered: [...loweredTargets(rules, share), ...(lessBonus ? (["bonus"] as const) : []), ...(lessNeeded ? (["unlock"] as const) : [])],
    extra: result.extra.earned,
    approved: split.approved.incentive,
    pending: split.pending,
    unlock,
    nextExtra: nextExtraOf(rules, all, result, share),
  };
}

function unlockOf(rules: PayRules, result: MonthResult, share: MonthShare): Money["unlock"] {
  const nobody = calculateMonth(rules, NONE, share);
  const unlocks = rules.kpis.flatMap(({ key: bonus, unlock }) => {
    const kpi = kpiOf(result, bonus)!;
    // With a target or a maximum of 0 there is no bonus to open.
    if (!unlock || kpi.target === 0 || kpi.max === 0) return [];
    // With nobody yet, all of them are missing.
    const needs = kpiOf(nobody, bonus)!.unlockLeft;
    return needs > 0 ? [{ bonus, key: unlock.key, needs, left: kpi.unlockLeft }] : [];
  });
  return unlocks.length > 0 ? unlocks : null;
}

function nextExtraOf(rules: PayRules, all: Counts, { extra }: MonthResult, share: MonthShare): Money["nextExtra"] {
  if (!rules.extra || extra.toNext === null) return null;
  const { key } = rules.extra;
  const then = all[key] + extra.toNext;
  if (then > MAX_SALES_COUNT) return null; // More than a month can hold.
  // The cap can leave less than a whole amount.
  return { key, left: extra.toNext, amount: calculateMonth(rules, { ...all, [key]: then }, share).extra.earned - extra.earned };
}

/** A team's month. Somebody without a target adds to what was done, and nothing to the target. */
export function teamTotal(month: string, people: MonthCounts[]): TeamTotal {
  const { of } = monthShare(month, null, null);
  const total = (key: KpiKey): KpiCount => {
    const sum = (field: keyof KpiCount) => people.reduce((all, person) => all + (person[key][field] ?? 0), 0);
    return { done: sum("done"), pending: sum("pending"), target: sum("target") || null };
  };
  const ofTarget = (key: KpiKey) => people.reduce((all, person) => all + (person[key].target === null ? 0 : person[key].done), 0);
  return { month, registered: total("registered"), paying: total("paying"), share: { days: of, of, prorated: false }, ofTarget: { registered: ofTarget("registered"), paying: ofTarget("paying") } };
}
