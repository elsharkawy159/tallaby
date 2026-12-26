import { Suspense } from "react";
import Link from "next/link";
import { pageCount } from "@workspace/lib/admin";
import {
  FULFILLMENT_QUEUE_STATES,
  FULFILLMENT_REVIEW_STATUSES,
  FULFILLMENT_SERVICE_TYPES,
  fulfillmentQueueQuery,
  parseFulfillmentQueueFilters,
  serviceChips,
  type FulfillmentQueueFilters,
  type FulfillmentQueueState,
} from "@workspace/lib/fulfillment";
import type { FulfillmentQueueRow } from "@workspace/lib/fulfillment/server";
import { Button } from "@workspace/ui/components/button";
import {
  AdminPage,
  AdminTable,
  FilterBar,
  LoadError,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  UrlTabs,
  ago,
  dateTime,
  number,
  statusMeta,
  type AdminTableColumn,
  type DataTableFilter,
} from "@/components/admin-ui";
import { AdminPager } from "../_components/admin-pager";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { getFulfillmentSellerQueue } from "./fulfillment.data";
import { MODEL_LABELS, REVIEW_LABELS, SERVICE_LABELS, STATUS_LABELS } from "./fulfillment.lib";

export const metadata = pageMetadata("/fulfillment");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const STATE_LABELS: Record<FulfillmentQueueState, string> = { open: "Open requests", active: "Active services", all: "All sellers" };

const FILTERS: DataTableFilter[] = [
  {
    id: "service",
    title: "Service",
    type: "select",
    options: FULFILLMENT_SERVICE_TYPES.map((value) => ({ value, label: SERVICE_LABELS[value] })),
  },
  {
    id: "review",
    title: "Contact",
    type: "select",
    options: FULFILLMENT_REVIEW_STATUSES.map((value) => ({ value, label: REVIEW_LABELS[value] })),
  },
];

/** One row per seller, the longest wait first (docs/admin-saas.md §3.1); the services open on the detail page. */
export default function FulfillmentQueuePage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/fulfillment").title}
      description="One row per seller. Open a seller to review storage, packaging, delivery, customer service and returns together. Nothing changes for their orders until a service is activated."
      actions={
        <Button asChild variant="outline">
          <Link href="/fulfillment/plans">Manage plans</Link>
        </Button>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <FulfillmentQueueContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL params: `state` (active | all), `service`, `review`, `q`, `page`. */
async function FulfillmentQueueContent({ searchParams }: PageProps) {
  const filters = parseFulfillmentQueueFilters(await searchParams);
  return (
    <>
      <UrlTabs
        baseHref="/fulfillment"
        param="state"
        active={filters.state}
        keep={{ service: filters.service, review: filters.review, q: filters.q }}
        tabs={FULFILLMENT_QUEUE_STATES.map((key) => ({ key, label: STATE_LABELS[key] }))}
      />
      <FilterBar search={{ param: "q", placeholder: "Seller, phone or email" }} filters={FILTERS} />
      <Suspense key={JSON.stringify(filters)} fallback={<PageSkeleton />}>
        <QueueTable filters={filters} />
      </Suspense>
    </>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "seller", header: "Seller", sortable: true },
  { id: "setup", header: "Setup", sortable: true },
  { id: "services", header: "Services" },
  { id: "openCount", header: "Open", sortable: true, descFirst: true, align: "end" },
  // Oldest first: an earlier date is the longer wait.
  { id: "oldestOpenAt", header: "Oldest request", sortable: true },
  { id: "updatedAt", header: "Updated", sortable: true, descFirst: true },
  { id: "open", header: "", align: "end" },
];

async function QueueTable({ filters }: { filters: FulfillmentQueueFilters }) {
  const { rows, total, pageSize, failed } = await getFulfillmentSellerQueue(filters);
  if (failed) return <LoadError message="The fulfillment queue could not be loaded." />;
  return (
    <Panel>
      <PanelHeader title={`${number(total)} ${total === 1 ? "seller" : "sellers"}`} />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={COLUMNS}
          emptyMessage="No sellers match these filters."
          rows={rows.map((row) => ({
            id: row.sellerId,
            sortValues: {
              seller: row.businessName,
              setup: row.model ? MODEL_LABELS[row.model] : null,
              openCount: row.openCount,
              oldestOpenAt: row.oldestOpenAt,
              updatedAt: row.updatedAt,
            },
            cells: cells(row, filters),
          }))}
        />
        <AdminPager
          page={filters.page}
          pages={pageCount(total, pageSize)}
          href={(page) => `/fulfillment${fulfillmentQueueQuery({ ...filters, page })}`}
        />
      </PanelBody>
    </Panel>
  );
}

function cells(row: FulfillmentQueueRow, filters: FulfillmentQueueFilters) {
  const href = `/fulfillment/${row.sellerId}${fulfillmentQueueQuery({ ...filters, page: 1 })}`;
  return {
    seller: (
      <div className="min-w-0 sm:max-w-[240px]">
        <NameLink href={href} name={row.businessName || "Unnamed seller"} className="font-medium" />
        <span className="block truncate text-xs text-muted-foreground">{row.supportPhone ?? row.email}</span>
      </div>
    ),
    setup: (
      <>
        {row.model ? MODEL_LABELS[row.model] : <span className="text-muted-foreground">No profile</span>}
        {row.reviewStatus && <span className="block text-xs text-muted-foreground">{REVIEW_LABELS[row.reviewStatus]}</span>}
      </>
    ),
    services: (
      <div className="flex flex-wrap gap-1 max-sm:justify-end">
        {serviceChips(row.services).map(({ serviceType, service }) => {
          const status = service ? STATUS_LABELS[service.status] : "Not requested";
          return (
            <span key={serviceType} title={`${SERVICE_LABELS[serviceType]}: ${status}`}>
              <Pill
                tone={service ? statusMeta("request", service.status).tone : "neutral"}
                className={service ? undefined : "border-dashed bg-transparent font-normal"}
              >
                {SERVICE_LABELS[serviceType]}
                {/* The colour alone must not carry the status. */}
                <span className="sr-only">: {status}</span>
              </Pill>
            </span>
          );
        })}
      </div>
    ),
    openCount: row.openCount || "—",
    oldestOpenAt: (
      <span className="whitespace-nowrap" title={dateTime(row.oldestOpenAt)}>
        {ago(row.oldestOpenAt)}
      </span>
    ),
    updatedAt: <span className="whitespace-nowrap text-muted-foreground">{dateTime(row.updatedAt)}</span>,
    open: (
      <Button asChild size="sm" variant="outline">
        <Link href={href}>Review</Link>
      </Button>
    ),
  };
}
