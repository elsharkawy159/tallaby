import { ReportPage, type ReportPageProps } from "@/app/[locale]/(main)/reports/report-page";
import { StatisticsReport } from "@/app/[locale]/(main)/reports/statistics.data";

export const instant = true;

/** Reports › Statistics (ROADMAP.md F-197). ReportPage checks the store, the permission and the order lock first. */
export default function StoreStatisticsPage(props: ReportPageProps) {
  return (
    <ReportPage {...props} name="statistics" opensLocked>
      {(context) => <StatisticsReport context={context} />}
    </ReportPage>
  );
}
