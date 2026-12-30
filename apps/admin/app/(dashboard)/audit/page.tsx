import { Suspense } from "react";
import Link from "next/link";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { logServerError } from "@workspace/db/log";
import { ADMIN_AUDIT_ACTIONS, firstParam, pageCount, parseAdminListParams, pickEnum } from "@workspace/lib/admin";
import { AUDIT_SORT_IDS, listAdminAuditForAdmin, type AdminAuditListInput } from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  dateTime,
  number,
  type AdminTableColumn,
  type AdminTableRow,
  type DataTableFilter,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { AuditChange } from "../_components/audit-change";
import { SORT_PARAM, parseSortParam } from "../_components/admin-table/admin-table.lib";
import { auditActionLabel } from "../sellers/[id]/seller-admin.lib";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/audit");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Every audited admin change, newest first (docs/admin-saas.md §3.11). Read-only. */
export default function AuditPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title="Audit log"
      description="Every change an admin made: who, what and why. Rows can't be edited or deleted."
    >
      <Suspense fallback={<PageSkeleton />}>
        <AuditContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const FILTERS: DataTableFilter[] = [
  {
    id: "action",
    title: "Action",
    type: "select",
    options: ADMIN_AUDIT_ACTIONS.map((value) => ({ value, label: auditActionLabel(value) })),
  },
  {
    id: "scope",
    title: "Scope",
    type: "select",
    options: [{ value: "platform", label: "Platform only" }],
    allLabel: "All changes",
  },
];

/** URL params: `q`, `action`, `scope` (platform), `seller`, `sort`, `page`. */
async function AuditContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const { q, page } = parseAdminListParams(params);
  const sort = firstParam(params[SORT_PARAM]);
  const input: AdminAuditListInput = {
    q,
    page,
    action: pickEnum(params.action, ADMIN_AUDIT_ACTIONS),
    sellerId: firstParam(params.seller),
    scope: firstParam(params.scope) === "platform" ? "platform" : null,
    sort: parseSortParam(sort, AUDIT_SORT_IDS),
  };
  const link: AuditLink = (next) =>
    buildHref("/audit", { q, action: input.action, seller: input.sellerId, scope: input.scope, sort, page: null, ...next });

  return (
    <>
      <FilterBar
        search={{ param: "q", placeholder: "Reason, seller or admin email" }}
        filters={FILTERS}
        // A link can open the log for one seller.
        alsoClear={["seller"]}
      />
      <Suspense key={JSON.stringify(input)} fallback={<Skeleton className="h-72 w-full rounded-[14px]" />}>
        <AuditTable input={input} link={link} />
      </Suspense>
    </>
  );
}

type AuditLink = (next: Record<string, string | number | null>) => string;
type AuditList = Awaited<ReturnType<typeof listAdminAuditForAdmin>>;

const COLUMNS: AdminTableColumn[] = [
  { id: "createdAt", header: "When", sortable: true, descFirst: true },
  { id: "action", header: "Action", sortable: true },
  { id: "target", header: "Target", sortable: true },
  { id: "change", header: "Change" },
  { id: "reason", header: "Reason" },
  { id: "actor", header: "By", sortable: true },
];

function auditRow(row: AuditList["rows"][number], link: AuditLink): AdminTableRow {
  return {
    id: row.id,
    className: "align-top",
    cells: {
      createdAt: <span className="text-xs whitespace-nowrap text-muted-foreground">{dateTime(row.createdAt)}</span>,
      action: (
        <Link
          href={link({ action: row.action })}
          title="Show only this action"
          className="inline-block font-medium whitespace-normal hover:underline sm:min-w-32"
        >
          {auditActionLabel(row.action)}
        </Link>
      ),
      target: row.sellerId ? (
        <div className="flex max-w-[180px] flex-col items-start max-sm:items-end">
          <Link href={`/sellers/${row.sellerId}`} title={row.sellerName ?? undefined} className="max-w-full truncate hover:underline">
            {row.sellerName ?? "Seller"}
          </Link>
          {row.storeId && (
            <Link
              href={`/stores/${row.storeId}`}
              title={row.storeName ?? undefined}
              className="max-w-full truncate text-xs text-muted-foreground hover:underline"
            >
              {row.storeName ?? "Store"}
            </Link>
          )}
        </div>
      ) : row.targetType === "partner" && row.targetId ? (
        <Link href={`/referrals/${row.targetId}`} className="hover:underline">
          Partner
        </Link>
      ) : (
        <span className="block max-w-[180px] whitespace-normal text-muted-foreground [overflow-wrap:anywhere]">
          {row.targetType ?? "platform"}: {row.targetId ?? "—"}
        </span>
      ),
      change: <AuditChange before={row.before} after={row.after} className="sm:w-64" />,
      reason: <div className="whitespace-normal [overflow-wrap:anywhere] sm:w-44">{row.reason}</div>,
      actor: (
        <span className="block max-w-[140px] truncate text-xs text-muted-foreground" title={row.actorName ?? undefined}>
          {row.actorName ?? "—"}
        </span>
      ),
    },
  };
}

async function AuditTable({ input, link }: { input: AdminAuditListInput; link: AuditLink }) {
  await getCurrentAdminUser();
  let data: AuditList;
  try {
    data = await listAdminAuditForAdmin(input);
  } catch (error) {
    logServerError("admin", "audit list failed", {}, error);
    return <LoadError message="The audit log could not be loaded." />;
  }
  const { rows, total } = data;
  const filtered = Boolean(input.q || input.action || input.scope || input.sellerId);

  return (
    <Panel>
      <PanelHeader
        title={`${number(total)} ${total === 1 ? "entry" : "entries"}`}
        description={input.sellerId ? "One seller's changes. Clear shows everyone's." : undefined}
      />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          sortMode="url"
          columns={COLUMNS}
          emptyMessage={filtered ? "No entries match these filters." : "No entries yet."}
          rows={rows.map((row) => auditRow(row, link))}
        />
        <div className="px-3">
          <AdminPager page={input.page} pages={pageCount(total)} href={(page) => link({ page })} />
        </div>
      </PanelBody>
    </Panel>
  );
}
