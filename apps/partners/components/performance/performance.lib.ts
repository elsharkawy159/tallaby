import type { useTranslations } from "next-intl";
import { KPI_KEYS, type KpiCount, type KpiKey, type MonthCounts, type OwnMonth } from "@workspace/lib/sales";
import { formatEgp, formatList, formatNumber } from "@/lib/i18n/format.lib";

/* An employee's month in sentences (F-202d). Every amount is the server's, as `calculateMonth` made it: nothing is worked out here but how many are left to a target. */

export type Say = ReturnType<typeof useTranslations<"team.performance">>;

/** How many are missing to the target of a count; 0 without one. */
export const leftTo = ({ target, done }: Pick<KpiCount, "done" | "target">) => Math.max(0, (target ?? 0) - done);

/** Whether anything is asked for in this month. Without it there is no bonus either, whatever the plan says. */
export const hasTarget = (month: MonthCounts) => KPI_KEYS.some((key) => month[key].target !== null);

/** The bonus of one count in piastres. Null without a target, or when the plan ties no amount to it: then there is none to speak of, and not zero. */
export const bonusOf = (month: OwnMonth, key: KpiKey): number | null => (month.money && month[key].target !== null && month.money.maxBonus[key] > 0 ? month.money.bonus[key] : null);

/** What is lower than in a full month and why, or null when nothing is. */
export function shareLine({ money, share }: OwnMonth, t: Say, locale: string): string | null {
  if (!money?.lowered.length) return null;
  const what = formatList(money.lowered.map((one) => t(`lowered.${one}`)), locale);
  return t("share", { days: formatNumber(share.days, locale), of: formatNumber(share.of, locale), what });
}

/** The nearest thing to work for: a bonus that opens, then the next extra, then the targets. Null when nothing is set. */
export function nextStep(month: OwnMonth, t: Say, locale: string): string | null {
  if (!hasTarget(month)) return null;
  const more = (key: KpiKey, count: number) => t(`more.${key}`, { count });
  const { unlock, nextExtra } = month.money ?? {};
  const [closed] = (unlock ?? []).filter(({ left }) => left > 0).sort((one, other) => one.left - other.left);
  if (closed) return t("step.unlock", { more: more(closed.key, closed.left), bonus: t(`bonus.${closed.bonus}`) });
  if (nextExtra) return t("step.extra", { more: more(nextExtra.key, nextExtra.left), amount: formatEgp(nextExtra.amount, locale) });
  const [first, second] = KPI_KEYS.filter((key) => leftTo(month[key]) > 0).map((key) => more(key, leftTo(month[key])));
  if (!first) return t("step.reached");
  return second ? t("step.targets", { more: first, also: second }) : t("step.target", { more: first });
}

/** How the bonus of a month came about, a sentence each. Empty without a plan. */
export function bonusLines(month: OwnMonth, t: Say, locale: string): string[] {
  const { money } = month;
  if (!money) return [];
  const [number, egp] = [(value: number) => formatNumber(value, locale), (piastres: number) => formatEgp(piastres, locale)];
  const ofKpi = (key: KpiKey) => {
    const kpi = month[key];
    const [name, done] = [t(`kpi.${key}`), number(kpi.done)];
    if (kpi.target === null) return t("details.noTarget", { kpi: name, done });
    const part = { kpi: name, done, target: number(kpi.target) };
    const max = money.maxBonus[key];
    if (max === 0) return t("details.noBonus", part);
    const closed = money.unlock?.find(({ bonus, left }) => bonus === key && left > 0);
    if (closed) return t("details.locked", { ...part, needs: t(`needs.${closed.key}`, { count: closed.needs }), have: number(month[closed.key].done), none: egp(0) });
    if (kpi.done >= kpi.target) return t("details.full", { ...part, max: egp(max) });
    return t("details.part", { ...part, earned: egp(money.bonus[key]), max: egp(max) });
  };
  return [
    shareLine(month, t, locale),
    ...KPI_KEYS.map(ofKpi),
    money.extra > 0 && t("details.extra", { amount: egp(money.extra) }),
    money.pending > 0 && t("details.waiting", { waiting: egp(money.pending), approved: egp(money.approved) }),
  ].filter((line) => typeof line === "string");
}
