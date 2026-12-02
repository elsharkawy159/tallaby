"use server";

import { applyInvalidation, invalidateSellerCoupons } from "@workspace/cache";
import { db, coupons, couponUsage, productTranslations, products, sellers } from "@workspace/db";
import { uniqueViolationConstraint } from "@workspace/lib/fulfillment/server";
import { parsePriceJson } from "@workspace/lib";
import {
  SELLER_COUPON_DISCOUNT_TYPES,
  getCouponChannels,
  getCouponProductIds,
  sellerCouponTargetError,
  type CouponChannel,
  type SellerCouponDiscountType,
} from "@workspace/lib/orders/coupon-scope";
import {
  COUPON_POPUP_MAX_MINUTES,
  COUPON_POPUP_TRIGGERS,
  isCouponPopupTrigger,
  type CouponPopupTrigger,
} from "@workspace/lib/orders/coupon-popup";
import { and, desc, eq, exists, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { getUser } from "./auth";
import { isAccessError, loadOrderAccessLock } from "@/lib/auth/require-seller.server";
import { requireProductStore } from "@/lib/products/product-store.server";
import { couponInStore } from "@workspace/lib/stores/scope/server";
import { getSellerStores } from "@/lib/stores/current-store.server";

export type SellerCouponRow = {
  id: string;
  code: string;
  name: string;
  discountType: SellerCouponDiscountType;
  discountValue: number;
  minimumPurchase: number | null;
  maximumDiscount: number | null;
  usageLimit: number | null;
  usageCount: number;
  perUserLimit: number | null;
  productIds: string[] | null;
  channels: CouponChannel[];
  /** Store pop-up (0114): when it opens, and the visitor's minutes to use the code. */
  popup: { trigger: CouponPopupTrigger; durationMinutes: number } | null;
  showInCart: boolean;
  /** "Apply on" (F-87k): the one store it works in, or null for all the seller's stores. */
  storeId: string | null;
  isActive: boolean;
  startsAt: string;
  expiresAt: string;
  createdAt: string | null;
  discountGiven: number;
};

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
   * checked against (F-87c): the sidebar's selected store, as /coupons has no
   * store in its URL. The server checks it again on every call.
   */
  productStoreId: string | null;
  /** The seller's stores for the "Apply on" choice (shown with more than one). */
  stores: { id: string; name: string }[];
};

/** Error codes the client maps to `coupons.errors.*` messages. */
export type SaveCouponError =
  | "unauthorized"
  | "invalid_input"
  | "code_taken"
  | "invalid_dates"
  | "invalid_products"
  | "invalid_store"
  | "not_found"
  | "unknown";

const STORE_ROOT_DOMAIN = "tallaby.com";

const optionalAmount = z.number().positive().max(10_000_000).nullable();
const optionalCount = z.number().int().positive().max(1_000_000).nullable();

const couponInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,24}$/),
    name: z.string().trim().min(1).max(80),
    discountType: z.enum(SELLER_COUPON_DISCOUNT_TYPES),
    discountValue: z.number().positive(),
    minimumPurchase: optionalAmount,
    maximumDiscount: optionalAmount,
    usageLimit: optionalCount,
    perUserLimit: optionalCount,
    productIds: z.array(z.string().uuid()).max(500).nullable(),
    // Seller coupons work on the seller's own store(s) only (owner,
    // 2026-10-21): a marketplace channel is refused, not silently kept.
    channels: z.array(z.literal("storefront")).min(1),
    showInCart: z.boolean().default(false),
    popup: z
      .object({
        trigger: z.enum(COUPON_POPUP_TRIGGERS),
        durationMinutes: z.number().int().min(1).max(COUPON_POPUP_MAX_MINUTES),
      })
      .nullable(),
    startsAt: z.string().datetime({ offset: true }),
    expiresAt: z.string().datetime({ offset: true }),
  })
  .refine(
    (v) =>
      v.discountType === "percentage"
        ? v.discountValue <= 90
        : v.discountValue <= 10_000_000,
    { path: ["discountValue"] }
  );

export type SellerCouponInput = z.input<typeof couponInputSchema>;

