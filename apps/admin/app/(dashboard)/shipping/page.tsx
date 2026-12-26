import { Suspense } from "react";
import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import { getShippingOverviewForAdmin, type AdminShippingOverview } from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  LastChange,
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
  statusMeta,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { orderHref } from "../_components/entity/entity-href.lib";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/shipping");
export const instant = true;

const STATUS_CARDS: { title: string; statuses: string[] }[] = [
  { title: "Waiting to ship", statuses: ["pending", "assigned"] },
  { title: "Out for delivery", statuses: ["out_for_delivery"] },
  { title: "Delivered", statuses: ["delivered"] },
  { title: "Failed or returned", statuses: ["failed", "returned", "cancelled"] },
];

const PROVIDER_COLUMNS: AdminTableColumn[] = [
  { id: "name", header: "Provider", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "contact", header: "Contact" },
  { id: "shipments", header: "Shipments", sortable: true, descFirst: true, align: "end" },
  { id: "delivered", header: "Delivered", sortable: true, descFirst: true, align: "end" },
];

const SHIPMENT_COLUMNS: AdminTableColumn[] = [
  { id: "order", header: "Order", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "provider", header: "Provider", sortable: true },
  { id: "tracking", header: "Tracking" },
  { id: "createdAt", header: "Created", sortable: true, descFirst: true },
  { id: "deliveredAt", header: "Delivered", sortable: true, descFirst: true },
  { id: "cost", header: "Cost", sortable: true, descFirst: true, align: "end" },
];

/**
 * Delivery from the database: the shipping providers, the shipping app's
 * automation switches and the latest shipments. Read-only here; providers,
 * riders and assignment are managed in the shipping app.
 */
export default function ShippingPage() {
  return (
    <AdminPage
      title={menuPage("/shipping").title}
      description="Delivery providers, automation and shipments. Providers, riders and assignment are managed in the shipping app; sellers set their own shipping zones per store."
    >
      <Suspense fallback={<PageSkeleton kind="overview" />}>
        <ShippingContent />
      </Suspense>
    </AdminPage>
  );
}

const when = (value: string | null) => <span className="whitespace-nowrap text-muted-foreground">{dateTime(value)}</span>;

async function ShippingContent() {
  await getCurrentAdminUser();
  let data: AdminShippingOverview;
  try {
    data = await getShippingOverviewForAdmin();
  } catch (error) {
    logServerError("admin", "shipping overview failed", {}, error);
    return <LoadError message="Shipping could not be loaded." />;
  }
  const { automation, zones } = data;

  return (
    <>
      <StatGrid>
        {STATUS_CARDS.map(({ title, statuses }) => (
          <StatCard key={title} label={title} value={statuses.reduce((sum, status) => sum + (data.byStatus[status] ?? 0), 0)} hint="shipments" />
        ))}
      </StatGrid>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Automation" description="What happens to a new order without anyone's help. Set in the shipping app." />
          <PanelBody className="gap-3">
            {automation ? (
              <>
                <dl className="space-y-2.5 text-sm">
                  <div className="flex items-start justify-between gap-4">
                    <dt>Confirm new orders</dt>
                    <dd>
                      <OnOff on={automation.autoConfirm} />
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt>
                      Assign a provider
                      {automation.autoAssign && <span className="block text-xs text-muted-foreground">{automation.providerName ?? "No provider chosen"}</span>}
                    </dt>
                    <dd>
                      <OnOff on={automation.autoAssign} />
                    </dd>
                  </div>
                </dl>
                {automation.updatedAt && <LastChange change={{ at: automation.updatedAt, by: null }} />}
              </>
            ) : (
              <EmptyState title="Automation has not been set up." />
            )}
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Store shipping zones" description="Zones sellers set for their own store checkout." />
          <PanelBody className="gap-2 text-sm">
            <p>
              <b className="text-[22px] font-bold tabular-nums">{number(zones.zones)}</b> {zones.zones === 1 ? "zone" : "zones"} across{" "}
              <b className="font-semibold tabular-nums">{number(zones.stores)}</b> {zones.stores === 1 ? "store" : "stores"}.
            </p>
            <p className="text-[13px] text-muted-foreground">
              A store&apos;s zones are on its page in{" "}
              <Link href="/stores" className="font-medium text-primary-ink hover:underline">
                Stores
              </Link>
              , under Payments &amp; shipping.
            </p>
          </PanelBody>
        </Panel>
      </div>

      <Panel>
        <PanelHeader title={`${number(data.providers.length)} ${data.providers.length === 1 ? "provider" : "providers"}`} />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={PROVIDER_COLUMNS}
            defaultSort={{ id: "name", desc: false }}
            emptyMessage="No shipping providers."
            rows={data.providers.map((provider) => ({
              id: provider.id,
              sortValues: { name: provider.name, status: provider.isActive, shipments: provider.shipments, delivered: provider.delivered },
              cells: {
                name: (
                  <div className="max-w-64">
                    <span className="block truncate font-medium" title={provider.name}>
                      {provider.name}
                    </span>
                    <span className="block font-mono text-xs text-muted-foreground">{provider.code}</span>
                  </div>
                ),
                status: <Pill tone={provider.isActive ? "success" : "neutral"}>{provider.isActive ? "Active" : "Inactive"}</Pill>,
                contact: (
                  <div className="max-w-64 text-xs text-muted-foreground">
                    {[provider.contactName, provider.contactPhone].filter(Boolean).join(" · ") || "—"}
                    {provider.website && (
                      <a href={provider.website} target="_blank" rel="noopener noreferrer" title={provider.website} className="block truncate hover:underline">
                        {provider.website}
                      </a>
                    )}
                  </div>
                ),
                shipments: number(provider.shipments),
                delivered: number(provider.delivered),
              },
            }))}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="Latest shipments" description="The 100 most recent." />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={SHIPMENT_COLUMNS}
            defaultSort={{ id: "createdAt", desc: true }}
            emptyMessage="No shipments yet."
            rows={data.shipments.map((shipment) => ({
              id: shipment.id,
              sortValues: {
                createdAt: shipment.createdAt,
                order: shipment.orderNumber,
                provider: shipment.providerName ?? shipment.carrier,
                status: statusMeta("shipment", shipment.status).label,
                deliveredAt: shipment.deliveredAt,
                cost: shipment.cost,
              },
              cells: {
                order: (
                  <Link href={orderHref(shipment.orderId)} className="font-medium hover:underline">
                    #{shipment.orderNumber}
                  </Link>
                ),
                status: (
                  <>
                    <StatusBadge kind="shipment" status={shipment.status} />
                    {shipment.failureReason && (
                      <p dir="auto" className="mt-1 max-w-56 text-left text-xs whitespace-normal text-destructive-foreground">
                        {shipment.failureReason}
                      </p>
                    )}
                  </>
                ),
                provider: shipment.providerName ?? shipment.carrier ?? "—",
                tracking: <span className="font-mono text-xs [overflow-wrap:anywhere]">{shipment.trackingNumber ?? "—"}</span>,
                createdAt: when(shipment.createdAt),
                deliveredAt: when(shipment.deliveredAt),
                cost: money(shipment.cost),
              },
            }))}
          />
        </PanelBody>
      </Panel>
    </>
  );
}

function OnOff({ on }: { on: boolean }) {
  return <Pill tone={on ? "success" : "neutral"}>{on ? "On" : "Off"}</Pill>;
}
