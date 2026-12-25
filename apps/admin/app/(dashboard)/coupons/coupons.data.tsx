import { CalendarClock, CalendarX, Receipt, TicketPercent } from "lucide-react";
import { getAdminCoupons } from "@/actions/coupons";
import { LoadError, StatCard, StatGrid } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { CouponsTable } from "./coupons.client";
import { parseCouponsParams } from "./coupons.params";

/** Platform coupons: the numbers count all of them, the table follows the filters. */
export async function PlatformCoupons({ params }: { params: RawSearchParams }) {
  const result = await getAdminCoupons(parseCouponsParams(params));
  if (!result.success) return <LoadError message="The coupons could not be loaded." />;
  const { data, totalCount, stats } = result;

  return (
    <>
      <StatGrid>
        <StatCard label="Active" value={stats.active} icon={TicketPercent} hint="Can be used right now" />
        <StatCard label="Scheduled" value={stats.scheduled} icon={CalendarClock} hint="Start later" />
        <StatCard label="Expired" value={stats.expired} icon={CalendarX} hint="Past their end date" />
        <StatCard label="Redemptions" value={stats.redemptions} icon={Receipt} hint="Times used, all time" />
      </StatGrid>
      <CouponsTable coupons={data} totalCount={totalCount} />
    </>
  );
}