/** Store pages read the seller's coupons through the cache (the pop-up, coupon sections). */
async function invalidateStoreCoupons(sellerId: string) {
  await applyInvalidation(invalidateSellerCoupons(sellerId), {
    from: "dashboard",
    mode: "action",
  });
  revalidateDashboardPath("/coupons");
}

async function getSellerId() {
  const session = await getUser().catch(() => null);
  return session?.user?.id ?? null;
}

function toRow(
  coupon: typeof coupons.$inferSelect,
  discountGiven: number
): SellerCouponRow {
  return {
    id: coupon.id,
    code: coupon.code,
    name: coupon.name,
    discountType:
      coupon.discountType === "fixed_amount" ? "fixed_amount" : "percentage",
    discountValue: Number(coupon.discountValue),
    minimumPurchase:
      coupon.minimumPurchase != null ? Number(coupon.minimumPurchase) : null,
    maximumDiscount:
      coupon.maximumDiscount != null ? Number(coupon.maximumDiscount) : null,
    usageLimit: coupon.usageLimit,
    usageCount: coupon.usageCount ?? 0,
    perUserLimit: coupon.perUserLimit,
    productIds: getCouponProductIds(coupon.applicableTo),
    channels: getCouponChannels(coupon.applicableTo),
    popup:
      isCouponPopupTrigger(coupon.popupTrigger) && coupon.popupDurationMinutes
        ? { trigger: coupon.popupTrigger, durationMinutes: coupon.popupDurationMinutes }
        : null,
    showInCart: coupon.showInCart,
    storeId: coupon.storeId ?? null,
    isActive: coupon.isActive ?? false,
    startsAt: coupon.startsAt,
    expiresAt: coupon.expiresAt,
    createdAt: coupon.createdAt,
    discountGiven,
  };
}

/**
 * Everything the coupons page needs, in one round trip. The list (and its
 * uses and totals) is the selected store's coupons plus the "All stores"
 * ones (F-87k); with no store, the whole account as before. The selected
 * store only filters this read: every write names its store explicitly.
 */
export async function getSellerCouponsPage(): Promise<SellerCouponsPage> {
  const sellerId = await getSellerId();
  if (!sellerId) return { coupons: [], storeHost: null, productStoreId: null, stores: [] };

  // A coupon's uses and discount follow from orders: hidden until activation (ROADMAP.md F-68).
  const [{ ordersLocked: locked }, sellerStores] = await Promise.all([
    loadOrderAccessLock(sellerId),
    getSellerStores().catch(() => null),
  ]);
  const productStoreId = sellerStores?.selected?.id ?? null;
  const own = and(eq(coupons.sellerId, sellerId), productStoreId ? couponInStore(productStoreId) : undefined);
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
      ...toRow(c, discountByCoupon.get(c.id) ?? 0),
      ...(locked && { usageCount: 0 }),
    })),
    storeHost: seller?.subdomain
      ? `${seller.subdomain}.${STORE_ROOT_DOMAIN}`
      : null,
    productStoreId,
    stores: (sellerStores?.stores ?? [])
      .filter((store) => store.status !== "archived")
      .map((store) => ({ id: store.id, name: store.name })),
  };
}

const COUPON_PICKER_LIMIT = 40;

/**
 * The coupon product picker, loaded as the seller types: the newest products
 * matching a title in either language or the SKU, plus (with no search) the
 * already-chosen ones so they stay visible. Only products of the named store
 * (F-87c: the store must be the session seller's, products filtered with
 * `productInStore`, scope `managed`); ids from the client just narrow that.
 * The cross-sell form uses it too, with its page's store.
 */
