import { getShippingOverview } from "@/actions/shipping";
import { Note } from "@/components/seller-ui";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { ShippingWorkspace } from "./shipping-workspace.client";

export async function ShippingData({ view = "orders" }: { view?: "orders" | "riders" }) {
  // Per-request cached: getShippingOverview reads the same selected store. The key
  // resets picks and dialogs when the seller switches store in the sidebar.
  const [res, { selected }] = await Promise.all([getShippingOverview(), getSellerStores()]);

  if (!res.success || !res.data) {
    return <Note tone="danger">{res.error ?? "Could not load your shipping data."}</Note>;
  }

  return <ShippingWorkspace key={selected?.id ?? "none"} orders={res.data.orders} riders={res.data.riders} initialView={view} />;
}
