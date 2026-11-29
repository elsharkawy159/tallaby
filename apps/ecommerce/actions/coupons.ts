"use server"

import { storeCartDiscounts } from "@workspace/lib/orders/line-discounts/server"
import { unstable_cache, revalidateTag } from "next/cache"
import { couponTags } from "@workspace/cache"
import { db, cartItems, coupons, couponUsage, userAddresses, eq, and, sql, gte, lte, desc, isNull } from "@workspace/db"
import { getUser } from "./auth"
import { getCurrentUserId } from "@/lib/get-current-user-id"
import { activeCartWhere, getCartScope } from "@/lib/storefront.server"
import {
  isCouponAllowedOnChannel,
  isLineEligibleForCoupon,
} from "@workspace/lib/orders/coupon-scope"
import { couponInStore } from "@workspace/lib/stores/scope/server"
import {
  calculateCouponDiscount,
  buildSummaryWithCoupon,
  type CouponData,
  type CartItemForCoupon,
  type CheckoutSummary
} from "@/lib/coupon-utils"
import { getCheckoutShipping } from "@/lib/shipping.server"
import type { ShippingAddress } from "@workspace/lib/shipping/store-quote"
import {
  clearPendingCouponCode,
  setPendingCouponCode,
} from "@/lib/affiliate-coupon-cookie"

interface ValidationResult {
  success: boolean
  error?: string
  minimumPurchase?: number
  data?: {
    coupon: CouponData
    discountAmount: number
    shippingDiscount: number
    totalAfterDiscount: number
    summary: CheckoutSummary
  }
}

interface CartWithItems {
  id: string
  cartItems: Array<{
    id: string
    productId: string
    sellerId: string
    quantity: number
    price: string | number
    product?: {
      categoryId?: string
      productType?: string | null
      freeDelivery?: boolean | null
      dimensions?: unknown
      sellerId?: string | null
      seller?: {
        freeDelivery?: boolean | null
      } | null
    }
  }>
}

interface CouponValidationOptions {
  shippingAddressId?: string
}

async function resolveShippingAddress(
  userId: string | undefined,
  shippingAddressId?: string,
): Promise<ShippingAddress | null> {
  if (!userId || !shippingAddressId) {
    return null
  }

  const address = await db.query.userAddresses.findFirst({
    where: and(
      eq(userAddresses.id, shippingAddressId),
      eq(userAddresses.userId, userId),
    ),
    columns: { state: true, city: true, country: true, addressLine1: true },
  })

  return address ?? null
}

/**
 * Validate a coupon code against all rules
 */
