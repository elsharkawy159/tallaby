import { normalizeGovernorate } from './governorate.lib'
import {
  CAIRO_ORIGIN_RATES,
  EXTRA_KG_RATE,
  FALLBACK_BASE_RATE,
  FEE_MULTIPLIER,
  FREE_DELIVERY_MIN_SUBTOTAL,
  FREE_DELIVERY_THRESHOLD_ENABLED,
  ROUND_TO,
} from './shipping-rates'
import type { LocationShippingOptions, ShippingCartItem } from './shipping.types'

export { FREE_DELIVERY_MIN_SUBTOTAL, FREE_DELIVERY_THRESHOLD_ENABLED }

const DEFAULT_ITEM_WEIGHT_GRAMS = 1000

export function resolveCartSubtotal (
  items: ShippingCartItem[],
  cartSubtotal?: number,
): number {
  if (typeof cartSubtotal === 'number' && Number.isFinite(cartSubtotal)) {
    return cartSubtotal
  }

  return items.reduce((sum, item) => {
    const price = Number(item.price)
    if (!Number.isFinite(price)) {
      return sum
    }
    return sum + price * item.quantity
  }, 0)
}

/** True when the cart contains at least one physical (shippable) item. */
export function cartHasPhysicalItems (items: ShippingCartItem[]): boolean {
  return items.some((item) => item.product?.productType !== 'digital')
}

/**
 * True when one seller's shipment ships free: the seller is flagged
 * sellers.free_delivery, or every physical item has products.free_delivery.
 * Digital items are ignored. calculateShippingBySeller waives the shipment
 * with it (see calculateSellerFreeDeliveryDiscount).
 */
export function sellerGroupHasFreeDeliveryOffer (
  items: ShippingCartItem[],
): boolean {
  const physicalItems = items.filter(
    (item) => item.product?.productType !== 'digital',
  )

  if (physicalItems.length === 0) {
    return false
  }

  if (physicalItems.some((item) => item.product?.seller?.freeDelivery === true)) {
    return true
  }

  return physicalItems.every((item) => item.product?.freeDelivery === true)
}

/**
 * @deprecated Prefer cartHasPhysicalItems — free shipping is now cart-wide
 * when subtotal >= FREE_DELIVERY_MIN_SUBTOTAL, not seller-flag gated.
 */
export function cartHasFreeDeliveryOffer (items: ShippingCartItem[]): boolean {
  return cartHasPhysicalItems(items)
}

/**
 * Shipping discount applied when cart subtotal meets FREE_DELIVERY_MIN_SUBTOTAL
 * and FREE_DELIVERY_THRESHOLD_ENABLED is on. Mirrors a free-shipping promocode:
 * shipping cost stays visible, discount waives it.
 */
export function getThresholdShippingDiscount (
  cartSubtotal: number,
  shippingCost: number | null | undefined,
): number {
  if (!FREE_DELIVERY_THRESHOLD_ENABLED) {
    return 0
  }

  if (shippingCost == null || shippingCost <= 0) {
    return 0
  }

  if (cartSubtotal < FREE_DELIVERY_MIN_SUBTOTAL) {
    return 0
  }

  return shippingCost
}

export function cartQualifiesForThresholdFreeShipping (
  cartSubtotal: number,
): boolean {
  if (!FREE_DELIVERY_THRESHOLD_ENABLED) {
    return false
  }

  return cartSubtotal >= FREE_DELIVERY_MIN_SUBTOTAL
}

export function applyShippingFeesAndRound(amount: number): number {
  const withFees = amount * FEE_MULTIPLIER
  return Math.floor(withFees / ROUND_TO) * ROUND_TO
}

export function getBaseRateForGovernorate(governorate: string): number | null {
  return CAIRO_ORIGIN_RATES[governorate] ?? null
}

