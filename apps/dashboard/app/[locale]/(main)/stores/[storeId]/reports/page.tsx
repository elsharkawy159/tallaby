import { ReportPage, type ReportPageProps } from "@/app/[locale]/(main)/reports/report-page";
import { OverviewReport } from "@/app/[locale]/(main)/reports/overview.data";

export const instant = true;

/** Reports › Overview (ROADMAP.md F-197). ReportPage checks the store, the permission and the order lock first. */
export default function StoreOverviewPage(props: ReportPageProps) {
  return (
    <ReportPage {...props} name="overview">
      {(context) => <OverviewReport context={context} />}
    </ReportPage>
  );
}