export async function searchCouponProducts(input: {
  storeId: string;
  query?: string;
  selectedIds?: string[];
}): Promise<CouponProductOption[]> {
  let scope: Awaited<ReturnType<typeof requireProductStore>>;
  try {
    scope = await requireProductStore(input?.storeId, { read: true });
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
  const sellerId = await getSellerId();
  if (!sellerId) return { success: false, error: "unauthorized" };

  const parsed = couponInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const v = parsed.data;

  if (new Date(v.expiresAt) <= new Date(v.startsAt)) {
    return { success: false, error: "invalid_dates" };
  }

  const productIds = v.productIds?.length ? [...new Set(v.productIds)] : null;
  const targetError = sellerCouponTargetError({ storeId, productIds });
  if (targetError) return { success: false, error: targetError };

  let targetStoreId: string | null = null;
  if (storeId !== null) {
    let scope: Awaited<ReturnType<typeof requireProductStore>>;
    try {
      scope = await requireProductStore(storeId);
    } catch (error) {
      // With products, shown as "pick them again": the store isn't this seller's, so neither are the products.
      if (isAccessError(error)) return { success: false, error: productIds ? "invalid_products" : "invalid_store" };
      throw error;
    }
    // The checked store, never the client's string.
    targetStoreId = scope.store.id;
    if (productIds) {
      const owned = await db
        .select({ id: products.id })
        .from(products)
        .where(and(eq(products.sellerId, sellerId), inArray(products.id, productIds), scope.inStore));
      if (owned.length !== productIds.length) {
        return { success: false, error: "invalid_products" };
      }
    }
  }

  const values = {
    code: v.code,
    name: v.name,
    discountType: v.discountType,
    discountValue: v.discountValue.toFixed(2),
    minimumPurchase: v.minimumPurchase?.toFixed(2) ?? null,
    // A cap only means something on a percentage off.
    maximumDiscount:
      v.discountType === "percentage" ? v.maximumDiscount?.toFixed(2) ?? null : null,
    usageLimit: v.usageLimit,
    perUserLimit: v.perUserLimit,
    applicableTo: {
      ...(productIds ? { productIds } : {}),
      channels: [...new Set(v.channels)],
    },
    popupTrigger: v.popup?.trigger ?? null,
    popupDurationMinutes: v.popup?.durationMinutes ?? null,
    showInCart: v.showInCart,
    storeId: targetStoreId,
    startsAt: new Date(v.startsAt).toISOString(),
    expiresAt: new Date(v.expiresAt).toISOString(),
  };

  try {
    const [saved] = couponId
      ? await db
          .update(coupons)
          .set({ ...values, updatedAt: new Date().toISOString() })
          .where(and(eq(coupons.id, couponId), eq(coupons.sellerId, sellerId)))
          .returning()
      : await db
          .insert(coupons)
          .values({ ...values, sellerId, isActive: true, usageCount: 0 })
          .returning();

    if (!saved) return { success: false, error: "not_found" };

    await invalidateStoreCoupons(sellerId);
    return { success: true, data: toRow(saved, 0) };
  } catch (error) {
    if (uniqueViolationConstraint(error) !== null) {
      return { success: false, error: "code_taken" };
    }
    console.error("Error saving coupon:", error);
    return { success: false, error: "unknown" };
  }
}

export async function setSellerCouponActive(
  couponId: string,
  isActive: boolean
): Promise<{ success: boolean }> {
  const sellerId = await getSellerId();
  if (!sellerId) return { success: false };

  const updated = await db
    .update(coupons)
    .set({ isActive, updatedAt: new Date().toISOString() })
    .where(and(eq(coupons.id, couponId), eq(coupons.sellerId, sellerId)))
    .returning({ id: coupons.id });

  await invalidateStoreCoupons(sellerId);
  return { success: updated.length > 0 };
}

/**
 * Deletes an unused coupon. A coupon that already discounted an order is
 * kept for the order history and switched off instead.
 */
export async function deleteSellerCoupon(
  couponId: string
): Promise<{ success: boolean; archived?: boolean }> {
  const sellerId = await getSellerId();
  if (!sellerId) return { success: false };

  const owned = await db.query.coupons.findFirst({
    where: and(eq(coupons.id, couponId), eq(coupons.sellerId, sellerId)),
    columns: { id: true },
  });
  if (!owned) return { success: false };

  const used = await db.query.couponUsage.findFirst({
    where: eq(couponUsage.couponId, couponId),
    columns: { id: true },
  });

  if (used) {
    await db
      .update(coupons)
      .set({ isActive: false, updatedAt: new Date().toISOString() })
      .where(eq(coupons.id, couponId));
    await invalidateStoreCoupons(sellerId);
    return { success: true, archived: true };
  }

  await db.delete(coupons).where(eq(coupons.id, couponId));
  await invalidateStoreCoupons(sellerId);
  return { success: true };
}
