/**
 * Which cart lines a coupon may discount, and where it may be redeemed.
 *
 * A coupon with `seller_id` is funded by that seller: it only ever discounts
 * the seller's own products, whether the cart is on tallaby.com or on the
 * seller's storefront. `applicable_to` can narrow it further to specific
 * products and to one sales channel.
 */

/** tallaby.com marketplace vs a seller's {subdomain}.tallaby.com storefront. */
export type CouponChannel = 'marketplace' | 'storefront'

export const COUPON_CHANNELS: readonly CouponChannel[] = [
  'marketplace',
  'storefront',
]

/**
 * Discount types a seller can issue. `free_shipping` (F-150g) waives the
 * delivery fee on the seller's own store and is saved with value 0.
 */
export const SELLER_COUPON_DISCOUNT_TYPES = [
  'percentage',
  'fixed_amount',
  'free_shipping',
] as const

export type SellerCouponDiscountType =
  (typeof SELLER_COUPON_DISCOUNT_TYPES)[number]

export interface CouponScopeInput {
  sellerId: string | null
  applicableTo: unknown
}

export interface CouponScopeLine {
  productId: string
  sellerId: string
}

function readApplicableTo(applicableTo: unknown): {
  productIds?: unknown
  channels?: unknown
} {
  return applicableTo && typeof applicableTo === 'object'
    ? (applicableTo as { productIds?: unknown; channels?: unknown })
    : {}
}

/** Product ids the coupon is limited to, or null when it covers every product. */
export function getCouponProductIds(applicableTo: unknown): string[] | null {
  const { productIds } = readApplicableTo(applicableTo)
  if (!Array.isArray(productIds)) return null
  const ids = productIds.filter((id): id is string => typeof id === 'string')
  return ids.length > 0 ? ids : null
}

/** Channels the coupon works on; both when unset. */
export function getCouponChannels(applicableTo: unknown): CouponChannel[] {
  const { channels } = readApplicableTo(applicableTo)
  if (!Array.isArray(channels)) return [...COUPON_CHANNELS]
  const valid = channels.filter((c): c is CouponChannel =>
    COUPON_CHANNELS.includes(c as CouponChannel),
  )
  return valid.length > 0 ? valid : [...COUPON_CHANNELS]
}

export function isCouponAllowedOnChannel(
  coupon: CouponScopeInput,
  channel: CouponChannel,
): boolean {
  return getCouponChannels(coupon.applicableTo).includes(channel)
}

export function isLineEligibleForCoupon(
  coupon: CouponScopeInput,
  line: CouponScopeLine,
): boolean {
  if (coupon.sellerId && line.sellerId !== coupon.sellerId) return false
  const productIds = getCouponProductIds(coupon.applicableTo)
  if (productIds && !productIds.includes(line.productId)) return false
  return true
}

/**
 * Which store a coupon works in (F-87k, owner 2026-11-12): `store_id` null is
 * "All stores" (every store of the seller, and the legacy rows from before the
 * split), otherwise only that one store. `storeId` is the store of the request
 * or cart (never a client value); null/undefined is the marketplace, where a
 * store coupon never works. Callers treat a coupon outside the store exactly
 * like an unknown code.
 */
export function isCouponInStore(
  coupon: { storeId: string | null },
  storeId: string | null | undefined,
): boolean {
  if (coupon.storeId == null) return true
  return storeId != null && coupon.storeId === storeId
}

/**
 * Whether a seller's free-delivery coupon may waive this cart's delivery fee
 * (F-150g): only on that seller's own store, where the cart and its one
 * delivery fee are the store's. `storeSellerId` is the seller of the cart's
 * store (from the cart row or the request host, never from a client); null on
 * the marketplace, where a seller coupon never waives delivery. Platform
 * coupons (`sellerId` null) are not store coupons: callers keep their own
 * rule for those.
 */
export function isOwnStoreCoupon(
  coupon: { sellerId: string | null },
  storeSellerId: string | null | undefined,
): boolean {
  return coupon.sellerId != null && storeSellerId != null && coupon.sellerId === storeSellerId
}

/**
 * A seller coupon's "Apply on" target: products belong to one store now, so a
 * coupon limited to some products must target one store (`storeId`); "All
 * stores" (null) is whole-order only. Whether the store is the seller's and
 * the products are in it is checked by the caller against the database.
 */
export function sellerCouponTargetError(target: {
  storeId: string | null
  productIds: readonly string[] | null
}): 'invalid_products' | null {
  if (target.storeId == null && target.productIds && target.productIds.length > 0) return 'invalid_products'
  return null
}

/**
 * Splits `discount` across lines in proportion to each line's subtotal, so
 * the parts add up to the discount exactly (the last line absorbs rounding).
 */
export function allocateDiscountAcrossLines(
  discount: number,
  lineSubtotals: number[],
): number[] {
  const total = lineSubtotals.reduce((sum, value) => sum + value, 0)
  if (discount <= 0 || total <= 0) return lineSubtotals.map(() => 0)

  const capped = Math.min(discount, total)
  let remaining = Math.round(capped * 100)
  return lineSubtotals.map((value, index) => {
    if (index === lineSubtotals.length - 1) return remaining / 100
    const cents = Math.min(
      remaining,
      Math.round((capped * value * 100) / total),
    )
    remaining -= cents
    return cents / 100
  })
}
