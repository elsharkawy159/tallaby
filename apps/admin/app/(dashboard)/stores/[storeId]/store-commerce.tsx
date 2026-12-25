import { logServerError } from "@workspace/db/log";
import { getStoreCommerceForAdmin } from "@workspace/lib/admin/server";
import { getGovernorateLabel } from "@workspace/lib/shipping";
import { AdminTable, LoadError, Note, Panel, PanelBody, PanelHeader, Pill, money, number, type AdminTableColumn } from "@/components/admin-ui";
import { PAYMENT_METHOD_LABELS, localizedText } from "../stores.lib";
import type { StoreTabProps } from "./store-overview";

const ZONE_COLUMNS: AdminTableColumn[] = [
  { id: "name", header: "Zone", sortable: true },
  { id: "areas", header: "Areas" },
  { id: "price", header: "Price", sortable: true, align: "end" },
  { id: "days", header: "Days", sortable: true, align: "end" },
  { id: "cod", header: "Cash on delivery", sortable: true, descFirst: true },
];

export async function StoreCommerceTab({ store }: StoreTabProps) {
  const data = await getStoreCommerceForAdmin(store.id).catch((error) => {
    logServerError("admin", "store payments and shipping load failed", { storeId: store.id }, error);
    return null;
  });
  if (!data) return <LoadError message="The payment methods and shipping zones could not be loaded." />;
  const { methods, zones, currency } = data;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Panel>
        <PanelHeader title="Payment methods" description="What checkout offers." />
        <PanelBody className="pt-2">
          <ul className="mb-3 divide-y text-sm">
            {methods.map((method) => (
              <li key={method.key} className="flex items-center justify-between gap-2 py-2">
                <span>{PAYMENT_METHOD_LABELS[method.key] ?? method.key}</span>
                <Pill tone={method.enabled ? "success" : "neutral"}>
                  {method.enabled ? (method.codFee ? `On, fee ${money(method.codFee, currency)}` : "On") : "Off"}
                </Pill>
              </li>
            ))}
          </ul>
          <Note>Account numbers and wallet details are not shown.</Note>
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title={`${number(zones.length)} shipping ${zones.length === 1 ? "zone" : "zones"}`} />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={ZONE_COLUMNS}
            emptyMessage="No custom zones: platform shipping rates apply."
            rows={zones.map((zone) => {
              const name = localizedText(zone.name);
              return {
                id: zone.id,
                className: "align-top",
                sortValues: { name, price: Number(zone.price), days: zone.deliveryDaysMin, cod: zone.codEnabled },
                cells: {
                  name: (
                    <span className="flex max-w-[220px] items-center gap-1.5">
                      <span className="truncate font-medium" title={name}>
                        {name}
                      </span>
                      {!zone.enabled && <Pill className="shrink-0">Off</Pill>}
                    </span>
                  ),
                  areas: (
                    <span className="block max-w-[360px] text-xs whitespace-normal">
                      {(zone.governorates ?? []).map((g) => getGovernorateLabel(String(g), "en")).join(", ") || "—"}
                    </span>
                  ),
                  price: (
                    <>
                      {money(zone.price, currency)}
                      {zone.freeOver && <span className="block text-xs text-muted-foreground">free over {money(zone.freeOver, currency)}</span>}
                    </>
                  ),
                  days: `${zone.deliveryDaysMin ?? "?"}–${zone.deliveryDaysMax ?? "?"}`,
                  cod: zone.codEnabled ? "Yes" : "No",
                },
              };
            })}
          />
        </PanelBody>
      </Panel>
    </div>
  );
}
