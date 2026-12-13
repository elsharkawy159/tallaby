import { getSellerStores } from "@/lib/stores/current-store.server";
import { SelectStoreOnVisit } from "./select-store-on-visit.client";

/**
 * Renders the client sync only when the store in the address is one of the
 * session seller's own (getSellerStores lists only those), not archived, and
 * not already selected. A foreign or unknown id renders nothing (the page 404s).
 * Cookies can't be written while rendering, so the client asks the store
 * switcher's selectStore action, which checks the store again (rule 5).
 */
export async function SelectStoreOnVisitData({ params }: { params: Promise<{ storeId: string }> }) {
  const [{ storeId }, stores] = await Promise.all([params, getSellerStores().catch(() => null)]);
  if (!stores) return null;
  const store = stores.stores.find((s) => s.id === storeId && s.status !== "archived");
  if (!store || stores.selected?.id === store.id) return null;
  return <SelectStoreOnVisit storeId={store.id} />;
}
