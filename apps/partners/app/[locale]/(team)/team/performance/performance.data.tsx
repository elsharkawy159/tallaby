import { CalendarDays, Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoMonth } from "@workspace/lib/sales";
import type { TeamMember } from "@workspace/lib/sales/server";
import { MonthsCard } from "@/components/performance/months-card";
import { MonthsChart } from "@/components/performance/months-chart";
import { MonthsTable } from "@/components/performance/months-table";
import { PrintButton } from "@/components/performance/print-button.client";
import { Button, Card, EmptyState } from "@/components/ui";
import { localePath, resolveLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/i18n/format.lib";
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
      <MonthsChart months={latest.toReversed()} running={running} description={t("chart.body", { months: latest.length })} />
      <MonthsCard
        path={PATH}
        year={year}
        years={years}
        body={t("months.body")}
        label={t("months.title")}
        actions={
          <>
            <Button asChild variant="mini" size="sm">
              {/* A file and not a page, so no `Link`: it would be fetched before anybody asks. */}
              <a href={listHref(localePath(`${PATH}/export`, resolveLocale(locale)), { year })} download>
                <Download aria-hidden />
                {t("months.download")}
              </a>
            </Button>
            <PrintButton>{t("months.print")}</PrintButton>
          </>
        }
      >
        <MonthsTable label={t("months.title")} months={months} running={running} />
      </MonthsCard>
    </>
  );
}
