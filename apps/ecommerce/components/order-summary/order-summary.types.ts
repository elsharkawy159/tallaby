import type { ReactNode } from 'react'
import type { CheckoutSummary } from '@/lib/coupon-utils'

export interface OrderSummaryItem {
  id: string
  quantity: number
  price: string | number
  /** A free gift (0149): one unit at price 0. */
  giftRuleId?: string | null
  /** A cross-sell line (0145): outside the product's minimum (0151). */
  crossSellId?: string | null
  /** Customer requirements the customer filled (0167, F-91). */
  customerInputs?: unknown
  /** A bundle's items (0188, F-07f), listed under the line. */
  bundleItems?: Array<{ name: string; variantName: string | null; quantity: number }>
  variant?: {
    option1?: string | null
    option2?: string | null
    option3?: string | null
    title?: string | null
  } | null
  product: {
    id: string
    title: string
    /** The seller's minimum per order (0151). */
    minOrderQuantity?: number | null
    /** Storage paths or URLs; the first one is the line's thumbnail when present. */
    images?: unknown
    productType?: string | null
    freeDelivery?: boolean | null
    seller?: {
      freeDelivery?: boolean | null
    } | null
  }
}

export interface OrderSummaryTotals {
  subtotal: number
  tax?: number
  /** Null when destination address is not selected yet */
  shippingCost?: number | null
  total: number
  discountAmount?: number
  shippingDiscount?: number
  totalAfterDiscount?: number
  discounts?: Array<{
    type: string
    label: string
    amount: string
    code?: string
    couponDiscountType?: string
  }>
  appliedCoupon?: {
    code: string
    name: string
    discountType: string
    discountValue?: string | number
  } | null
}

export interface AppliedCouponInfo {
  code: string
  name: string
  discountType: string
  discountValue?: string | number
}

export interface OrderSummaryProps {
  items: OrderSummaryItem[]
  summary: OrderSummaryTotals
  children?: ReactNode
  /** When true, show shipping / free-delivery rows (checkout). */
  showShipping?: boolean
  isRecalculatingShipping?: boolean
  /** Enable coupon apply/remove UI (checkout). */
  enableCoupons?: boolean
  /** No longer used: the coupon box shows for guests too (owner, 2026-11-29). Kept so callers still compile. */
  isLoggedIn?: boolean
  shippingAddressId?: string
  /** The customer collects the order from the shop (F-194), so a coupon is priced without delivery. */
  pickup?: boolean
  appliedCoupon?: AppliedCouponInfo | null
  onCouponApplied?: (data: {
    coupon: AppliedCouponInfo
    summary: CheckoutSummary
  }) => void
  onCouponRemoved?: (summary: CheckoutSummary) => void
  /** Checkout: change a line's count; 0 removes it. The caller saves and re-prices. */
  onQuantityChange?: (item: OrderSummaryItem, quantity: number) => void
  /** The line being saved, whose buttons are disabled. */
  busyItemId?: string | null
  /** Cash on delivery with a deposit (F-21): shown under the total. */
  deposit?: { amount: number; remainder: number; percent: number | null } | null
  /**
   * Tallaby Pay with the customer paying its fee (ROADMAP.md F-100j), while
   * the shopper has Tallaby Pay selected: a row above the total, added to it.
   * `amount` in currency units (fee.lib rounding); the server recomputes it.
   */
  onlinePaymentFee?: { amount: number; percent: string } | null
}
