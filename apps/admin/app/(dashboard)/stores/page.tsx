import { Suspense } from "react";
import Link from "next/link";
import { ExternalLink, Globe, Link2, ShoppingBag, Store } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { logServerError } from "@workspace/db/log";
import {
  SITE_STATUSES,
  STORE_STATUSES,
  firstParam,
  pageCount,
  parseAdminListParams,
  pickEnum,
} from "@workspace/lib/admin";
import {
  STORE_SORT_IDS,
  getStoreDirectoryStats,
  listStoreTemplateKeys,
  listStoresForAdmin,
  type AdminStoreListInput,
  type AdminStoreListRow,
} from "@workspace/lib/admin/server";
import { planName } from "@workspace/lib/plans";
import { storeHostname, storeUrl } from "@workspace/lib/storefront";
import {
  AdminPage,
  AdminTable,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  StatusBadge,
  dateTime,
  money,
  number,
  percent,
  statusMeta,
  type AdminTableColumn,
  type AdminTableRow,
  type DataTableFilter,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { SORT_PARAM, parseSortParam } from "../_components/admin-table/admin-table.lib";
import { AiStoreBadge } from "../_components/entity/ai-store-badge";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/stores");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Every store across all sellers (docs/admin-saas.md §3.3). */
export default function StoresPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title="Stores"
      description="Every seller store, its website, domain and catalog. Open a store for its pages, integrations, forms, content and audit trail."
    >
      <Suspense fallback={<PageSkeleton />}>
        <StoresContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL params: `q`, `site`, `status`, `domain` (yes | no), `template`, `seller`, `sort`, `page`. */
async function StoresContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const { q, page } = parseAdminListParams(params);
  const domain = firstParam(params.domain);
  const input: AdminStoreListInput = {
    q,
    page,
    status: pickEnum(params.status, STORE_STATUSES),
    siteStatus: pickEnum(params.site, SITE_STATUSES),
    hasDomain: domain === "yes" ? true : domain === "no" ? false : null,
    template: firstParam(params.template)?.slice(0, 64) ?? null,
    sellerId: firstParam(params.seller),
    sort: parseSortParam(params[SORT_PARAM], STORE_SORT_IDS),
  };
  const pageHref = (next: number) =>
    buildHref("/stores", {
      q,
      status: input.status,
      site: input.siteStatus,
      domain,
      template: input.template,
      seller: input.sellerId,
      sort: firstParam(params[SORT_PARAM]),
      page: next,
    });

  return (
    <>
      <Suspense fallback={<StatsSkeleton />}>
        <StoreStats />
      </Suspense>
      <Suspense fallback={<StoreFilterBar />}>
        <StoreFilters />
      </Suspense>
      <Suspense key={JSON.stringify(input)} fallback={<ListSkeleton />}>
        <StoresTable input={input} pageHref={pageHref} />
      </Suspense>
    </>
  );
}

/* ── Filters ───────────────────────────────────────────────────────────── */

const FILTERS: DataTableFilter[] = [
  {
    id: "site",
    title: "Site",
    type: "select",
    options: SITE_STATUSES.map((value) => ({ value, label: statusMeta("site", value).label })),
  },
  {
    id: "status",
    title: "Status",
    type: "select",
    options: STORE_STATUSES.map((value) => ({ value, label: statusMeta("store", value).label })),
  },
  {
    id: "domain",
    title: "Domain",
    type: "select",
    options: [
      { value: "yes", label: "Custom domain" },
      { value: "no", label: "Subdomain only" },
    ],
  },
];

function StoreFilterBar({ templates = [] }: { templates?: string[] }) {
  return (
    <FilterBar
      search={{ param: "q", placeholder: "Store, subdomain, seller or domain" }}
      filters={
        templates.length > 1
          ? [...FILTERS, { id: "template", title: "Template", type: "select", options: templates.map((key) => ({ value: key, label: key })) }]
          : FILTERS
      }
      // Links from a seller's pages open the list with `?seller=`; the template
      // list may still be loading, or have failed.
      alsoClear={["seller", "template"]}
    />
  );
}

async function StoreFilters() {
  return <StoreFilterBar templates={await listStoreTemplateKeys().catch(() => [])} />;
}

/* ── Table ─────────────────────────────────────────────────────────────── */

const COLUMNS: AdminTableColumn[] = [
  { id: "name", header: "Store", sortable: true },
  { id: "seller", header: "Seller", sortable: true },
  { id: "host", header: "Address", sortable: true },
  { id: "site", header: "Site", sortable: true },
  { id: "template", header: "Template", sortable: true },
  { id: "products", header: "Products", sortable: true, descFirst: true, align: "end" },
  { id: "lastPublishedAt", header: "Last publish", sortable: true, descFirst: true },
];

