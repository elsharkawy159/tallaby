import { ChartColumn } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { KpiCount, KpiKey, MonthCounts } from "@workspace/lib/sales";
import { BarChart } from "@/components/chart/bar-chart.client";
import { axisSteps } from "@/components/chart/chart.lib";
import { SectionCard } from "@/components/ui";
import { formatMonth, formatNumber } from "@/lib/i18n/format.lib";
import { hasTarget } from "./performance.lib";

/** Both counts of each month, the oldest first, with a mark at its target. The table in the chart has the same numbers. */
export async function MonthsChart({ months, running, description }: { months: MonthCounts[]; running: string; description: string }) {
  const [t, locale] = await Promise.all([getTranslations("team.performance"), getLocale()]);
  const number = (value: number) => formatNumber(value, locale);
  const value = ({ done, target }: KpiCount) => ({ value: done, target, text: target === null ? number(done) : t("of", { done: number(done), target: number(target) }) });
  const total = (key: KpiKey) => number(months.reduce((sum, month) => sum + month[key].done, 0));
  return (
    <SectionCard icon={ChartColumn} title={t("chart.title")} description={description}>
      <BarChart
        lastUnderBars
        label={t("chart.title")}
        periodLabel={t("columns.month")}
        targetLabel={months.some(hasTarget) ? t("chart.target") : undefined}
        empty={t("chart.empty")}
        series={[
          { label: t("kpi.registered"), total: total("registered") },
          { label: t("kpi.paying"), total: total("paying") },
        ]}
        steps={axisSteps(Math.max(1, ...months.flatMap(({ registered, paying }) => [registered.done, registered.target ?? 0, paying.done, paying.target ?? 0]))).map((step) => ({ value: step, text: number(step) }))}
        columns={months.map((month) => ({
          key: month.month,
          short: formatMonth(month.month, locale),
          name: month.month === running ? t("chart.running", { month: formatMonth(month.month, locale, "long") }) : formatMonth(month.month, locale, "long"),
          values: [value(month.registered), value(month.paying)],
        }))}
      />
    </SectionCard>
  );
}
