"use server";

import { cookies } from "next/headers";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { getSessionUser } from "@/lib/auth/session.server";
import { SELECTED_STORE_COOKIE } from "@/lib/stores/current-store.server";
import { findSelectableSharedStore, findSelectableStore, selectedStoreCookieOptions } from "@/lib/stores/select-store.server";

/**
 * Remembers which store the sidebar's store-scoped links open. Only the
 * seller's own stores are accepted, or a store shared with the signed-in user
 * through an active membership (F-09c; a user with no seller account has only
 * those). Navigation preference only (PLAN.md §7.1): every page and action
 * still checks the store itself.
 */
export async function selectStore(storeId: string): Promise<{ success: boolean }> {
  let store: { id: string } | null = null;
  try {
    const seller = await requireSeller();
    store = await findSelectableStore(seller.sellerId, storeId);
  } catch (error) {
    // Only "no seller account" falls through to the shared stores; anything else is unchanged.
    if (!isAccessError(error) || error.code !== "no_seller") throw error;
  }
  if (!store) {
    const user = await getSessionUser();
    if (!user) return { success: false };
    store = await findSelectableSharedStore(user.id, storeId);
  }
  if (!store) return { success: false };
  (await cookies()).set(SELECTED_STORE_COOKIE, store.id, selectedStoreCookieOptions());
  return { success: true };
}
