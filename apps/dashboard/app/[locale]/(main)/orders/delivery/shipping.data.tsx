import { getShippingOverview } from "@/actions/shipping";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { Note } from "@/components/seller-ui";
import { ShippingWorkspace } from "./shipping-workspace.client";

/** `storeId`: the store in the address, already checked by the page (getShippingOverview checks it again). */
export async function ShippingData({ storeId, view = "orders" }: { storeId: string; view?: "orders" | "riders" }) {
  // The key resets picks and dialogs when the seller opens another store.
  // Same per-request read as the page's. Riders are the owner's people: staff assign them, never manage them (F-09d).
  const [res, { actor }] = await Promise.all([getShippingOverview(storeId), loadStorePageAccessFor(storeId, "orders.view")]);

  if (!res.success || !res.data) {
    return <Note tone="danger">{res.error ?? "Could not load your shipping data."}</Note>;
  }

  return (
    <ShippingWorkspace
      key={storeId}
      orders={res.data.orders}
      riders={res.data.riders}
      initialView={actor.kind === "staff" ? "orders" : view}
      manageRiders={actor.kind === "owner"}
    />
  );
}
