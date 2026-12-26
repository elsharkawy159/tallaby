import { Suspense } from "react";
import { logServerError } from "@workspace/db/log";
import { listAppRequestsForAdmin, type AdminAppRequestRow } from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  LoadError,
  NoAccess,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  ReviewCard,
  ReviewGrid,
  StatusBadge,
  UrlTabs,
  dateTime,
  pickTab,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { AppRequestActions } from "./app-requests.client";

export const metadata = pageMetadata("/app-requests");
export const instant = true;

const VIEWS = ["open", "reviewed"] as const;
type View = (typeof VIEWS)[number];

interface PageProps {
  searchParams: Promise<{ view?: string }>;
}

/** Apps sellers asked for (ROADMAP.md F-62). Enabling shows on the seller's card; sending SMS comes with F-38. */
export default function AppRequestsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/app-requests").title}
      description="Apps sellers asked for from their Apps page. Enabling shows on the seller's card. SMS doesn't send until the SMS provider is connected."
    >
      <Suspense fallback={<PageSkeleton />}>
        <AppRequestsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL param: `view` (reviewed; the waiting ones without it). */
async function AppRequestsContent({ searchParams }: PageProps) {
  const view = pickTab((await searchParams).view, VIEWS);
  return (
    <>
      <UrlTabs
        baseHref="/app-requests"
        param="view"
        active={view}
        tabs={[
          { key: "open", label: "Waiting" },
          { key: "reviewed", label: "Reviewed (latest 100)" },
        ]}
      />
      <Suspense key={view} fallback={<PageSkeleton />}>
        <AppRequestsList view={view} />
      </Suspense>
    </>
  );
}

const APP_NAMES: Record<string, string> = { sms: "SMS" };
const appName = (key: string) => APP_NAMES[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replaceAll("_", " ");
const storeNameOf = (row: AdminAppRequestRow) => row.storeName ?? row.subdomain ?? "Store";

const Actions = ({ row }: { row: AdminAppRequestRow }) => (
  <AppRequestActions requestId={row.id} status={row.status} app={appName(row.appKey)} storeName={storeNameOf(row)} />
);

async function AppRequestsList({ view }: { view: View }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let rows: AdminAppRequestRow[];
  try {
    rows = await listAppRequestsForAdmin(view);
  } catch (error) {
    logServerError("admin", "app request list failed", { view }, error);
    return <LoadError message="The app requests could not be loaded." />;
  }
  if (view === "reviewed") return <ReviewedTable rows={rows} />;
  if (rows.length === 0) {
    return (
      <Panel>
        <EmptyState title="No app request is waiting." />
      </Panel>
    );
  }
  return (
    <ReviewGrid>
      {rows.map((row) => (
        <ReviewCard
          key={row.id}
          title={appName(row.appKey)}
          subtitle={`Requested ${dateTime(row.createdAt)}`}
          facts={[
            { label: "Store", value: <NameLink href={`/stores/${row.storeId}`} name={storeNameOf(row)} /> },
            { label: "Seller", value: <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName ?? "Seller"} /> },
          ]}
          actions={<Actions row={row} />}
        />
      ))}
    </ReviewGrid>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "app", header: "App" },
  { id: "store", header: "Store" },
  { id: "status", header: "Status" },
  { id: "requested", header: "Requested" },
  { id: "reviewed", header: "Reviewed" },
  { id: "actions", header: "", align: "end" },
];

function ReviewedTable({ rows }: { rows: AdminAppRequestRow[] }) {
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={COLUMNS}
          emptyMessage="No request was reviewed yet."
          rows={rows.map((row) => ({
            id: row.id,
            cells: {
              app: <span className="font-medium">{appName(row.appKey)}</span>,
              store: (
                <div className="min-w-0 sm:max-w-[280px]">
                  <NameLink href={`/stores/${row.storeId}`} name={storeNameOf(row)} />
                  <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName ?? "Seller"} className="text-xs text-muted-foreground" />
                </div>
              ),
              status: <StatusBadge kind="request" status={row.status} />,
              requested: <span className="whitespace-nowrap">{dateTime(row.createdAt)}</span>,
              reviewed: <span className="whitespace-nowrap">{dateTime(row.reviewedAt)}</span>,
              actions: <Actions row={row} />,
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}