export function getWeightExtraCharge(totalGrams: number): number {
  const extraTiers = Math.max(0, Math.ceil(totalGrams / 1000) - 1)
  return extraTiers * EXTRA_KG_RATE
}

function itemWeightToGrams(
  weight: number | string | null | undefined,
  weightUnit: string | null | undefined,
): number {
  const parsed = Number(weight)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_ITEM_WEIGHT_GRAMS
  }

  const unit = (weightUnit ?? 'kg').toLowerCase()
  if (unit === 'g' || unit === 'gram' || unit === 'grams') {
    return parsed
  }

  return parsed * 1000
}

function parseProductDimensions(
  dimensions: unknown,
): { weight?: number | string | null; weightUnit?: string | null } | null {
  if (!dimensions || typeof dimensions !== 'object') {
    return null
  }

  const record = dimensions as Record<string, unknown>
  return {
    weight:
      typeof record.weight === 'number' || typeof record.weight === 'string'
        ? record.weight
        : null,
    weightUnit:
      typeof record.weightUnit === 'string' ? record.weightUnit : null,
  }
}

export function calculateCartWeightGrams(items: ShippingCartItem[]): number {
  const physicalItems = items.filter(
    (item) => item.product?.productType !== 'digital',
  )

  if (physicalItems.length === 0) {
    return 0
  }

  return physicalItems.reduce((total, item) => {
    const dimensions = parseProductDimensions(item.product?.dimensions)
    const itemGrams = itemWeightToGrams(
      dimensions?.weight,
      dimensions?.weightUnit,
    )
    return total + itemGrams * item.quantity
  }, 0)
}

const UNASSIGNED_SELLER_KEY = '__unassigned__'

function getItemSellerId(item: ShippingCartItem): string {
  return item.sellerId ?? item.product?.sellerId ?? UNASSIGNED_SELLER_KEY
}

/** Groups cart items by seller so free delivery can be evaluated per seller. */
export function groupShippingItemsBySeller(
  items: ShippingCartItem[],
): Map<string, ShippingCartItem[]> {
  const groups = new Map<string, ShippingCartItem[]>()

  for (const item of items) {
    const sellerId = getItemSellerId(item)
    const group = groups.get(sellerId)
    if (group) {
      group.push(item)
    } else {
      groups.set(sellerId, [item])
    }
  }

  return groups
}

/**
 * Digital-only groups always "qualify" (nothing to ship). Physical groups
 * no longer waive via seller flags — free shipping is applied as a cart-wide
 * threshold discount in checkout / place-order.
 */
export function sellerGroupQualifiesForFreeDelivery (
  items: ShippingCartItem[],
  _cartSubtotal = 0,
): boolean {
  const physicalItems = items.filter(
    (item) => item.product?.productType !== 'digital',
  )

  return physicalItems.length === 0
}

/**
 * True when the cart has physical items and subtotal meets the free-shipping
 * threshold (used for progress / unlocked messaging).
 */
export function cartQualifiesForProductFreeDelivery (
  items: ShippingCartItem[],
  cartSubtotal = 0,
): boolean {
  if (!cartHasPhysicalItems(items)) {
    return false
  }

  return cartQualifiesForThresholdFreeShipping(cartSubtotal)
}

export function calculateRawShippingAmount(
  destinationState: string | null | undefined,
  totalGrams: number,
  fallbackBaseRate = FALLBACK_BASE_RATE,
): number {
  const governorate = normalizeGovernorate(destinationState)
  const baseRate = governorate
    ? (getBaseRateForGovernorate(governorate) ?? fallbackBaseRate)
    : fallbackBaseRate

  const weightExtra = getWeightExtraCharge(totalGrams)
  return baseRate + weightExtra
}

/**
 * True when every physical item ships free: the product has
 * products.free_delivery or its seller has sellers.free_delivery. One item
 * without it means the cart pays delivery. Digital items are ignored.
 */
