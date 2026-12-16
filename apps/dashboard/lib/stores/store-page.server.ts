import { cache } from "react";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { getStore, type StoreRow } from "@workspace/lib/stores/server";
import type { StaffPermission } from "@workspace/lib/staff";
import {
  isAccessError,
  requireStore,
  requireStoreAccess,
  type SellerContext,
  type StoreActor,
  type StoreContext,
} from "@/lib/auth/require-seller.server";

/** A missing, deleted or foreign store is a 404; no session goes to login, no seller row to signup. */
async function onAccessError(error: unknown): Promise<never> {
  if (isAccessError(error)) {
    if (error.code === "unauthorized") redirect({ href: "/login", locale: await getLocale() });
    if (error.code === "no_seller") redirect({ href: "/signup", locale: await getLocale() });
    notFound();
  }
  throw error;
}

/**
 * Loads a store for a /stores/[storeId]/… page. A missing, deleted or foreign
 * store is a 404 (never "forbidden", so existence is not revealed). Once per
 * request: a layout and its page both call it.
 */
export const loadStorePage = cache(async (storeId: string): Promise<StoreRow> => {
  try {
    const { seller } = await requireStore(storeId);
    const store = await getStore(seller.sellerId, storeId);
    if (!store) notFound();
    return store;
  } catch (error) {
    return onAccessError(error);
  }
});

/**
 * `loadStorePage` for a page that needs only the checked store's id, name,
 * subdomain and status: the same checks and redirects, without reading the
 * whole `stores` row (requireStore already read these columns, per request).
 */
export const loadStorePageAccess = cache(async (storeId: string): Promise<StoreContext> => {
  try {
    const { store } = await requireStore(storeId);
    return store;
  } catch (error) {
    return onAccessError(error);
  }
});

/**
 * `loadStorePageAccess` for a page a staff member may also open (F-09d): the
 * same checks as loadStorePageFor without reading the whole `stores` row.
 * `seller` is the OWNER's account (use `seller.sellerId`, e.g. for the order
 * lock); `actor` says who is looking. Once per request.
 */
export const loadStorePageAccessFor = cache(
  async (
    storeId: string,
    permission: StaffPermission | "member",
  ): Promise<{ actor: StoreActor; seller: SellerContext; store: StoreContext }> => {
    try {
      return await requireStoreAccess(storeId, permission);
    } catch (error) {
      return onAccessError(error);
    }
  },
);

/**
 * `loadStorePage` for a page a staff member may also open (F-09c): the store's
 * owner or a member whose role has `permission` (`"member"`: any active
 * membership). Same redirects, and a missing, foreign, deleted or forged store
 * (or a missing permission) is a 404. `actor` says who is looking; `seller`
 * is the owner's account (see StoreAccessContext). Once per request.
 */
export const loadStorePageFor = cache(
  async (
    storeId: string,
    permission: StaffPermission | "member",
  ): Promise<{ actor: StoreActor; seller: SellerContext; store: StoreRow }> => {
    try {
      const { actor, seller } = await requireStoreAccess(storeId, permission);
      const store = await getStore(seller.sellerId, storeId);
      if (!store) notFound();
      return { actor, seller, store };
    } catch (error) {
      return onAccessError(error);
    }
  },
);

/**
 * A Store settings page (F-09d). The store is read once per request with the
 * settings layout (`loadStorePageFor(storeId, "member")`); then `permission`:
 * a staff member whose role lacks it gets a 404, and `"owner"` keeps the page
 * owner only. The owner has every permission, so the owner path is
 * loadStorePage's (same checks, same redirects).
 */
export async function loadStoreSettingsPage(
  storeId: string,
  permission: StaffPermission | "owner",
): Promise<{ actor: StoreActor; seller: SellerContext; store: StoreRow }> {
  const page = await loadStorePageFor(storeId, "member");
  const allowed = permission === "owner" ? page.actor.kind === "owner" : page.actor.permissions.includes(permission);
  if (!allowed) notFound();
  return page;
}
