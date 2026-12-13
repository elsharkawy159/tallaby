import { getShippingOverview } from "@/actions/shipping";
import { Note } from "@/components/seller-ui";
import { ShippingWorkspace } from "./shipping-workspace.client";

/** `storeId`: the store in the address, already checked by the page (getShippingOverview checks it again). */
export async function ShippingData({ storeId, view = "orders" }: { storeId: string; view?: "orders" | "riders" }) {
  // The key resets picks and dialogs when the seller opens another store.
  const res = await getShippingOverview(storeId);

  if (!res.success || !res.data) {
    return <Note tone="danger">{res.error ?? "Could not load your shipping data."}</Note>;
  }

  return <ShippingWorkspace key={storeId} orders={res.data.orders} riders={res.data.riders} initialView={view} />;
}
