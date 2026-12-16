import { notFound } from "next/navigation";
import type { StoreRow } from "@workspace/lib/stores/server";
import type { StaffPermission } from "@workspace/lib/staff";
import type { SellerContext, StoreActor } from "@/lib/auth/require-seller.server";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePage, loadStorePageFor } from "./store-page.server";

/**
 * Loads the store for a /stores/[storeId]/website/… page: a foreign or
 * missing store is a 404 (loadStorePage), and so is a seller outside the
 * store-builder rollout (STORE_BUILDER_SELLER_IDS), like the editor.
 * `staff`: the permission a staff member of a shared store needs to open the
 * page (F-09d); `store.sellerId` is then the OWNER's. Omitted: owner only.
 */
export async function loadWebsiteStorePage(storeId: string, staff?: StaffPermission): Promise<StoreRow> {
  if (staff) return (await loadWebsiteStorePageFor(storeId, staff)).store;
  const store = await loadStorePage(storeId);
  if (!storeBuilderEnabled(store.sellerId)) notFound();
  return store;
}

/**
 * `loadWebsiteStorePage` with who is looking (F-09d): `actor` is the owner
 * (every permission) or the staff member, for a page that shows part of
 * itself only to some roles (Forms: the submissions inbox).
 */
export async function loadWebsiteStorePageFor(
  storeId: string,
  staff: StaffPermission,
): Promise<{ actor: StoreActor; seller: SellerContext; store: StoreRow }> {
  const page = await loadStorePageFor(storeId, staff);
  if (!storeBuilderEnabled(page.store.sellerId)) notFound();
  return page;
}
