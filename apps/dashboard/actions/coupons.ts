"use server";

import { applyInvalidation, invalidateSellerCoupons } from "@workspace/cache";
import { db, coupons, couponUsage, productTranslations, products, sellers } from "@workspace/db";
import { parsePriceJson } from "@workspace/lib";
import { storeHostname } from "@workspace/lib/storefront";
import {
  deleteCoupon,
  saveCoupon,
  setCouponActive,
  toSellerCouponRow,
  type SaveCouponError,
  type SellerCouponInput,
  type SellerCouponRow,
} from "@workspace/lib/store-api/coupon-rules/server";
import { and, desc, eq, exists, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { getUser } from "./auth";
import { isAccessError, loadOrderAccessLock, type StoreAccessContext } from "@/lib/auth/require-seller.server";
import { requireProductStore } from "@/lib/products/product-store.server";
import { couponInStore, productInStore } from "@workspace/lib/stores/scope/server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { resolveCouponById, resolveCouponStore } from "@/app/[locale]/(main)/coupons/_components/coupon-access.server";

// The coupon rules live in packages/lib, shared with the API and the assistants (ROADMAP.md F-17b).
export type { SaveCouponError, SellerCouponInput, SellerCouponRow };

export type CouponProductOption = {
  id: string;
  title: string;
  image: string | null;
  price: number | null;
  isActive: boolean;
};

export type SellerCouponsPage = {
  coupons: SellerCouponRow[];
  storeHost: string | null;
  /**
   * The store whose products the product picker offers and a product target is
   * checked against (F-87c): the store in the page's URL (`/stores/<id>/coupons`,
   * F-145d). The server checks it again on every call.
   */
  productStoreId: string | null;
  /** The seller's stores for the "Apply on" choice (shown with more than one). */
  stores: { id: string; name: string }[];
};

/** Store pages read the seller's coupons through the cache (the pop-up, coupon sections). */
async function invalidateStoreCoupons(sellerId: string) {
  await applyInvalidation(invalidateSellerCoupons(sellerId), {
    from: "dashboard",
    mode: "action",
  });
  revalidateDashboardPath("/stores/[storeId]/coupons", "page");
}

async function getSellerId() {
  const session = await getUser().catch(() => null);
  return session?.user?.id ?? null;
}

/**
 * Everything the coupons page needs, in one round trip. The list (and its
 * uses and totals) is the page's store's coupons plus the "All stores"
 * ones (F-87k). The store only filters this read: every write names its
 * store explicitly.
 */
export async function getSellerCouponsPage(storeId: string): Promise<SellerCouponsPage> {
  // A store shared with the session user (F-09d, marketing.manage); null runs the owner code below.
  let shared: StoreAccessContext | null;
  try {
    shared = await resolveCouponStore(storeId, "marketing.view");
  } catch (error) {
    if (isAccessError(error)) return { coupons: [], storeHost: null, productStoreId: null, stores: [] };
    throw error;
  }
  if (shared) return staffCouponsPage(shared);
  const sellerId = await getSellerId();
  if (!sellerId) return { coupons: [], storeHost: null, productStoreId: null, stores: [] };

  // A coupon's uses and discount follow from orders: hidden until activation (ROADMAP.md F-68).
  const [{ ordersLocked: locked }, sellerStores] = await Promise.all([
    loadOrderAccessLock(sellerId),
    getSellerStores().catch(() => null),
  ]);
  // The store in the page's URL, only when it is one of the session seller's own (rule 5): this is a
  // server action, so the id is never trusted. Anything else reads nothing.
  const productStoreId = sellerStores?.stores.some((store) => store.id === storeId) ? storeId : null;
  if (!productStoreId) return { coupons: [], storeHost: null, productStoreId: null, stores: [] };
  const own = and(eq(coupons.sellerId, sellerId), couponInStore(productStoreId));
  const [couponRows, discountRows, seller] = await Promise.all([
    db.query.coupons.findMany({
      where: own,
      orderBy: [desc(coupons.createdAt)],
    }),
    locked
      ? []
      : db
          .select({
            couponId: couponUsage.couponId,
            total: sql<string>`coalesce(sum(${couponUsage.discountAmount}), 0)`,
          })
          .from(couponUsage)
          .innerJoin(coupons, eq(coupons.id, couponUsage.couponId))
          .where(own)
          .groupBy(couponUsage.couponId),
    db.query.sellers.findFirst({
      where: eq(sellers.id, sellerId),
      columns: { subdomain: true },
    }),
  ]);

  const discountByCoupon = new Map(
    discountRows.map((r) => [r.couponId, Number(r.total)])
  );

  return {
    coupons: couponRows.map((c) => ({
      ...toSellerCouponRow(c, discountByCoupon.get(c.id) ?? 0),
      ...(locked && { usageCount: 0 }),
    })),
    storeHost: seller?.subdomain
      ? storeHostname(seller.subdomain)
      : null,
    productStoreId,
    stores: (sellerStores?.stores ?? [])
      .filter((store) => store.status !== "archived")
      .map((store) => ({ id: store.id, name: store.name })),
  };
}

/**
 * The coupons page for a staff member (F-09d): only this store's own coupons
 * (no "All stores" ones, which reach the owner's other stores), in the
 * OWNER's account, under the owner's order lock; the store choice is this store.
 */
async function staffCouponsPage({ seller, store }: StoreAccessContext): Promise<SellerCouponsPage> {
  const sellerId = seller.sellerId;
  const { ordersLocked: locked } = await loadOrderAccessLock(sellerId);
  const own = and(eq(coupons.sellerId, sellerId), eq(coupons.storeId, store.id));
  const [couponRows, discountRows, owner] = await Promise.all([
    db.query.coupons.findMany({ where: own, orderBy: [desc(coupons.createdAt)] }),
    locked
      ? []
      : db
          .select({
            couponId: couponUsage.couponId,
            total: sql<string>`coalesce(sum(${couponUsage.discountAmount}), 0)`,
          })
          .from(couponUsage)
          .innerJoin(coupons, eq(coupons.id, couponUsage.couponId))
          .where(own)
          .groupBy(couponUsage.couponId),
    db.query.sellers.findFirst({ where: eq(sellers.id, sellerId), columns: { subdomain: true } }),
  ]);
  const discountByCoupon = new Map(discountRows.map((r) => [r.couponId, Number(r.total)]));
  return {
    coupons: couponRows.map((c) => ({
      ...toSellerCouponRow(c, discountByCoupon.get(c.id) ?? 0),
      ...(locked && { usageCount: 0 }),
    })),
    storeHost: owner?.subdomain ? storeHostname(owner.subdomain) : null,
    productStoreId: store.id,
    stores: [{ id: store.id, name: store.name }],
  };
}

const COUPON_PICKER_LIMIT = 40;

/**
 * The coupon product picker, loaded as the seller types: the newest products
 * matching a title in either language or the SKU, plus (with no search) the
 * already-chosen ones so they stay visible. Only products of the named store
 * (F-87c: the store must be the session seller's, products filtered with
 * `productInStore`, scope `managed`); ids from the client just narrow that.
 * The cross-sell form uses it too, with its page's store: a read of the
 * store's products, so staff with products.view may use it (F-09d); saving a
 * coupon stays owner-only.
 */
export async function searchCouponProducts(input: {
  storeId: string;
  query?: string;
  selectedIds?: string[];
}): Promise<CouponProductOption[]> {
  let scope: Awaited<ReturnType<typeof requireProductStore>>;
  try {
    scope = await requireProductStore(input?.storeId, { read: true, staff: "products.lookup" });
  } catch (error) {
    if (isAccessError(error)) return [];
    throw error;
  }
  const { sellerId } = scope.seller;

  const locale = await getLocale();
  const text = String(input?.query ?? "").trim().slice(0, 100);
  const selected = text ? [] : z.array(z.string().uuid()).max(500).catch([]).parse(input?.selectedIds);
  const pattern = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

  const fields = {
    id: products.id,
    price: products.price,
    status: products.status,
    image: sql<string | null>`${products.images}->>0`,
    // Nested: a one-table select strips the table name from a field's top-level columns.
    title: sql<string | null>`${sql`(SELECT t.title FROM ${productTranslations} t WHERE t.product_id = ${products.id} ORDER BY (t.locale = ${locale}) DESC LIMIT 1)`}`,
  };
  const own = and(eq(products.sellerId, sellerId), isNull(products.deletedAt), scope.inStore);

  const [chosen, found] = await Promise.all([
    selected.length
      ? db.select(fields).from(products).where(and(own, inArray(products.id, selected)))
      : Promise.resolve([]),
    db
      .select(fields)
      .from(products)
      .where(
        and(
          own,
          text
            ? or(
                ilike(products.sku, pattern),
                exists(
                  db
                    .select({ one: sql`1` })
                    .from(productTranslations)
                    .where(and(eq(productTranslations.productId, products.id), ilike(productTranslations.title, pattern))),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(products.createdAt))
      .limit(COUPON_PICKER_LIMIT),
  ]);

  const seen = new Set<string>();
  return [...chosen, ...found].flatMap((p) => {
    if (seen.has(p.id)) return [];
    seen.add(p.id);
    return [
      {
        id: p.id,
        title: p.title ?? "",
        image: p.image,
        price: parsePriceJson(p.price).final ?? null,
        isActive: p.status === "active",
      },
    ];
  });
}

/**
 * Creates a coupon, or updates one when `couponId` is given. `storeId` is the
 * form's "Apply on" choice (F-87k, owner 2026-11-12): one store, or null for
 * "All stores" (`store_id` null). The store is checked against the session
 * (`requireProductStore`): a foreign or forged one is `invalid_store`, or
 * `invalid_products` when the coupon has product targets (as a foreign
 * product always was). Product targets need one store and must be in it
 * (F-87c): with "All stores", or a product outside the store, the coupon is
 * `invalid_products`. Changing the store of an existing coupon is allowed on
 * the same rules.
 */
export async function saveSellerCoupon(
  storeId: string | null,
  input: SellerCouponInput,
  couponId?: string
): Promise<
  { success: true; data: SellerCouponRow } | { success: false; error: SaveCouponError }
> {
  // A store shared with the session user (F-09d, F-196): that store only, in the owner's account.
  // "All stores" (null) is never a staff target, so it runs the owner code below.
  let shared: StoreAccessContext | null = null;
  try {
    if (typeof storeId === "string") shared = await resolveCouponStore(storeId, couponId ? "marketing.edit" : "marketing.add", { forWrite: true });
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "invalid_store" };
    throw error;
  }
  if (shared) return saveStaffCoupon(shared, input, couponId);
  const sellerId = await getSellerId();
  if (!sellerId) return { success: false, error: "unauthorized" };

  const result = await saveCoupon({
    sellerId,
    storeId,
    input,
    couponId,
    loadStore: async (id) => {
      try {
        const scope = await requireProductStore(id);
        // The checked store, never the client's string.
        return { storeId: scope.store.id, inStore: scope.inStore };
      } catch (error) {
        if (isAccessError(error)) return null;
        throw error;
      }
    },
  });
  if (!result.success) return result;
  try {
    await invalidateStoreCoupons(sellerId);
  } catch (error) {
    console.error("Error saving coupon:", error);
    return { success: false, error: "unknown" };
  }
  return result;
}

/** `saveSellerCoupon` for a staff member: the coupon stays in, or moves to, their store only. */
async function saveStaffCoupon(
  { actor, seller, store }: StoreAccessContext,
  input: SellerCouponInput,
  couponId?: string,
): Promise<{ success: true; data: SellerCouponRow } | { success: false; error: SaveCouponError }> {
  const sellerId = seller.sellerId;
  const catalogSplit = await isSwitchOn("stores_catalog_split");
  const result = await saveCoupon({
    sellerId,
    storeId: store.id,
    input,
    couponId,
    // Only the checked store; product targets must be in it (the owner path's rule, scope `managed`).
    loadStore: async (id) =>
      id === store.id
        ? { storeId: store.id, inStore: productInStore(store.id, { catalogSplit, scope: "managed", actor: actor.kind }) }
        : null,
    // An update touches only a coupon of this store, never an "All stores" one.
    where: eq(coupons.storeId, store.id),
  });
  if (!result.success) return result;
  try {
    await invalidateStoreCoupons(sellerId);
  } catch (error) {
    console.error("Error saving coupon:", error);
    return { success: false, error: "unknown" };
  }
  return result;
}

/** The staff access for a coupon given by id (F-09d): null runs the owner code; `false` is a refusal. */
async function couponStaff(couponId: unknown, permission: "marketing.edit" | "marketing.delete"): Promise<StoreAccessContext | null | false> {
  try {
    return await resolveCouponById(couponId, permission);
  } catch (error) {
    if (isAccessError(error)) return false;
    throw error;
  }
}

export async function setSellerCouponActive(
  couponId: string,
  isActive: boolean
): Promise<{ success: boolean }> {
  const shared = await couponStaff(couponId, "marketing.edit");
  if (shared === false) return { success: false };
  if (shared) {
    const ok = await setCouponActive({
      sellerId: shared.seller.sellerId,
      couponId,
      isActive,
      where: eq(coupons.storeId, shared.store.id),
    });
    await invalidateStoreCoupons(shared.seller.sellerId);
    return { success: ok };
  }
  const sellerId = await getSellerId();
  if (!sellerId) return { success: false };

  const success = await setCouponActive({ sellerId, couponId, isActive });
  await invalidateStoreCoupons(sellerId);
  return { success };
}

/**
 * Deletes an unused coupon. A coupon that already discounted an order is
 * kept for the order history and switched off instead.
 */
export async function deleteSellerCoupon(
  couponId: string
): Promise<{ success: boolean; archived?: boolean }> {
  const shared = await couponStaff(couponId, "marketing.delete");
  if (shared === false) return { success: false };
  if (shared) {
    const outcome = await deleteCoupon({ sellerId: shared.seller.sellerId, couponId, where: eq(coupons.storeId, shared.store.id) });
    if (outcome === "not_found") return { success: false };
    await invalidateStoreCoupons(shared.seller.sellerId);
    return outcome === "archived" ? { success: true, archived: true } : { success: true };
  }
  const sellerId = await getSellerId();
  if (!sellerId) return { success: false };

  const outcome = await deleteCoupon({ sellerId, couponId });
  if (outcome === "not_found") return { success: false };
  await invalidateStoreCoupons(sellerId);
  return outcome === "archived" ? { success: true, archived: true } : { success: true };
}