export function cartFullyCoveredBySellerFreeDelivery (
  items: ShippingCartItem[],
): boolean {
  const physicalItems = items.filter(
    (item) => item.product?.productType !== 'digital',
  )

  if (physicalItems.length === 0) {
    return false
  }

  return physicalItems.every(
    (item) =>
      item.product?.freeDelivery === true ||
      item.product?.seller?.freeDelivery === true,
  )
}

/** True when the seller owning these items has sellers.free_delivery = true. */
export function sellerGroupHasSellerFreeDelivery (
  items: ShippingCartItem[],
): boolean {
  return items.some((item) => item.product?.seller?.freeDelivery === true)
}

export interface SellerShippingBreakdown {
  sellerId: string
  /** Calculated shipping for this seller's shipment (fees applied + rounded). */
  shippingCost: number
  /**
   * This shipment is fully waived: the seller is flagged sellers.free_delivery
   * or every physical item in it has products.free_delivery.
   */
  hasSellerFreeDelivery: boolean
}

/**
 * Per-seller shipping breakdown — one shipment (rate + weight tiers) per seller.
 * Returns [] for digital-only carts and null when the destination is unknown,
 * matching calculateLocationShippingCost.
 */
export function calculateShippingBySeller (
  options: LocationShippingOptions,
): SellerShippingBreakdown[] | null {
  const {
    items,
    destinationState,
    fallbackBaseRate = FALLBACK_BASE_RATE,
  } = options

  const physicalItems = items.filter(
    (item) => item.product?.productType !== 'digital',
  )

  if (physicalItems.length === 0) {
    return []
  }

  const hasDestination =
    typeof destinationState === 'string' && destinationState.trim().length > 0

  if (!hasDestination) {
    return null
  }

  const breakdown: SellerShippingBreakdown[] = []

  for (const [sellerId, groupItems] of groupShippingItemsBySeller(items)) {
    const groupPhysicalItems = groupItems.filter(
      (item) => item.product?.productType !== 'digital',
    )

    if (groupPhysicalItems.length === 0) {
      continue
    }

    const totalGrams = calculateCartWeightGrams(groupItems)
    const rawAmount = calculateRawShippingAmount(
      destinationState,
      totalGrams,
      fallbackBaseRate,
    )

    breakdown.push({
      sellerId,
      shippingCost: applyShippingFeesAndRound(rawAmount),
      hasSellerFreeDelivery: sellerGroupHasFreeDeliveryOffer(groupItems),
    })
  }

  return breakdown
}

/**
 * Shipping cost is computed per seller (weight/rate per shipment) and summed.
 * Waivers — the FREE_DELIVERY_MIN_SUBTOTAL threshold and free delivery from
 * sellers.free_delivery or products.free_delivery — are applied separately as a shippingDiscount (see
 * getThresholdShippingDiscount / calculateSellerFreeDeliveryDiscount), so this
 * always returns the calculated rate and checkout can show cost + discount.
 */
export function calculateLocationShippingCost (
  options: LocationShippingOptions,
): number | null {
  const breakdown = calculateShippingBySeller(options)

  if (breakdown === null) {
    return null
  }

  return breakdown.reduce((total, group) => total + group.shippingCost, 0)
}

/**
 * Shipping waived for a seller's shipment when the seller is flagged
 * sellers.free_delivery or every physical item in it has
 * products.free_delivery — the buyer pays only for the products. Returned as a discount (like a free-shipping
 * promocode) so checkout keeps showing the shipping line next to its waiver.
 * Only that seller's shipment is covered; other sellers still bill normally.
 */
export function calculateSellerFreeDeliveryDiscount (
  options: LocationShippingOptions,
): number {
  const breakdown = calculateShippingBySeller(options)

  if (breakdown === null) {
    return 0
  }

  return breakdown.reduce(
    (total, group) =>
      group.hasSellerFreeDelivery ? total + group.shippingCost : total,
    0,
  )
}
