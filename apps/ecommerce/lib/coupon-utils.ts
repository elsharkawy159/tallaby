/**
 * Coupon calculation utilities
 * Handles discount computation for various coupon types
 */

import { getThresholdShippingDiscount } from '@workspace/lib/shipping'
import {
  buildOrderDiscountLines,
  type OrderDiscountLine,
} from '@workspace/lib/orders'

export interface CouponData {
  id: string
  sellerId: string | null
  code: string
  name: string
  description: string | null
  discountType: 'percentage' | 'fixed_amount' | 'buy_x_get_y' | 'free_shipping'
  discountValue: string
  minimumPurchase: string | null
  maximumDiscount: string | null
  isActive: boolean
  isOneTimeUse: boolean
  usageLimit: number | null
  usageCount: number
  perUserLimit: number | null
  applicableTo: ApplicableToRules | null
  excludeItems: ExcludeItemsRules | null
  startsAt: string
  expiresAt: string
}

export interface ApplicableToRules {
  productIds?: string[]
  categoryIds?: string[]
  sellerIds?: string[]
  buy?: number
  get?: number
}

export interface ExcludeItemsRules {
  productIds?: string[]
  categoryIds?: string[]
}

export interface CartItemForCoupon {
  id: string
  productId: string
  sellerId: string
  categoryId?: string
  quantity: number
  price: string | number
}

export interface CouponCalculationResult {
  discountAmount: number
  shippingDiscount: number
  applicableSubtotal: number
  totalAfterDiscount: number
  error?: string
}

/**
 * Store-website shipping for the chosen address (store shipping spec §6.5);
 * null or absent on the marketplace and before an address is chosen.
 */
export type CheckoutStoreShipping = {
  kind: 'zone' | 'tallaby_rates' | 'not_covered' | 'outside_egypt' | 'pickup'
  daysMin?: number
  daysMax?: number
  codEnabled?: boolean
  /** A store rule charges cash on delivery differently (F-150): re-quote when the method changes. */
  codRule?: boolean
} | null

export interface CheckoutSummary {
  subtotal: number
  tax: number
  /** Null when destination address is not selected yet */
  shippingCost: number | null
  total: number
  discountAmount?: number
  shippingDiscount?: number
  /** Portion of shipping waived by sellers flagged sellers.free_delivery. */
  sellerFreeDeliveryDiscount?: number
  totalAfterDiscount?: number
  discounts?: OrderDiscountLine[]
  itemCount: number
  appliedCoupon?: {
    code: string
    name: string
    discountType: string
    discountValue?: string | number
  } | null
  storeShipping?: CheckoutStoreShipping
  /** The chosen address as a place key, for the COD deposit rules (F-21); null without one. */
  addressPlace?: string | null
}

/**
 * Get applicable items based on coupon rules
 */
function getApplicableItems(
  items: CartItemForCoupon[],
  coupon: CouponData
): CartItemForCoupon[] {
  let applicableItems = [...items]

  // Filter by seller if seller-specific coupon
  if (coupon.sellerId) {
    applicableItems = applicableItems.filter(
      item => item.sellerId === coupon.sellerId
    )
  }

  // Filter by applicable_to rules
  if (coupon.applicableTo) {
    const rules = coupon.applicableTo

    if (rules.productIds && rules.productIds.length > 0) {
      applicableItems = applicableItems.filter(item =>
        rules.productIds!.includes(item.productId)
      )
    }

    if (rules.categoryIds && rules.categoryIds.length > 0) {
      applicableItems = applicableItems.filter(
        item => item.categoryId && rules.categoryIds!.includes(item.categoryId)
      )
    }

    if (rules.sellerIds && rules.sellerIds.length > 0) {
      applicableItems = applicableItems.filter(item =>
        rules.sellerIds!.includes(item.sellerId)
      )
    }
  }

  // Exclude items based on exclude_items rules
  if (coupon.excludeItems) {
    const excludeRules = coupon.excludeItems

    if (excludeRules.productIds && excludeRules.productIds.length > 0) {
      applicableItems = applicableItems.filter(
        item => !excludeRules.productIds!.includes(item.productId)
      )
    }

    if (excludeRules.categoryIds && excludeRules.categoryIds.length > 0) {
      applicableItems = applicableItems.filter(
        item =>
          !item.categoryId ||
          !excludeRules.categoryIds!.includes(item.categoryId)
      )
    }
  }

  return applicableItems
}

/**
 * Calculate subtotal for a list of items
 */
function calculateSubtotal(items: CartItemForCoupon[]): number {
  return items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  )
}

/**
 * Calculate percentage discount
 */
function calculatePercentageDiscount(
  subtotal: number,
  discountValue: number,
  maximumDiscount: number | null
): number {
  let discount = subtotal * (discountValue / 100)

  if (maximumDiscount !== null && discount > maximumDiscount) {
    discount = maximumDiscount
  }

  return Math.min(discount, subtotal)
}

/**
 * Calculate fixed amount discount
 */
function calculateFixedDiscount(
  subtotal: number,
  discountValue: number,
  maximumDiscount: number | null
): number {
  let discount = discountValue

  if (maximumDiscount !== null && discount > maximumDiscount) {
    discount = maximumDiscount
  }

  return Math.min(discount, subtotal)
}

/**
 * Calculate buy X get Y discount
 * MVP: Simple implementation where discount_value represents free units
 * or applicable_to contains { buy: X, get: Y }
 */