export async function validateCoupon(
  code: string,
  cart?: CartWithItems,
  options: CouponValidationOptions = {},
): Promise<ValidationResult> {
  try {
    // Signed in or guest (owner, 2026-11-29: guests use codes too), so the per-customer
    // and one-time limits and the shipping address are checked for guests as well.
    const userId = (await getCurrentUserId()) ?? undefined
    const now = new Date().toISOString()
    const normalizedCode = code.trim().toUpperCase()
    // The store comes from the request host, never from the client.
    const scope = await getCartScope()

    // Find coupon with case-insensitive match. Coupons per store (F-87k): only
    // this store's and "All stores" codes; another store's code is invalid.
    const coupon = await db.query.coupons.findFirst({
      where: and(
        sql`UPPER(${coupons.code}) = ${normalizedCode}`,
        couponInStore(scope?.storeId),
        eq(coupons.isActive, true)
      )
    })

    if (!coupon) {
      return { success: false, error: "invalidCoupon" }
    }

    // Check time window
    const startsAt = new Date(coupon.startsAt)
    const expiresAt = new Date(coupon.expiresAt)
    const currentTime = new Date(now)

    if (currentTime < startsAt) {
      return { success: false, error: "couponNotYetActive" }
    }

    if (currentTime > expiresAt) {
      return { success: false, error: "expiredCoupon" }
    }

    // Check global usage limit
    if (coupon.usageLimit !== null && coupon.usageCount !== null) {
      if (coupon.usageCount >= coupon.usageLimit) {
        return { success: false, error: "couponUsageLimitReached" }
      }
    }

    // Check per-user limit (requires logged in user)
    if (userId && coupon.perUserLimit !== null) {
      const userUsageResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(couponUsage)
        .where(
          and(
            eq(couponUsage.couponId, coupon.id),
            eq(couponUsage.userId, userId)
          )
        )

      const userUsageCount = userUsageResult[0]?.count ?? 0
      if (userUsageCount >= coupon.perUserLimit) {
        return { success: false, error: "alreadyUsed" }
      }
    }

    // Check one-time use (treat as per_user_limit = 1)
    if (userId && coupon.isOneTimeUse) {
      const userUsageResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(couponUsage)
        .where(
          and(
            eq(couponUsage.couponId, coupon.id),
            eq(couponUsage.userId, userId)
          )
        )

      const userUsageCount = userUsageResult[0]?.count ?? 0
      if (userUsageCount > 0) {
        return { success: false, error: "alreadyUsed" }
      }
    }

    // If no cart provided, return basic validation success
    if (!cart) {
      return {
        success: true,
        data: {
          coupon: coupon as CouponData,
          discountAmount: 0,
          shippingDiscount: 0,
          totalAfterDiscount: 0,
          summary: {
            subtotal: 0,
            tax: 0,
            shippingCost: 0,
            total: 0,
            itemCount: 0,
            discountAmount: 0,
            shippingDiscount: 0,
            totalAfterDiscount: 0,
            appliedCoupon: {
              code: coupon.code,
              name: coupon.name,
              discountType: coupon.discountType,
              discountValue: coupon.discountValue,
            }
          }
        }
      }
    }

    // Calculate cart totals
    // A coupon stacks on the net price of a line with an offer, as place-order does.
    const offers = await storeCartDiscounts(scope?.storeId, cart.cartItems)
    const cartItemsForCoupon: CartItemForCoupon[] = cart.cartItems.map((item, index) => ({
      id: item.id,
      productId: item.productId,
      sellerId: item.sellerId,
      categoryId: item.product?.categoryId,
      quantity: item.quantity,
      price: Number(item.price) - (offers.lines[index]?.discountPiastres ?? 0) / 100 / item.quantity
    }))

    const subtotal = cart.cartItems.reduce(
      (sum, item) => sum + Number(item.price) * item.quantity,
      0
    )

    const channel = scope ? "storefront" : "marketplace"
    // A Tallaby coupon is priced in EGP (place-order refuses it too).
    const wrongCurrency = !coupon.sellerId && scope != null && scope.currency !== "EGP"
    if (wrongCurrency || !isCouponAllowedOnChannel(coupon, channel)) {
      return { success: false, error: "couponNotForThisStore" }
    }

    // Seller coupons count (and discount) only that seller's products.
    const eligibleSubtotal = cartItemsForCoupon
      .filter(item => isLineEligibleForCoupon(coupon, item))
      .reduce((sum, item) => sum + Number(item.price) * item.quantity, 0)

    if (coupon.sellerId && eligibleSubtotal <= 0) {
      return { success: false, error: "couponNoEligibleItems" }
    }

    // Check minimum purchase requirement
    if (coupon.minimumPurchase !== null) {
      const minPurchase = Number(coupon.minimumPurchase)
      if (eligibleSubtotal < minPurchase) {
        return {
          success: false,
          error: "minPurchase",
          minimumPurchase: minPurchase
        }
      }
    }

    // Calculate discount
    const address = await resolveShippingAddress(
      userId,
      options.shippingAddressId,
    )
    const { shippingCost, sellerFreeDeliveryDiscount, storeShipping, addressPlace } =
      await getCheckoutShipping(cart.cartItems, address, scope)
    const calculationResult = calculateCouponDiscount(
      coupon as CouponData,
      cartItemsForCoupon,
      shippingCost ?? 0,
      true // isGlobalShipping
    )

    if (calculationResult.error) {
      return { success: false, error: calculationResult.error }
    }

    const tax = 0
    const billedShipping = shippingCost ?? 0
    const baseSummary = {
      subtotal,
      tax,
      shippingCost,
      total: subtotal + tax + billedShipping,
      itemCount: cart.cartItems.reduce((sum, i) => sum + i.quantity, 0),
      sellerFreeDeliveryDiscount,
      storeShipping,
      addressPlace,
      lineOffers: offers.discountLines,
    }

    const summary = buildSummaryWithCoupon(
      baseSummary,
      coupon as CouponData,
      calculationResult
    )

    return {
      success: true,
      data: {
        coupon: coupon as CouponData,
        discountAmount: summary.discountAmount ?? 0,
        shippingDiscount: summary.shippingDiscount ?? 0,
        totalAfterDiscount: summary.totalAfterDiscount ?? 0,
        summary
      }
    }
  } catch (error) {
    console.error("Error validating coupon:", error)
    return { success: false, error: "failedToValidateCoupon" }
  }
}

