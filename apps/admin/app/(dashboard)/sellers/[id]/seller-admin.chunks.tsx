import { AdminTable, Panel, PanelBody, PanelHeader, dateTime } from "@/components/admin-ui";
import { AuditChange } from "../../_components/audit-change";
import type { SellerAuditRows } from "./seller-admin.data";
import { auditActionLabel } from "./seller-admin.lib";

/** Every admin override on this seller, newest first (P9-02). */
export function SellerAuditCard({ audit }: { audit: SellerAuditRows }) {
  return (
    <Panel>
      <PanelHeader title="Admin audit trail" description="The latest 50 changes our team made to this seller." />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={[
            { id: "action", header: "Action", sortable: true },
            { id: "change", header: "Change" },
            { id: "reason", header: "Reason" },
            { id: "actor", header: "By", sortable: true },
            { id: "createdAt", header: "When", sortable: true, descFirst: true },
          ]}
          defaultSort={{ id: "createdAt", desc: true }}
          emptyMessage="No admin changes recorded."
          rows={audit.map((row) => ({
            id: row.id,
            className: "align-top",
            sortValues: { action: auditActionLabel(row.action), actor: row.actorName, createdAt: Date.parse(row.createdAt) },
            cells: {
              action: (
                <div className="max-w-[220px]">
                  <span className="font-medium whitespace-normal">{auditActionLabel(row.action)}</span>
                  {row.storeName && (
                    <span className="block truncate text-xs text-muted-foreground" title={row.storeName}>
                      {row.storeName}
                    </span>
                  )}
                </div>
              ),
              change: <AuditChange before={row.before} after={row.after} className="max-w-[420px] whitespace-normal" />,
              reason: <span className="block max-w-[260px] text-xs whitespace-normal [overflow-wrap:anywhere]">{row.reason}</span>,
              actor: <span className="block max-w-[160px] truncate">{row.actorName ?? "Deleted admin"}</span>,
              createdAt: <span className="whitespace-nowrap text-muted-foreground">{dateTime(row.createdAt)}</span>,
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}
