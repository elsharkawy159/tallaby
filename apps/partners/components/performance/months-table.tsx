import { useLocale, useTranslations } from "next-intl";
import type { KpiCount, KpiKey, MonthCounts, OwnMonth } from "@workspace/lib/sales";
import { DataTable, StatusBadge, type Column } from "@/components/ui";
import { formatEgp, formatMonth, formatNumber } from "@/lib/i18n/format.lib";
import { bonusLines, bonusOf, hasTarget, shareLine, type Say } from "./performance.lib";

/** "12 of 30", or the count alone without a target. */
export function CountOfTarget({ done, target }: Pick<KpiCount, "done" | "target">) {
  const t = useTranslations("team.performance");
  const locale = useLocale();
  return <span className="whitespace-nowrap tabular-nums">{target === null ? formatNumber(done, locale) : t("of", { done: formatNumber(done, locale), target: formatNumber(target, locale) })}</span>;
}

/** The month and its two counts: all that a manager sees, and the start of an employee's own table. */
const countColumns = (t: Say, locale: string, running: string): Column<MonthCounts>[] => [
  {
    key: "month",
    header: t("columns.month"),
    phone: "title",
    className: "font-semibold whitespace-nowrap text-(--s-ink)",
    cell: ({ month }) => (
      <span className="flex flex-col items-start gap-1 max-[720px]:flex-row max-[720px]:items-center max-[720px]:gap-2">
        {formatMonth(month, locale, "long")}
        {month === running ? <StatusBadge tone="info">{t("state.running")}</StatusBadge> : <StatusBadge>{t("state.open")}</StatusBadge>}
      </span>
    ),
  },
  { key: "registered", header: t("columns.registered"), phone: "half", cell: ({ registered }) => <CountOfTarget {...registered} /> },
  { key: "paying", header: t("columns.paying"), phone: "half", cell: ({ paying }) => <CountOfTarget {...paying} /> },
];

/** Months with their counts, targets and bonuses; each opens to how its bonus came about. `running` is the month that isn't over. */
export function MonthsTable({ label, months, running }: { label: string; months: OwnMonth[]; running: string }) {
  const t = useTranslations("team.performance");
  const locale = useLocale();
  const egp = (piastres: number) => <span className="whitespace-nowrap tabular-nums">{formatEgp(piastres, locale)}</span>;
  // Without a target there is no bonus to speak of, so a dash and not a zero.
  const bonus = (key: KpiKey) => (month: OwnMonth) => {
    const earned = bonusOf(month, key);
    return earned === null ? null : egp(earned);
  };
  const amount = (of: "extra" | "approved" | "pending") => (month: OwnMonth) => (month.money && hasTarget(month) ? egp(month.money[of]) : null);
  const columns: Column<OwnMonth>[] = [
    ...countColumns(t, locale, running),
    { key: "bonusRegistered", header: t("columns.bonusRegistered"), phone: "half", cell: bonus("registered") },
    { key: "bonusPaying", header: t("columns.bonusPaying"), phone: "half", cell: bonus("paying") },
    { key: "extra", header: t("columns.extra"), phone: "third", cell: amount("extra") },
    { key: "approved", header: t("columns.approved"), phone: "third", cell: amount("approved") },
    { key: "waiting", header: t("columns.waiting"), phone: "third", cell: amount("pending") },
  ];
  return (
    <DataTable
      label={label}
      columns={columns}
      rows={months}
      rowKey={({ month }) => month}
      below={(month) => {
        if (!hasTarget(month)) return t(month.month === running ? "notSet" : "wasNotSet");
        const lowered = shareLine(month, t, locale);
        return (
          <>
            <details className="peer">
              <summary className="w-fit cursor-pointer py-1 font-semibold text-(--s-link) max-[720px]:py-2.5">{t("details.open", { month: formatMonth(month.month, locale, "long") })}</summary>
              <ul className="m-0 flex list-none flex-col gap-1 p-0 pb-1 leading-[1.7] text-(--s-text)">
                {bonusLines(month, t, locale).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
            {/* On paper a closed one isn't there, and a lower bonus must still say why. */}
            {lowered && <p className="m-0 hidden print:not-peer-open:block">{lowered}</p>}
          </>
        );
      }}
    />
  );
}

/** The same months as a manager sees them: counts and targets, and why a target is lower or missing. */
export function CountsTable({ label, months, running }: { label: string; months: MonthCounts[]; running: string }) {
  const [t, tPerson] = [useTranslations("team.performance"), useTranslations("team.people.person")];
  const locale = useLocale();
  const number = (value: number) => formatNumber(value, locale);
  return (
    <DataTable
      label={label}
      columns={countColumns(t, locale, running)}
      rows={months}
      rowKey={({ month }) => month}
      below={(month) => {
        if (!hasTarget(month)) return tPerson(month.month === running ? "notSet" : "wasNotSet");
        return month.share.prorated ? tPerson("share", { days: number(month.share.days), of: number(month.share.of) }) : null;
      }}
    />
  );
}
