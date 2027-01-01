import { CalendarDays, ChartColumn, Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoMonth, type KpiKey, type OwnMonth } from "@workspace/lib/sales";
import type { TeamMember } from "@workspace/lib/sales/server";
import { BarChart } from "@/components/chart/bar-chart.client";
import { axisSteps } from "@/components/chart/chart.lib";
import { ListRegion } from "@/components/list-link.client";
import { MonthsTable } from "@/components/performance/months-table";
import { hasTarget } from "@/components/performance/performance.lib";
import { PrintButton } from "@/components/performance/print-button.client";
import { TabLink } from "@/components/tab-link";
import { TabRow } from "@/components/tab-row.client";
import { Button, Card, EmptyState, SectionCard } from "@/components/ui";
import { localePath, resolveLocale } from "@/i18n/routing";
import { formatDate, formatMonth, formatNumber } from "@/lib/i18n/format.lib";
import { listHref } from "@/lib/list-query.lib";
import { performanceView } from "@/lib/performance-view.server";

const PATH = "/team/performance";

export async function PerformanceData({ member, userId, asked }: { member: TeamMember; userId: string; asked?: number }) {
  const [t, locale, view] = await Promise.all([getTranslations("team.performance"), getLocale(), performanceView(userId, asked)]);
  if (!view?.year) {
    return (
      <Card>
        <EmptyState icon={CalendarDays} title={t("months.empty.title")} description={t("months.empty.body", { date: formatDate(`${member.joinedOn}T12:00:00Z`, locale) })} />
      </Card>
    );
  }
  const { latest, years, year, months } = view;
  const running = cairoMonth(new Date());
  return (
    <>
      <MonthsChart months={latest.toReversed()} running={running} />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-(--s-pad-card) max-[600px]:p-4 print:break-after-avoid">
          <div className="min-w-0">
            <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{t("months.ofYear", { year: String(year) })}</h2>
            <p className="text-[13px] text-pretty text-(--s-subtle)">{t("months.body")}</p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button asChild variant="mini" size="sm">
              {/* A file and not a page, so no `Link`: it would be fetched before anybody asks. */}
              <a href={listHref(localePath(`${PATH}/export`, resolveLocale(locale)), { year })} download>
                <Download aria-hidden />
                {t("months.download")}
              </a>
            </Button>
            <PrintButton>{t("months.print")}</PrintButton>
          </div>
          {years.length > 1 && (
            <TabRow current={String(year)} aria-label={t("months.years")} className="-mx-1 flex w-full gap-1.5 overflow-x-auto p-1 [scrollbar-width:none] print:hidden">
              {years.map((one) => (
                <TabLink key={one} href={listHref(PATH, { year: one })} current={one === year}>
                  {String(one)}
                </TabLink>
              ))}
            </TabRow>
          )}
        </div>
        <ListRegion label={t("months.title")}>
          <MonthsTable label={t("months.title")} months={months} running={running} />
        </ListRegion>
      </Card>
    </>
  );
}

/** Both counts of each month, with a mark at its target. The table in the chart has the same numbers. */
async function MonthsChart({ months, running }: { months: OwnMonth[]; running: string }) {
  const [t, locale] = await Promise.all([getTranslations("team.performance"), getLocale()]);
  const number = (value: number) => formatNumber(value, locale);
  const value = ({ done, target }: OwnMonth[KpiKey]) => ({ value: done, target, text: target === null ? number(done) : t("of", { done: number(done), target: number(target) }) });
  const total = (key: KpiKey) => number(months.reduce((sum, month) => sum + month[key].done, 0));
  return (
    <SectionCard icon={ChartColumn} title={t("chart.title")} description={t("chart.body", { months: months.length })}>
      <BarChart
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
