import { useLocale, useTranslations } from "next-intl";
import type { KpiKey, OwnMonth } from "@workspace/lib/sales";
import { DataTable, StatusBadge, type Column } from "@/components/ui";
import { formatEgp, formatMonth, formatNumber } from "@/lib/i18n/format.lib";
import { bonusLines, hasTarget } from "./performance.lib";

/** Months with their counts, targets and bonuses; each opens to how its bonus came about. `running` is the month that isn't over. */
export function MonthsTable({ label, months, running }: { label: string; months: OwnMonth[]; running: string }) {
  const t = useTranslations("team.performance");
  const locale = useLocale();
  const egp = (piastres: number) => <span className="whitespace-nowrap tabular-nums">{formatEgp(piastres, locale)}</span>;
  const count = ({ done, target }: OwnMonth[KpiKey]) => (
    <span className="whitespace-nowrap tabular-nums">{target === null ? formatNumber(done, locale) : t("of", { done: formatNumber(done, locale), target: formatNumber(target, locale) })}</span>
  );
  // Without a target there is no bonus to speak of, so a dash and not a zero.
  const bonus = (key: KpiKey) => ({ money }: OwnMonth) => (money && money.maxBonus[key] > 0 ? egp(money.bonus[key]) : null);
  const amount = (of: "extra" | "approved" | "pending") => (month: OwnMonth) => (month.money && hasTarget(month) ? egp(month.money[of]) : null);
  const title = ({ month }: OwnMonth) => (
    <span className="flex flex-col items-start gap-1 max-[720px]:flex-row max-[720px]:items-center max-[720px]:gap-2">
      {formatMonth(month, locale, "long")}
      {month === running ? <StatusBadge tone="info">{t("state.running")}</StatusBadge> : <StatusBadge>{t("state.open")}</StatusBadge>}
    </span>
  );
  const columns: Column<OwnMonth>[] = [
    { key: "month", header: t("columns.month"), phone: "title", className: "font-semibold whitespace-nowrap text-(--s-ink)", cell: title },
    { key: "registered", header: t("columns.registered"), phone: "half", cell: ({ registered }) => count(registered) },
    { key: "paying", header: t("columns.paying"), phone: "half", cell: ({ paying }) => count(paying) },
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
        return (
          <details>
            <summary className="w-fit cursor-pointer py-1 font-semibold text-(--s-link) max-[720px]:py-2.5">{t("details.open", { month: formatMonth(month.month, locale, "long") })}</summary>
            <ul className="m-0 flex list-none flex-col gap-1 p-0 pb-1 leading-[1.7] text-(--s-text)">
              {bonusLines(month, t, locale).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
        );
      }}
    />
  );
}
