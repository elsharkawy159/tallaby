import { Suspense } from "react";
import Link from "next/link";
import { CircleCheck, Clock, Globe, TriangleAlert } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { logServerError } from "@workspace/db/log";
import { DOMAIN_STATUSES, firstParam, pageCount, parseAdminListParams, pickEnum } from "@workspace/lib/admin";
import {
  DOMAIN_SORT_IDS,
  getDomainStatusCounts,
  listDomainsForAdmin,
  type AdminDomainListInput,
  type AdminDomainRow,
} from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  ConfirmAction,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  StatCard,
  StatGrid,
  StatusBadge,
  dateTime,
  number,
  statusMeta,
  type AdminTableColumn,
  type AdminTableRow,
  type DataTableFilter,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { SORT_PARAM, parseSortParam } from "../_components/admin-table/admin-table.lib";
import { listDomainOrdersForAdmin, type AdminDomainOrderRow } from "@workspace/lib/domains/admin/server";
import { domainAdminAction, domainOrderRetryAction } from "./domains.server";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/domains");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Sellers' custom domains, failing ones first (docs/admin-saas.md §3.7). */
export default function DomainsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title="Domains"
      description="Custom domains connected to seller stores. Re-check asks the domain's provider (Vercel or Cloudflare) for the current DNS state."
    >
      <Suspense fallback={<StatsSkeleton />}>
        <DomainStats />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <DomainsContent searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-48 w-full rounded-[14px]" />}>
        <BoughtDomains />
      </Suspense>
    </AdminPage>
  );
}

const FILTERS: DataTableFilter[] = [
  {
    id: "status",
    title: "Status",
    type: "select",
    options: DOMAIN_STATUSES.map((value) => ({ value, label: statusMeta("domain", value).label })),
  },
];

/** URL params: `q`, `status` (pending | active | failed), `sort`, `page`. */
async function DomainsContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const { q, page } = parseAdminListParams(params);
  const sort = firstParam(params[SORT_PARAM]);
  const input: AdminDomainListInput = {
    q,
    page,
    status: pickEnum(params.status, DOMAIN_STATUSES),
    sort: parseSortParam(sort, DOMAIN_SORT_IDS),
  };

  return (
    <>
      <FilterBar search={{ param: "q", placeholder: "Domain, store or seller" }} filters={FILTERS} />
      <Suspense key={JSON.stringify(input)} fallback={<Skeleton className="h-72 w-full rounded-[14px]" />}>
        <DomainsTable input={input} pageHref={(next) => buildHref("/domains", { q, status: input.status, sort, page: next })} />
      </Suspense>
    </>
  );
}

/* ── Table ─────────────────────────────────────────────────────────────── */

const COLUMNS: AdminTableColumn[] = [
  { id: "domain", header: "Domain", sortable: true },
  { id: "store", header: "Store", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "lastCheckedAt", header: "Last checked", sortable: true, descFirst: true },
  { id: "actions", header: "Actions", align: "end" },
];

function domainRow(row: AdminDomainRow): AdminTableRow {
  return {
    id: row.id,
    cells: {
      domain: (
        <div className="max-w-[260px]">
          <span className="block truncate font-medium" title={row.domain}>
            {row.domain}
          </span>
          <span className="block text-xs text-muted-foreground capitalize">{row.provider}</span>
        </div>
      ),
      store: (
        <div className="flex max-w-[220px] flex-col items-start max-sm:items-end">
          {row.storeId ? (
            <Link href={`/stores/${row.storeId}`} title={row.storeName ?? undefined} className="max-w-full truncate hover:underline">
              {row.storeName}
            </Link>
          ) : (
            "—"
          )}
          <Link
            href={`/sellers/${row.sellerId}`}
            title={row.sellerName ?? undefined}
            className="max-w-full truncate text-xs text-muted-foreground hover:underline"
          >
            {row.sellerName ?? "Seller"}
          </Link>
        </div>
      ),
      status: (
        <>
          <StatusBadge kind="domain" status={row.status} />
          {row.lastError && (
            <p className="mt-1 text-xs whitespace-normal text-destructive-foreground [overflow-wrap:anywhere] sm:max-w-[300px]">
              {row.lastError}
            </p>
          )}
        </>
      ),
      lastCheckedAt: (
        <div className="text-xs whitespace-nowrap text-muted-foreground">
          {dateTime(row.lastCheckedAt)}
          {row.verifiedAt && <div>verified {dateTime(row.verifiedAt)}</div>}
        </div>
      ),
      actions: (
        <div className="flex justify-end gap-2">
          <ConfirmAction
            label="Re-check"
            title="Re-check"
            reasonRequired={false}
            payload={{ action: "recheck", domainId: row.id }}
            action={domainAdminAction}
          />
          <ConfirmAction
            label="Remove"
            title={`Remove ${row.domain}?`}
            description="Detaches the domain from Tallaby. The store goes back to its tallaby.com subdomain. The seller can connect it again."
            confirmLabel="Remove"
            destructive
            confirm
            payload={{ action: "remove_domain", domainId: row.id }}
            action={domainAdminAction}
          />
        </div>
      ),
    },
  };
}

