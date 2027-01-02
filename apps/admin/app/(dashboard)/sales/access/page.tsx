import { Suspense } from "react";
import { AdminPage, AdminTable, PageSkeleton, Panel, PanelBody, Pill, dateTime, type AdminTableColumn } from "@/components/admin-ui";
import { menuPage, pageMetadata } from "../../_components/layout/sidebar.config";
import { GiveAccess, RemoveAccess } from "../_components/access.client";
import { salesContent } from "../_components/sales-content";
import { removalText } from "../_lib/access.lib";
import { loadAccess, type AccessHolder, type AccessPage } from "../_lib/sales-pages.server";
import { ACCESS_LABELS, COPY } from "../_lib/sales.copy";

export const metadata = pageMetadata("/sales/access");
export const instant = true;

const text = COPY.access;

export default function SalesAccessPage() {
  return (
    <AdminPage title={menuPage("/sales/access").title} description={text.intro}>
      <Suspense fallback={<PageSkeleton />}>
        <AccessContent />
      </Suspense>
    </AdminPage>
  );
}

const AccessContent = () =>
  salesContent("access", loadAccess, (page) => (
    <>
      <Panel>
        <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
          <HoldersTable page={page} />
        </PanelBody>
      </Panel>
      {page.mayGive ? (
        <GiveAccess admins={page.admins} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {page.holders.some((holder) => holder.active && holder.permission === "sales.compensation") ? text.readOnly : text.first}
        </p>
      )}
    </>
  ));

const COLUMNS: AdminTableColumn[] = [
  { id: "person", header: text.columns.person },
  { id: "access", header: text.columns.access },
  { id: "given", header: text.columns.given },
  { id: "actions", header: text.columns.actions, align: "end" },
];

const nameOf = (holder: AccessHolder) => holder.name || holder.email || COPY.person.someone;

function HoldersTable({ page }: { page: AccessPage }) {
  return (
    <AdminTable
      columns={COLUMNS}
      emptyMessage={text.first}
      rows={page.holders.map((holder) => ({
        id: `${holder.userId}:${holder.permission}`,
        cells: {
          person: (
            <div className="min-w-0">
              <bdi className="font-medium">{nameOf(holder)}</bdi>
              {holder.name && holder.email && <bdi className="block text-xs font-normal text-muted-foreground">{holder.email}</bdi>}
            </div>
          ),
          access: (
            <div className="space-y-1 whitespace-normal">
              <div className="flex flex-wrap items-center gap-1.5">
                {ACCESS_LABELS[holder.permission]}
                {!holder.active && <Pill tone="warning">{text.inactive}</Pill>}
              </div>
              <p className="max-w-[44ch] text-xs text-muted-foreground">{holder.active ? text.texts[holder.permission] : text.inactiveHint}</p>
            </div>
          ),
          given: (
            <>
              <bdi>{holder.givenByName || holder.givenByEmail || text.setup}</bdi>
              <span className="block text-xs text-muted-foreground">{dateTime(holder.givenAt)}</span>
            </>
          ),
          actions: !page.mayGive ? null : holder.isLast ? (
            <p className="ms-auto max-w-[28ch] text-xs whitespace-normal text-muted-foreground">{text.last}</p>
          ) : (
            <RemoveAccess userId={holder.userId} name={nameOf(holder)} permission={holder.permission} does={removalText(holder, page.holders)} />
          ),
        },
      }))}
    />
  );
}
