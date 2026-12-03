import { StoreApiError } from "../errors.lib";
import { isoDateTime, isoOrNull, money, moneyOrNull } from "../format.lib";
import type { ApiCoupon } from "./coupons.dto";
import type { SaveCouponError, SellerCouponInput, SellerCouponRow } from "./seller-coupons.server";

/** Coupon rows and errors as the API shows them (ROADMAP.md F-17b). Pure. */

export function couponState(
  coupon: Pick<SellerCouponRow, "isActive" | "startsAt" | "expiresAt" | "usageLimit" | "usageCount">,
  now: Date = new Date(),
): ApiCoupon["state"] {
  if (!coupon.isActive) return "off";
  if (new Date(coupon.expiresAt) <= now) return "expired";
  if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) return "used_up";
  return new Date(coupon.startsAt) > now ? "scheduled" : "active";
}

export function toApiCoupon(row: SellerCouponRow, currency: string, discountGiven: number | string | null, now?: Date): ApiCoupon {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    discountType: row.discountType,
    discountValue: money(row.discountValue),
    minimumPurchase: moneyOrNull(row.minimumPurchase),
    maximumDiscount: moneyOrNull(row.maximumDiscount),
    currency,
    usageLimit: row.usageLimit,
    usageCount: row.usageCount,
    perUserLimit: row.perUserLimit,
    productIds: row.productIds,
    showInCart: row.showInCart,
    popup: row.popup,
    allStores: row.storeId === null,
    isActive: row.isActive,
    state: couponState(row, now),
    discountGiven: moneyOrNull(discountGiven),
    startsAt: isoDateTime(row.startsAt),
    expiresAt: isoDateTime(row.expiresAt),
    createdAt: isoOrNull(row.createdAt),
  };
}

/** A saved coupon as the dashboard's form would send it back, to change only some fields. */
export function couponFormInput(row: SellerCouponRow): SellerCouponInput {
  return {
    code: row.code,
    name: row.name,
    discountType: row.discountType,
    discountValue: row.discountValue,
    minimumPurchase: row.minimumPurchase,
    maximumDiscount: row.maximumDiscount,
    usageLimit: row.usageLimit,
    perUserLimit: row.perUserLimit,
    productIds: row.productIds,
    channels: ["storefront"],
    showInCart: row.showInCart,
    popup: row.popup,
    startsAt: isoDateTime(row.startsAt),
    expiresAt: isoDateTime(row.expiresAt),
  };
}

const invalid = (path: string, message: string) => new StoreApiError("validation_failed", `${path}: ${message}`, { issues: [{ path, message }] });

export function couponError(error: SaveCouponError): StoreApiError {
  switch (error) {
    case "code_taken":
      return new StoreApiError("conflict", "That code is already used by another coupon on Tallaby. Pick another one.", { reason: "code_taken" });
    case "invalid_dates":
      return invalid("expiresAt", "must be after startsAt");
    case "invalid_products":
      return invalid("productIds", "every product must be in this store");
    case "invalid_input":
      return invalid("discountValue", "must be above 0, and at most 90 for a percentage");
    case "not_found":
    case "invalid_store":
      return new StoreApiError("not_found", "Coupon not found in this store.");
    default:
      return new StoreApiError("internal_error", "The coupon could not be saved. Try again in a moment.");
  }
}
