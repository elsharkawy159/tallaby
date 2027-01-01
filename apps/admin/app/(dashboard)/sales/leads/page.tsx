import { Suspense } from "react";
import { io } from "next/cache";
import { cairoToday } from "@workspace/lib/admin";
import { LEAD_SORTS, LEAD_STATUSES } from "@workspace/lib/sales/leads";
import { AdminPage, PageSkeleton } from "@/components/admin-ui";
import { menuPage, pageMetadata } from "../../_components/layout/sidebar.config";
import { SalesAction, salesContent } from "../_components/sales-content";
import { LEADS_COPY } from "../_lib/leads.copy";
import { LeadsList } from "./_components/leads-list.client";
import { loadLeads } from "./_lib/leads-pages.server";

export const metadata = pageMetadata("/sales/leads");
export const instant = true;

type Search = Record<string, string | string[] | undefined>;

export default function LeadsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <AdminPage title={menuPage("/sales/leads").title} description={LEADS_COPY.intro} actions={<SalesAction href="/sales/leads/import" label={LEADS_COPY.importButton} />}>
      <Suspense fallback={<PageSkeleton />}>
        <LeadsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || null;
const known = <T extends string>(value: string | null, all: readonly T[]) => all.find((item) => item === value) ?? null;

/** URL params: `status`, `ownerId` (an id or `none`), `industry`, `city`, `due`, `sort`, `page`. What is searched for is never in the address. */
async function LeadsContent({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const filter = {
    status: known(one(params.status), LEAD_STATUSES),
    ownerId: one(params.ownerId),
    industry: one(params.industry),
    city: one(params.city),
    due: known(one(params.due), ["today", "overdue"]),
    sort: known(one(params.sort), LEAD_SORTS),
    page: Math.max(1, Math.trunc(Number(one(params.page))) || 1),
  };
  await io();
  const today = cairoToday();
  return salesContent("leads", (actorId) => loadLeads(actorId, filter), (page) => <LeadsList page={page} filter={filter} today={today} />);
}