function storeRow(row: AdminStoreListRow): AdminTableRow {
  const activeDomain = row.domainStatus === "active" ? row.domain : null;
  return {
    id: row.id,
    className: "relative",
    cells: {
      name: (
        <div className="flex max-w-[260px] flex-col gap-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <Link
              href={`/stores/${row.id}`}
              title={row.name}
              className="min-w-0 truncate font-medium outline-none after:absolute after:inset-0 hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {row.name}
            </Link>
            <AiStoreBadge build={row.aiBuild} />
          </span>
          {(row.isPrimary || row.status !== "active") && (
            <span className="flex gap-1">
              {row.status !== "active" && <StatusBadge kind="store" status={row.status} />}
              {row.isPrimary && <Pill>Primary</Pill>}
            </span>
          )}
        </div>
      ),
      seller: (
        <div className="max-w-[200px]">
          <Link href={`/sellers/${row.sellerId}`} title={row.sellerName ?? undefined} className="relative z-10 block truncate hover:underline">
            {row.sellerName ?? "Seller"}
          </Link>
          <span className="block text-xs text-muted-foreground">Plan: {planName(row.plan)}</span>
        </div>
      ),
      host: (
        <div className="max-w-[260px]">
          <a
            href={storeUrl(row.subdomain, activeDomain)}
            target="_blank"
            rel="noopener noreferrer"
            title="Open the storefront in a new tab"
            className="relative z-10 inline-flex max-w-full items-center gap-1 text-primary-ink hover:underline"
          >
            <span className="truncate">{storeHostname(row.subdomain, activeDomain)}</span>
            <ExternalLink className="size-3 shrink-0" aria-hidden />
          </a>
          {row.domain && row.domainStatus !== "active" && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="truncate">{row.domain}</span>
              <StatusBadge kind="domain" status={row.domainStatus} />
            </span>
          )}
        </div>
      ),
      site: <StatusBadge kind="site" status={row.siteStatus} />,
      template: <span className="block max-w-[160px] truncate" title={row.templateKey}>{row.templateKey}</span>,
      products: (
        <>
          {number(row.productCount)}
          <span className="block text-xs text-muted-foreground">{row.catalogMode === "selected" ? "selected" : "all"}</span>
        </>
      ),
      lastPublishedAt: <span className="text-muted-foreground">{dateTime(row.lastPublishedAt)}</span>,
    },
  };
}

async function StoresTable({ input, pageHref }: { input: AdminStoreListInput; pageHref: (page: number) => string }) {
  await getCurrentAdminUser();
  let data: Awaited<ReturnType<typeof listStoresForAdmin>>;
  try {
    data = await listStoresForAdmin(input);
  } catch (error) {
    logServerError("admin", "store directory failed", {}, error);
    return <LoadError message="The stores could not be loaded." />;
  }
  const { rows, total } = data;

  return (
    <Panel>
      <PanelHeader title={`${number(total)} ${total === 1 ? "store" : "stores"}`} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable sortMode="url" columns={COLUMNS} emptyMessage="No stores match these filters." rows={rows.map(storeRow)} />
        <div className="px-3">
          <AdminPager page={input.page} pages={pageCount(total)} href={pageHref} />
        </div>
      </PanelBody>
    </Panel>
  );
}

/* ── Numbers ───────────────────────────────────────────────────────────── */

async function StoreStats() {
  await getCurrentAdminUser();
  let stats: Awaited<ReturnType<typeof getStoreDirectoryStats>>;
  try {
    stats = await getStoreDirectoryStats();
  } catch (error) {
    logServerError("admin", "store directory stats failed", {}, error);
    return <LoadError message="The store numbers could not be loaded." />;
  }
  return (
    <StatGrid>
      <StatCard
        label="Stores"
        value={stats.totalStores}
        icon={Store}
        hint={`+${number(stats.newToday)} today, ${number(stats.newThisMonth)} new this month${stats.suspended ? `, ${number(stats.suspended)} suspended` : ""}`}
      />
      <StatCard
        label="Website published"
        value={stats.published}
        icon={Globe}
        hint={`${percent(stats.published, stats.totalStores)} of stores, ${number(stats.drafts)} never published, ${number(stats.unpublished)} switched off`}
      />
      <StatCard
        label="Custom domains"
        value={stats.activeDomains}
        icon={Link2}
        hint={stats.failingDomains > 0 ? `${number(stats.failingDomains)} failing` : "None failing"}
      />
      <StatCard
        label="Store orders (last 30 days)"
        value={stats.orders30d}
        icon={ShoppingBag}
        hint={`${money(stats.revenue30d)} (EGP orders) from ${number(stats.storesWithOrders30d)} ${stats.storesWithOrders30d === 1 ? "store" : "stores"}`}
      />
    </StatGrid>
  );
}

function StatsSkeleton() {
  return (
    <StatGrid>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-[14px]" />
      ))}
    </StatGrid>
  );
}

function ListSkeleton() {
  return (
    <Panel className="gap-3 p-5">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </Panel>
  );
}
