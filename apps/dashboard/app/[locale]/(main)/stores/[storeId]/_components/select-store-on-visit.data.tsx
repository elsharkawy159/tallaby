import { cookies } from "next/headers";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { SELECTED_STORE_COOKIE } from "@/lib/stores/selected-store-cookie.lib";
import { getSharedStores } from "@/lib/staff/memberships.server";
import { SelectStoreOnVisit } from "./select-store-on-visit.client";

/**
 * Renders the client sync only when the store in the address is one of the
 * session seller's own (getSellerStores lists only those) or one shared with
 * the user (getSharedStores, F-09c), not archived, and not already the
 * cookie's. A foreign or unknown id renders nothing (the page 404s). Cookies
 * can't be written while rendering, so the client asks the store switcher's
 * selectStore action, which checks the store again (rule 5).
 */
export async function SelectStoreOnVisitData({ params }: { params: Promise<{ storeId: string }> }) {
  const [{ storeId }, own, shared, cookieStore] = await Promise.all([
    params,
    getSellerStores().catch(() => null),
    getSharedStores(),
    cookies(),
  ]);
  const store =
    own?.stores.find((s) => s.id === storeId && s.status !== "archived") ??
    shared.find((s) => s.id === storeId && s.status !== "archived");
  if (!store) return null;
  // Already the cookie's store, or the seller's fallback (primary) while no cookie points elsewhere.
  const wanted = cookieStore.get(SELECTED_STORE_COOKIE)?.value;
  if (wanted === store.id || (!wanted && own?.selected?.id === store.id)) return null;
  return <SelectStoreOnVisit storeId={store.id} />;
}
