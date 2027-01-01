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
  /** Days worked, of the days in the month. Of a whole team: all of them, as its target adds up targets that are shared already. */
  share: MonthShare;
};

export type OwnMonth = MonthCounts & {
  /** Piastres, or null: no plan had started in this month. */
  money: null | {
    /** What the counts of `done` bring, so with the payments that still wait: both bonuses and `extra` add up to `approved` + `pending`. */
    bonus: Counts;
    maxBonus: Counts;
    extra: number;
    /** By the approved payments alone. */
    approved: number;
    /** What the waiting ones would add. */
    pending: number;
    /** Paying merchants that open the registration bonus, and how many are missing. Null: it isn't closed by them. */
    unlock: { needs: number; left: number } | null;
    /** How many more bring the next extra amount. Null: no extra rule, or its cap is reached. */
    nextExtra: { left: number; amount: number } | null;
  };
  /** Of this month's registrations, how many have paid by now: with a live payment credit of this same person, in whatever month. */
  cohort: { registered: number; paidSince: number };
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

/** The leads given to a manager's people in the month, each once, by how far they got by now: every step is part of the one before. */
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

/** The counts of a month and their targets: all that a manager gets. */
export function monthCounts(record: MonthRecord): MonthCounts {
  const { month, rules, all, approved } = record;
  const share = shareOf(record);
  const plan = rules && calculateMonth(rules, NONE, share);
  const count = (key: KpiKey): KpiCount => ({ done: all[key], pending: all[key] - approved[key], target: (plan && kpiOf(plan, key)?.target) || null });
  return { month, registered: count("registered"), paying: count("paying"), share };
}

/** A person's own month, with their bonus. */
export function ownMonth(record: MonthRecord): OwnMonth {
  return { ...monthCounts(record), money: moneyOf(record), cohort: { registered: record.all.registered, paidSince: record.paidSince } };
}

function moneyOf(record: MonthRecord): OwnMonth["money"] {
  const { rules, all, approved } = record;
  if (!rules) return null;
  const share = shareOf(record);
  const result = calculateMonth(rules, all, share);
  const split = splitPending(rules, approved, all, share);
  const perKpi = (field: "earned" | "max"): Counts => ({ registered: kpiOf(result, "registered")?.[field] ?? 0, paying: kpiOf(result, "paying")?.[field] ?? 0 });
  return {
    bonus: perKpi("earned"),
    maxBonus: perKpi("max"),
    extra: result.extra.earned,
    approved: split.approved.incentive,
    pending: split.pending,
    unlock: unlockOf(rules, result, share),
    nextExtra: nextExtraOf(rules, all, result, share),
  };
}

function unlockOf(rules: PayRules, result: MonthResult, share: MonthShare) {
  const registered = kpiOf(result, "registered");
  const isByPayments = rules.kpis.find(({ key }) => key === "registered")?.unlock?.key === "paying";
  // With a target of 0 there is no bonus to open.
  if (!registered?.target || !isByPayments) return null;
  // With nobody yet, all of them are missing.
  const needs = kpiOf(calculateMonth(rules, NONE, share), "registered")!.unlockLeft;
  return needs > 0 ? { needs, left: registered.unlockLeft } : null;
}

function nextExtraOf(rules: PayRules, all: Counts, { extra }: MonthResult, share: MonthShare) {
  if (!rules.extra || extra.toNext === null) return null;
  const then = all[rules.extra.key] + extra.toNext;
  if (then > MAX_SALES_COUNT) return null; // More than a month can hold.
  // The cap can leave less than a whole amount.
  return { left: extra.toNext, amount: calculateMonth(rules, { ...all, [rules.extra.key]: then }, share).extra.earned - extra.earned };
}

/** A team's month. Somebody without a target adds to what was done, and nothing to the target. */
export function teamTotal(month: string, people: MonthCounts[]): MonthCounts {
  const { of } = monthShare(month, null, null);
  const total = (key: KpiKey): KpiCount => {
    const sum = (field: keyof KpiCount) => people.reduce((all, person) => all + (person[key][field] ?? 0), 0);
    return { done: sum("done"), pending: sum("pending"), target: sum("target") || null };
  };
  return { month, registered: total("registered"), paying: total("paying"), share: { days: of, of } };
}