function calculateBuyXGetYDiscount(
  items: CartItemForCoupon[],
  coupon: CouponData
): { discount: number; error?: string } {
  const rules = coupon.applicableTo

  // Get buy/get values from rules or use discountValue as free units
  const buyX = rules?.buy
  const getY = rules?.get ?? Number(coupon.discountValue)

  if (!buyX || !getY) {
    return {
      discount: 0,
      error: 'unsupportedCouponType'
    }
  }

  // Calculate based on qualifying items
  let totalDiscount = 0

  for (const item of items) {
    const eligibleSets = Math.floor(item.quantity / (buyX + getY))
    const freeItems = eligibleSets * getY
    const itemPrice = Number(item.price)
    totalDiscount += freeItems * itemPrice
  }

  return { discount: totalDiscount }
}

/**
 * Main discount calculation function
 */
export function calculateCouponDiscount(
  coupon: CouponData,
  items: CartItemForCoupon[],
  shippingCost: number,
  isGlobalShipping: boolean = true
): CouponCalculationResult {
  const applicableItems = getApplicableItems(items, coupon)
  const applicableSubtotal = calculateSubtotal(applicableItems)
  const fullSubtotal = calculateSubtotal(items)

  let discountAmount = 0
  let shippingDiscount = 0
  let error: string | undefined

  const discountValue = Number(coupon.discountValue)
  const maximumDiscount = coupon.maximumDiscount
    ? Number(coupon.maximumDiscount)
    : null

  switch (coupon.discountType) {
    case 'percentage':
      discountAmount = calculatePercentageDiscount(
        applicableSubtotal,
        discountValue,
        maximumDiscount
      )
      break

    case 'fixed_amount':
      discountAmount = calculateFixedDiscount(
        applicableSubtotal,
        discountValue,
        maximumDiscount
      )
      break

    case 'free_shipping':
      // Free shipping only applies if:
      // - Global coupon (sellerId is null) and shipping is global
      // - Or seller coupon and shipping is per-seller (not implemented in this codebase)
      if (coupon.sellerId && isGlobalShipping) {
        error = 'sellerCouponGlobalShipping'
        break
      }
      shippingDiscount = shippingCost
      break

    case 'buy_x_get_y':
      const result = calculateBuyXGetYDiscount(applicableItems, coupon)
      discountAmount = result.discount
      error = result.error
      break

    default:
      error = 'unsupportedCouponType'
  }

  const totalAfterDiscount = Math.max(
    0,
    fullSubtotal - discountAmount + shippingCost - shippingDiscount
  )

  return {
    discountAmount,
    shippingDiscount,
    applicableSubtotal,
    totalAfterDiscount,
    error
  }
}

/**
 * Build updated checkout summary with coupon applied.
 * Cart threshold free shipping (>= FREE_DELIVERY_MIN_SUBTOTAL) is always
 * merged in, same as a free_shipping promocode.
 */
export function buildSummaryWithCoupon(
  baseSummary: {
    subtotal: number
    tax: number
    shippingCost: number | null
    total: number
    itemCount: number
    /** Shipping waived by sellers flagged sellers.free_delivery. */
    sellerFreeDeliveryDiscount?: number
    storeShipping?: CheckoutStoreShipping
    addressPlace?: string | null
    /** Line offers on this cart (F-07, F-32), worked out from the database. */
    lineOffers?: OrderDiscountLine[]
  },
  coupon: CouponData | null,
  calculationResult: CouponCalculationResult | null
): CheckoutSummary {
  const shippingCost = baseSummary.shippingCost ?? 0
  const lineOfferLines = baseSummary.lineOffers ?? []
  const lineOfferDiscount = lineOfferLines.reduce((sum, line) => sum + Number(line.amount), 0)
  // A seller zone has its own free-over; Tallaby's cart threshold does not apply.
  const thresholdShippingDiscount =
    baseSummary.storeShipping?.kind === 'zone'
      ? 0
      : getThresholdShippingDiscount(
          baseSummary.subtotal,
          baseSummary.shippingCost
        )
  const sellerFreeDeliveryDiscount = Math.min(
    Math.max(0, baseSummary.sellerFreeDeliveryDiscount ?? 0),
    shippingCost
  )

  if (!coupon || !calculationResult) {
    const baseShippingDiscount = Math.max(
      thresholdShippingDiscount,
      sellerFreeDeliveryDiscount
    )
    const {
      lines,
      totalDiscount,
    } = buildOrderDiscountLines({
      merchandiseDiscount: 0,
      shippingDiscount: baseShippingDiscount,
      thresholdShippingDiscount,
      sellerFreeDeliveryDiscount,
      coupon: null,
    })
    const totalAfterDiscount = Math.max(
      0,
      baseSummary.total - totalDiscount - lineOfferDiscount
    )

    return {
      ...baseSummary,
      discountAmount: lineOfferDiscount,
      shippingDiscount: baseShippingDiscount,
      totalAfterDiscount,
      discounts: [...lines, ...lineOfferLines],
      appliedCoupon: null
    }
  }

  const shippingDiscount = Math.max(
    thresholdShippingDiscount,
    sellerFreeDeliveryDiscount,
    calculationResult.shippingDiscount
  )

  const { lines, totalDiscount } = buildOrderDiscountLines({
    merchandiseDiscount: calculationResult.discountAmount,
    shippingDiscount,
    thresholdShippingDiscount,
    sellerFreeDeliveryDiscount,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      name: coupon.name,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    },
  })

  const totalAfterDiscount = Math.max(
    0,
    baseSummary.subtotal +
      baseSummary.tax +
      shippingCost -
      totalDiscount -
      lineOfferDiscount
  )

  return {
    ...baseSummary,
    discountAmount: calculationResult.discountAmount + lineOfferDiscount,
    shippingDiscount,
    totalAfterDiscount,
    discounts: [...lines, ...lineOfferLines],
    appliedCoupon: {
      code: coupon.code,
      name: coupon.name,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    }
  }
}
