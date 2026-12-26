import { Suspense } from "react";
import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import { listThemeRequestsForAdmin, type AdminThemeRequestRow } from "@workspace/lib/admin/server";
import { Button } from "@workspace/ui/components/button";
import {
  AdminPage,
  AdminTable,
  LoadError,
  NoAccess,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  StatusBadge,
  UrlTabs,
  dateTime,
  pickTab,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { FILTERS, FILTER_LABELS, type ThemeRequestFilterKey } from "./theme-requests.lib";

export const metadata = pageMetadata("/theme-requests");
export const instant = true;

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

/**
 * Themes sellers asked for from Website › Templates (ROADMAP.md F-77, 0156).
 * A built theme ships in the code gallery for everyone; here the team tracks
 * each request, replies, and the seller is told by bell, push and email.
 */
export default function ThemeRequestsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/theme-requests").title}
      description="Themes sellers asked for from their Templates page. Build the theme into the code gallery (it ships with a deploy, for everyone), then mark it ready. In progress, ready and declined notify the seller; ready and declined also send an email."
    >
      <Suspense fallback={<PageSkeleton />}>
        <ThemeRequestsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL param: `status` (one of FILTERS; the open ones without it). */
async function ThemeRequestsContent({ searchParams }: PageProps) {
  const filter = pickTab((await searchParams).status, FILTERS);
  return (
    <>
      <UrlTabs
        baseHref="/theme-requests"
        param="status"
        active={filter}
        tabs={FILTERS.map((key) => ({ key, label: FILTER_LABELS[key] }))}
      />
      <Suspense key={filter} fallback={<PageSkeleton />}>
        <ThemeRequestsList filter={filter} />
      </Suspense>
    </>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "request", header: "Request" },
  { id: "store", header: "Store" },
  { id: "status", header: "Status" },
  { id: "sent", header: "Sent" },
  { id: "open", header: "", align: "end" },
];

async function ThemeRequestsList({ filter }: { filter: ThemeRequestFilterKey }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let rows: AdminThemeRequestRow[];
  try {
    rows = await listThemeRequestsForAdmin(filter);
  } catch (error) {
    logServerError("admin", "theme request list failed", { filter }, error);
    return <LoadError message="The theme requests could not be loaded." />;
  }
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={COLUMNS}
          emptyMessage={filter === "open" ? "No theme request is open." : "No requests here."}
          rows={rows.map((row) => ({ id: row.id, cells: cells(row) }))}
        />
      </PanelBody>
    </Panel>
  );
}

const imagesLabel = (count: number) => `${count} ${count === 1 ? "image" : "images"}`;

function cells(row: AdminThemeRequestRow) {
  const words = row.description || row.referenceUrl;
  const extras = [words && row.imageCount > 0 && imagesLabel(row.imageCount), row.description && row.referenceUrl && "has a link"]
    .filter(Boolean)
    .join(" · ");
  return {
    request: (
      <div className="min-w-0 sm:max-w-[420px]">
        <NameLink
          href={`/theme-requests/${row.id}`}
          name={words || imagesLabel(row.imageCount)}
          className="font-medium"
        />
        {extras && <span className="block text-xs text-muted-foreground">{extras}</span>}
      </div>
    ),
    store: (
      <div className="min-w-0 sm:max-w-[240px]">
        <NameLink href={row.storeId ? `/stores/${row.storeId}` : null} name={row.storeName ?? row.subdomain ?? "No store"} />
        <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName ?? "Seller"} className="text-xs text-muted-foreground" />
      </div>
    ),
    status: <StatusBadge kind="request" status={row.status} />,
    sent: <span className="whitespace-nowrap">{dateTime(row.createdAt)}</span>,
    open: (
      <Button asChild size="sm" variant="outline">
        <Link href={`/theme-requests/${row.id}`}>Open</Link>
      </Button>
    ),
  };
}