/**
 * Apply a coupon to the current user's active cart
 */
export async function applyCouponToCart(data: {
  code: string
  shippingAddressId?: string
}) {
  try {
    const userId = await getCurrentUserId()
    if (!userId) {
      return { success: false, error: "authenticationRequired" }
    }

    const normalizedCode = data.code.trim().toUpperCase()

    // Get the user's active cart with items
    const cart = await db.query.carts.findFirst({
      where: activeCartWhere(userId, await getCartScope()),
      with: {
        cartItems: {
          where: eq(cartItems.savedForLater, false),
          with: {
            product: {
              columns: {
                categoryId: true,
                productType: true,
                freeDelivery: true,
                dimensions: true,
                sellerId: true,
              },
              with: {
                seller: {
                  columns: {
                    freeDelivery: true,
                  },
                },
              },
            }
          }
        }
      }
    })

    if (!cart || cart.cartItems.length === 0) {
      return { success: false, error: "emptyCart" }
    }

    // Validate the coupon
    const validation = await validateCoupon(normalizedCode, cart, {
      shippingAddressId: data.shippingAddressId,
    })
    if (!validation.success) {
      return validation
    }

    // Persist the customer's explicit choice so a refresh / login keeps it
    // (and so an inbound affiliate cookie does not silently re-apply after).
    await setPendingCouponCode(normalizedCode)

    // Store the applied coupon code in cart metadata
    // Since carts table doesn't have couponId, we'll return the validated data
    // The coupon code is passed during order creation
    revalidateTag("checkout", "max")

    return {
      success: true,
      data: validation.data,
      message: "couponApplied"
    }
  } catch (error) {
    console.error("Error applying coupon:", error)
    return { success: false, error: "failedToApplyCoupon" }
  }
}

/**
 * Remove coupon from cart (clears coupon state)
 */
export async function removeCouponFromCart(data?: {
  shippingAddressId?: string
}) {
  try {
    const userId = await getCurrentUserId()
    if (!userId) {
      return { success: false, error: "authenticationRequired" }
    }

    // Get the user's active cart
    const scope = await getCartScope()
    const cart = await db.query.carts.findFirst({
      where: activeCartWhere(userId, scope),
      with: {
        cartItems: {
          where: eq(cartItems.savedForLater, false),
          with: {
            product: {
              columns: {
                productType: true,
                freeDelivery: true,
                dimensions: true,
                sellerId: true,
              },
              with: {
                seller: {
                  columns: {
                    freeDelivery: true,
                  },
                },
              },
            },
          },
        },
      }
    })

    if (!cart) {
      return { success: false, error: "cartNotFound" }
    }

    // Calculate totals without coupon
    const subtotal = cart.cartItems.reduce(
      (sum, item) => sum + Number(item.price) * item.quantity,
      0
    )
    const tax = 0
    const address = await resolveShippingAddress(
      userId,
      data?.shippingAddressId,
    )
    const { shippingCost, sellerFreeDeliveryDiscount, storeShipping, addressPlace } =
      await getCheckoutShipping(cart.cartItems, address, scope)
    const billedShipping = shippingCost ?? 0
    const total = subtotal + tax + billedShipping
    const offers = await storeCartDiscounts(cart.storeId, cart.cartItems)

    const summary = buildSummaryWithCoupon(
      {
        subtotal,
        tax,
        shippingCost,
        total,
        itemCount: cart.cartItems.reduce((sum, i) => sum + i.quantity, 0),
        sellerFreeDeliveryDiscount,
        storeShipping,
        addressPlace,
        lineOffers: offers.discountLines,
      },
      null,
      null,
    )

    // Explicit remove must clear the pending cookie so checkout does not
    // auto-reapply the affiliate (or prior) code on the next load.
    await clearPendingCouponCode()

    revalidateTag("checkout", "max")

    return {
      success: true,
      data: { summary },
      message: "couponRemoved"
    }
  } catch (error) {
    console.error("Error removing coupon:", error)
    return { success: false, error: "failedToRemoveCoupon" }
  }
}

