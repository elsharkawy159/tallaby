import { logServerError } from "@workspace/db/log";
import { listStoreAuditForAdmin } from "@workspace/lib/admin/server";
import { AdminTable, LoadError, Panel, PanelBody, PanelHeader, dateTime, type AdminTableColumn } from "@/components/admin-ui";
import { auditActionLabel } from "../../sellers/[id]/seller-admin.lib";
import type { StoreTabProps } from "./store-overview";

const BY: AdminTableColumn = { id: "actor", header: "By", sortable: true };
const WHEN: AdminTableColumn = { id: "createdAt", header: "When", sortable: true, descFirst: true };

const byAndWhen = (row: { actorName: string | null; createdAt: string }) => ({
  actor: (
    <span className="block max-w-[180px] truncate" title={row.actorName ?? undefined}>
      {row.actorName ?? "—"}
    </span>
  ),
  createdAt: <span className="whitespace-nowrap text-muted-foreground">{dateTime(row.createdAt)}</span>,
});

export async function StoreAuditTab({ store }: StoreTabProps) {
  const data = await listStoreAuditForAdmin(store.id).catch((error) => {
    logServerError("admin", "store activity load failed", { storeId: store.id }, error);
    return null;
  });
  if (!data) return <LoadError message="The activity could not be loaded." />;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Panel>
        <PanelHeader title="Admin actions" description="What our team did to this store. The latest 50." />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={[{ id: "action", header: "Action", sortable: true }, BY, WHEN]}
            emptyMessage="No admin actions."
            rows={data.admin.map((row) => ({
              id: row.id,
              sortValues: { action: auditActionLabel(row.action), actor: row.actorName, createdAt: Date.parse(row.createdAt) },
              cells: {
                action: (
                  <div className="max-w-[280px] whitespace-normal">
                    <span className="font-medium">{auditActionLabel(row.action)}</span>
                    <span className="block text-xs [overflow-wrap:anywhere] text-muted-foreground">{row.reason}</span>
                  </div>
                ),
                ...byAndWhen(row),
              },
            }))}
          />
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Seller settings changes" description="What the seller or their staff changed. The latest 50." />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={[{ id: "change", header: "Change", sortable: true }, BY, WHEN]}
            emptyMessage="No settings changes."
            rows={data.settings.map((row) => ({
              id: row.id,
              sortValues: { change: `${row.section} ${row.action}`, actor: row.actorName, createdAt: Date.parse(row.createdAt) },
              cells: {
                change: (
                  <span className="whitespace-normal">
                    <span className="font-medium">{row.section}</span> · {row.action}
                  </span>
                ),
                ...byAndWhen(row),
              },
            }))}
          />
        </PanelBody>
      </Panel>
    </div>
  );
}
