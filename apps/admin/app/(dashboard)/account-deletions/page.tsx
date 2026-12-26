import { Suspense } from "react";
import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import { pageCount, parseAdminListParams } from "@workspace/lib/admin";
import { listAccountDeletionsForAdmin, type AccountDeletionView, type AdminAccountDeletionRow } from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  Pill,
  StatusBadge,
  UrlTabs,
  date,
  dateTime,
  pickTab,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/account-deletions");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const COLUMNS: AdminTableColumn[] = [
  { id: "seller", header: "Seller" },
  { id: "stores", header: "Stores" },
  { id: "asked", header: "Asked on" },
  { id: "due", header: "Delete after" },
  { id: "status", header: "Status" },
];

/** Sellers who asked to delete their account (0207, F-140c). Read-only: nothing is cancelled or deleted from here. */
export default function AccountDeletionsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/account-deletions").title}
      description="Sellers who asked to delete their account. Their stores went offline and sign-in stopped when they asked; the data is kept until the date shown."
    >
      <Suspense fallback={<PageSkeleton />}>
        <AccountDeletionsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const VIEWS: readonly AccountDeletionView[] = ["waiting", "finished"];

/** URL params: `view` (finished), `page`. */
async function AccountDeletionsContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const view = pickTab(params.view, VIEWS);
  const { page } = parseAdminListParams(params);
  return (
    <>
      <UrlTabs
        baseHref="/account-deletions"
        param="view"
        active={view}
        tabs={[
          { key: "waiting", label: "Waiting" },
          { key: "finished", label: "Deleted & cancelled" },
        ]}
      />
      <Suspense key={`${view}-${page}`} fallback={<PageSkeleton />}>
        <AccountDeletionsList view={view} page={page} />
      </Suspense>
    </>
  );
}

const EMPTY: Record<AccountDeletionView, string> = {
  waiting: "No account is waiting to be deleted.",
  finished: "No request was finished yet.",
};

async function AccountDeletionsList({ view, page }: { view: AccountDeletionView; page: number }) {
  await getCurrentAdminUser();
  let data: Awaited<ReturnType<typeof listAccountDeletionsForAdmin>>;
  try {
    data = await listAccountDeletionsForAdmin(page, view);
  } catch (error) {
    logServerError("admin", "account deletion list failed", {}, error);
    return <LoadError message="The account deletions could not be loaded." />;
  }
  if (data.rows.length === 0) {
    return (
      <Panel>
        <EmptyState title={page > 1 ? "Nothing on this page." : EMPTY[view]} />
      </Panel>
    );
  }
  const now = new Date().toISOString();
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 sm:px-2">
        <AdminTable columns={COLUMNS} rows={data.rows.map((row) => ({ id: row.id, cells: cells(row, now) }))} />
        <AdminPager page={page} pages={pageCount(data.total)} href={(to) => buildHref("/account-deletions", { view: view === "waiting" ? null : view, page: to > 1 ? to : null })} />
      </PanelBody>
    </Panel>
  );
}

function cells(row: AdminAccountDeletionRow, now: string) {
  const overdue = row.status === "pending" && row.purgeAfter <= now;
  return {
    seller: (
      <div className="min-w-0 sm:max-w-[280px]">
        {row.sellerName === null ? (
          <span className="block font-medium">Deleted seller</span>
        ) : (
          <Link href={`/sellers/${row.sellerId}`} className="block truncate font-medium hover:text-primary-ink hover:underline" title={row.sellerName}>
            {row.sellerName || "Seller with no name"}
          </Link>
        )}
        <span className="block truncate text-xs text-muted-foreground" title={row.email}>
          {row.email}
        </span>
      </div>
    ),
    stores: row.stores.length ? (
      <div className="min-w-0 sm:max-w-[240px]">
        {row.stores.map((store) => (
          <Link key={store.id} href={`/stores/${store.id}`} className="block truncate hover:text-primary-ink hover:underline" title={store.name}>
            {store.name}
          </Link>
        ))}
      </div>
    ) : (
      "—"
    ),
    asked: <span className="whitespace-nowrap">{dateTime(row.requestedAt)}</span>,
    due: (
      <span className="inline-flex flex-wrap items-center gap-2 whitespace-nowrap">
        {date(row.purgeAfter)}
        {overdue && <Pill tone="danger">Past due</Pill>}
      </span>
    ),
    status: <StatusBadge kind="request" status={row.status} />,
  };
}