async function DomainsTable({ input, pageHref }: { input: AdminDomainListInput; pageHref: (page: number) => string }) {
  await getCurrentAdminUser();
  let data: Awaited<ReturnType<typeof listDomainsForAdmin>>;
  try {
    data = await listDomainsForAdmin(input);
  } catch (error) {
    logServerError("admin", "domain list failed", {}, error);
    return <LoadError message="The domains could not be loaded." />;
  }
  const { rows, total } = data;

  return (
    <Panel>
      <PanelHeader title={`${number(total)} ${total === 1 ? "domain" : "domains"}`} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          sortMode="url"
          columns={COLUMNS}
          emptyMessage={input.q || input.status ? "No domains match these filters." : "No custom domains yet."}
          rows={rows.map(domainRow)}
        />
        <div className="px-3">
          <AdminPager page={input.page} pages={pageCount(total)} href={pageHref} />
        </div>
      </PanelBody>
    </Panel>
  );
}

/* ── Numbers ───────────────────────────────────────────────────────────── */

async function DomainStats() {
  await getCurrentAdminUser();
  let counts: Record<string, number>;
  try {
    counts = await getDomainStatusCounts();
  } catch (error) {
    logServerError("admin", "domain counts failed", {}, error);
    return <LoadError message="The domain numbers could not be loaded." />;
  }
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return (
    <StatGrid>
      <StatCard label="Domains" value={total} icon={Globe} href="/domains" />
      <StatCard label={statusMeta("domain", "active").label} value={counts.active ?? 0} icon={CircleCheck} href="/domains?status=active" />
      <StatCard label={statusMeta("domain", "pending").label} value={counts.pending ?? 0} icon={Clock} href="/domains?status=pending" />
      <StatCard label={statusMeta("domain", "failed").label} value={counts.failed ?? 0} icon={TriangleAlert} href="/domains?status=failed" />
    </StatGrid>
  );
}

function StatsSkeleton() {
  return (
    <StatGrid>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-[74px] w-full rounded-[14px]" />
      ))}
    </StatGrid>
  );
}

/* ── Bought domains (name.com, F-133h) ───────────────────────────────────── */

const ORDER_COLUMNS: AdminTableColumn[] = [
  { id: "domain", header: "Domain" },
  { id: "seller", header: "Seller" },
  { id: "status", header: "Status" },
  { id: "money", header: "Price · cost" },
  { id: "createdAt", header: "Created" },
  { id: "actions", header: "Actions", align: "end" },
];

const OPEN_ORDER = new Set(["charged", "registering", "unknown", "registered", "connecting", "connect_failed"]);

function orderRow(row: AdminDomainOrderRow): AdminTableRow {
  const cost = (row.totalPaidCents ?? row.costCents) / 100;
  return {
    id: row.id,
    cells: {
      domain: (
        <div className="max-w-[240px]">
          <span className="block truncate font-medium" title={row.domain}>
            {row.domain}
          </span>
          <span className="block text-xs text-muted-foreground">{row.kind === "renew" ? "Renewal" : "Registration"}</span>
        </div>
      ),
      seller: row.sellerId ? (
        <Link href={`/sellers/${row.sellerId}`} className="max-w-[200px] truncate hover:underline">
          {row.sellerName ?? "Seller"}
        </Link>
      ) : (
        "—"
      ),
      status: (
        <div className="text-xs">
          <span className="font-medium">{row.status}</span>
          {row.errorCode && <span className="block text-destructive-foreground">{row.errorCode}</span>}
          {row.attempts > 1 && <span className="block text-muted-foreground">{row.attempts} tries</span>}
        </div>
      ),
      money: (
        <div className="text-xs whitespace-nowrap">
          EGP {number(row.pricePiastres / 100)}
          <span className="block text-muted-foreground">
            ${cost.toFixed(2)}{row.totalPaidCents === null ? " quoted" : " paid"}
          </span>
        </div>
      ),
      createdAt: <span className="text-xs whitespace-nowrap text-muted-foreground">{dateTime(row.createdAt)}</span>,
      actions:
        row.kind === "register" && OPEN_ORDER.has(row.status) ? (
          <div className="flex justify-end">
            <ConfirmAction label="Retry now" title={`Retry ${row.domain}`} reasonRequired={false} payload={{ orderId: row.id }} action={domainOrderRetryAction} />
          </div>
        ) : null,
    },
  };
}

async function BoughtDomains() {
  await getCurrentAdminUser();
  let rows: AdminDomainOrderRow[];
  try {
    rows = await listDomainOrdersForAdmin(50);
  } catch (error) {
    logServerError("admin", "domain orders list failed", {}, error);
    return <LoadError message="The bought domains could not be loaded." />;
  }
  return (
    <section id="bought" className="scroll-mt-24">
      <Panel>
        <PanelHeader title="Bought domains (name.com)" />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable columns={ORDER_COLUMNS} emptyMessage="No domains bought yet." rows={rows.map(orderRow)} />
        </PanelBody>
      </Panel>
    </section>
  );
}
