import { ReportPage, type ReportPageProps } from "@/app/[locale]/(main)/reports/report-page";
import { ChannelsReport } from "@/app/[locale]/(main)/reports/channels.data";

export const instant = true;

/** Reports › Channels (ROADMAP.md F-197). ReportPage checks the store, the permission and the order lock first. */
export default function StoreChannelsPage(props: ReportPageProps) {
  return (
    <ReportPage {...props} name="channels">
      {(context) => <ChannelsReport context={context} />}
    </ReportPage>
  );
}
