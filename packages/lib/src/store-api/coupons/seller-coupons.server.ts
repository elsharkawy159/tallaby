import { and, coupons, couponUsage, db, eq, inArray, products } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { z } from "zod";
import { uniqueViolationConstraint } from "../../fulfillment/server";
import {
  COUPON_POPUP_MAX_MINUTES,
  COUPON_POPUP_TRIGGERS,
  isCouponPopupTrigger,
  type CouponPopupTrigger,
} from "../../orders/coupon-popup.lib";
import {
  SELLER_COUPON_DISCOUNT_TYPES,
  getCouponChannels,
  getCouponProductIds,
  sellerCouponTargetError,
  type CouponChannel,
  type SellerCouponDiscountType,
} from "../../orders/coupon-scope.lib";

/**
 * The rules of a seller's coupon (ROADMAP.md F-17b): moved out of the
 * dashboard's actions/coupons.ts so the coupons page, the public API and the
 * assistants save, stop and delete coupons the same way. Server only. The
 * seller id comes from the session or the verified token; the caller purges
 * `invalidateSellerCoupons(sellerId)` afterwards.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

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
    // Any value for free delivery: it is saved as 0 (F-150g).
    discountValue: z.number().nonnegative(),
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
      v.discountType === "free_shipping" ||
      (v.discountValue > 0 &&
        (v.discountType === "percentage" ? v.discountValue <= 90 : v.discountValue <= 10_000_000)),
    { path: ["discountValue"] }
  );

export type SellerCouponInput = z.input<typeof couponInputSchema>;

export function toSellerCouponRow(
  coupon: typeof coupons.$inferSelect,
  discountGiven: number
): SellerCouponRow {
  return {
    id: coupon.id,
    code: coupon.code,
    name: coupon.name,
    discountType:
      coupon.discountType === "fixed_amount" || coupon.discountType === "free_shipping"
        ? coupon.discountType
        : "percentage",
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

/** A store the caller checked is this seller's, with the condition "this product is in it". */
export type CouponStore = { storeId: string; inStore: SQL };

/**
 * Creates a coupon, or updates one when `couponId` is given. `storeId` null is
 * "All stores"; another one goes through `loadStore`, which answers null when it
 * isn't the seller's. Product targets need one store and must be in it (F-87c,
 * F-87k). `where` narrows which coupon an update may touch (the API: its store's).
 */
export async function saveCoupon({
  sellerId,
  storeId,
  input,
  couponId,
  loadStore,
  where,
  q = db,
}: {
  sellerId: string;
  storeId: string | null;
  input: unknown;
  couponId?: string;
  loadStore: (storeId: string) => Promise<CouponStore | null>;
  where?: SQL;
  q?: Queryable;
}): Promise<{ success: true; data: SellerCouponRow } | { success: false; error: SaveCouponError }> {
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
    const scope = await loadStore(storeId);
    // With products, shown as "pick them again": the store isn't this seller's, so neither are the products.
    if (!scope) return { success: false, error: productIds ? "invalid_products" : "invalid_store" };
    targetStoreId = scope.storeId;
    if (productIds) {
      const owned = await q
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
    // Free delivery has no amount: it waives the store's delivery fee.
    discountValue: v.discountType === "free_shipping" ? "0.00" : v.discountValue.toFixed(2),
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
      ? await q
          .update(coupons)
          .set({ ...values, updatedAt: new Date().toISOString() })
          .where(and(eq(coupons.id, couponId), eq(coupons.sellerId, sellerId), where))
          .returning()
      : await q
          .insert(coupons)
          .values({ ...values, sellerId, isActive: true, usageCount: 0 })
          .returning();

    if (!saved) return { success: false, error: "not_found" };

    return { success: true, data: toSellerCouponRow(saved, 0) };
  } catch (error) {
    if (uniqueViolationConstraint(error) !== null) {
      return { success: false, error: "code_taken" };
    }
    console.error("Error saving coupon:", error);
    return { success: false, error: "unknown" };
  }
}

/** Turns a coupon on or off; false when it isn't there. */
export async function setCouponActive({
  sellerId,
  couponId,
  isActive,
  where,
  q = db,
}: {
  sellerId: string;
  couponId: string;
  isActive: boolean;
  where?: SQL;
  q?: Queryable;
}): Promise<boolean> {
  const updated = await q
    .update(coupons)
    .set({ isActive, updatedAt: new Date().toISOString() })
    .where(and(eq(coupons.id, couponId), eq(coupons.sellerId, sellerId), where))
    .returning({ id: coupons.id });
  return updated.length > 0;
}

/**
 * Deletes an unused coupon. A coupon that already discounted an order is
 * kept for the order history and switched off instead.
 */
export async function deleteCoupon({
  sellerId,
  couponId,
  where,
}: {
  sellerId: string;
  couponId: string;
  where?: SQL;
}): Promise<"deleted" | "archived" | "not_found"> {
  const owned = await db.query.coupons.findFirst({
    where: and(eq(coupons.id, couponId), eq(coupons.sellerId, sellerId), where),
    columns: { id: true },
  });
  if (!owned) return "not_found";

  const used = await db.query.couponUsage.findFirst({
    where: eq(couponUsage.couponId, couponId),
    columns: { id: true },
  });

  if (used) {
    await db
      .update(coupons)
      .set({ isActive: false, updatedAt: new Date().toISOString() })
      .where(eq(coupons.id, couponId));
    return "archived";
  }

  await db.delete(coupons).where(eq(coupons.id, couponId));
  return "deleted";
}