/**
 * Get available coupons for the current user
 */
export async function getAvailableCoupons() {
  const user = await getUser()
  const cacheKey = `available-coupons${user?.user.id || ""}`

  return unstable_cache(
    async () => {
      try {
        const now = new Date().toISOString()

        const conditions = [
          eq(coupons.isActive, true),
          lte(coupons.startsAt, now),
          gte(coupons.expiresAt, now)
        ]

        // Platform-wide coupons (no seller_id)
        conditions.push(isNull(coupons.sellerId))

        const availableCoupons = await db.query.coupons.findMany({
          where: and(...conditions),
          orderBy: [desc(coupons.discountValue)]
        })

        // Filter out coupons user has already maxed out
        if (user) {
          const filteredCoupons = []
          for (const coupon of availableCoupons) {
            if (coupon.perUserLimit) {
              const usage = await db
                .select({ count: sql<number>`count(*)::int` })
                .from(couponUsage)
                .where(
                  and(
                    eq(couponUsage.couponId, coupon.id),
                    eq(couponUsage.userId, user.user.id)
                  )
                )

              if (usage[0]?.count && usage[0].count < coupon.perUserLimit) {
                filteredCoupons.push(coupon)
              }
            } else {
              filteredCoupons.push(coupon)
            }
          }
          return { success: true, data: filteredCoupons }
        }

        return { success: true, data: availableCoupons }
      } catch (error) {
        console.error("Error fetching coupons:", error)
        return { success: false, error: "failedToFetchCoupons" }
      }
    },
    [cacheKey],
    {
      tags: [couponTags.available()],
      revalidate: 1800 // 30 minutes
    }
  )()
}

/**
 * Get seller-specific coupons
 */
export async function getSellerCoupons(sellerId: string) {
  return unstable_cache(
    async () => {
      try {
        const now = new Date().toISOString()

        const sellerCoupons = await db.query.coupons.findMany({
          where: and(
            eq(coupons.sellerId, sellerId),
            eq(coupons.isActive, true),
            lte(coupons.startsAt, now),
            gte(coupons.expiresAt, now)
          ),
          orderBy: [desc(coupons.discountValue)]
        })

        return { success: true, data: sellerCoupons }
      } catch (error) {
        console.error("Error fetching seller coupons:", error)
        return { success: false, error: "failedToFetchCoupons" }
      }
    },
    [`seller-coupons-${sellerId}`],
    {
      tags: [couponTags.seller(sellerId)],
      revalidate: 1800 // 30 minutes
    }
  )()
}

/**
 * Record coupon usage when order is placed
 */
export async function recordCouponUsage(data: {
  couponId: string
  userId: string
  orderId: string
  discountAmount: number
}) {
  try {
    await db.insert(couponUsage).values({
      couponId: data.couponId,
      userId: data.userId,
      orderId: data.orderId,
      discountAmount: data.discountAmount.toString()
    })

    // Increment usage count on coupon
    await db
      .update(coupons)
      .set({
        usageCount: sql`${coupons.usageCount} + 1`
      })
      .where(eq(coupons.id, data.couponId))

    return { success: true }
  } catch (error) {
    console.error("Error recording coupon usage:", error)
    return { success: false, error: "failedToRecordUsage" }
  }
}
