import {
  db,
  orders,
  sellers,
  orderItems,
  stores,
  userAddresses,
  couponUsage,
  coupons,
  carts,
  cartItems,
  payments,
  eq,
  and,
  sql,
  inArray,
} from '@workspace/db'
import {
  decrementStock,
  InsufficientStockError,
  orderStockLinesOf,
  type StockLine,
} from '@workspace/db/inventory'
import type { StockContext } from '@workspace/db/inventory'
import { claimCouponUsage } from '@workspace/db/coupons'
import { enqueueOutbox } from '@workspace/db/outbox'
import {
  chargeOrderPlacementFee,
  getOrCreateUserWallet,
  postWalletTransaction,
  WALLET_REFERENCE_TYPES,
  InsufficientWalletBalanceError,
  WalletNotActiveError,
  WalletNotFoundError,
} from '@workspace/db/wallet'
import {
  resolveAffiliateForCoupon,
  createPendingAffiliateCommission,
} from '@workspace/db/affiliates'
import {
  calculateLocationShippingCost,
  calculateSellerFreeDeliveryDiscount,
  getThresholdShippingDiscount,
} from '../shipping/shipping.lib'
import {
  allocateDiscountAcrossLines,
  isCouponAllowedOnChannel,
  isLineEligibleForCoupon,
  isOwnStoreCoupon,
} from './coupon-scope.lib'
import {
  formatDecimal,
  formatVariantTitleFromCart,
  generateOrderNumber,
  pickProductTitle,
} from './place-order.lib'
import {
  buildOrderDiscountLines,
  type OrderDiscountLine,
} from './order-discounts'
import { orderPlacedJobs } from './follow-ups.lib'
import { fulfillDigitalOrderItems } from '../digital/fulfillment'
import { notifyOrderWhatsApp, sendOrderConfirmationEmail, sendOrderEventEmail } from './notify'
import { computeOrderLineFees, type PlatformFeeSnapshot } from './platform-fee.lib'
import { detectFeeHolds } from './fee-hold.server'
import { storeCartDiscounts } from './line-discounts.server'
import { isCodEligibleForShipping, parseWalletPartialPaymentMethod } from './payment.lib'
import { isTestOrderPaymentAllowed } from './test-order.lib'
import {
  isMethodAllowedForCurrency,
  isStorefrontCheckoutMethodAllowed,
  sellerTransferFor,
  storeShippingCollector,
  type StorefrontCheckoutPayments,
} from '../payments/store-methods'
import { DIGITAL_NO_COD_ERROR, isPaymentMethodAllowedForCart } from '../payments/digital-checkout.lib'
import { gatewayCollector, storeGatewayOrderMetadata } from '../payments/store-gateways.lib'
import { getTallabyPaySettings } from '../tallaby-pay/settings.server'
import { amountToPiastres, customerTallabyPayFee, piastresToAmount } from '../tallaby-pay/fee.lib'
import {
  resolveStoreOrderShipping,
  rulePaymentMethod,
  zoneSellerFreeDeliveryDiscount,
  type StorefrontShipping,
} from '../shipping/store-quote'
import { cartLineVariantId, loadRuleCartLines } from '../shipping/rule-cart.server'
import { getStorefrontShippingContext } from '../stores/shipping-context.server'
import { isStorePhoneBlocked } from '../stores/blocked-phones.server'
import { productsOutsideStore } from '../stores/catalog.server'
import { couponInStore } from '../stores/store-scope.server'
import { DEFAULT_CURRENCY, parseStoreCurrency } from '../utils/formatPrice'
import { minOrderShortfalls, shouldEnforceMinOrder, type MinOrderShortfall } from './min-order-quantity.lib'
import { depositAppliesTo, splitDeposit } from './cod-deposit.lib'
import { resolveAddressPlace } from '../places'
import { preorderSnapshotDate } from '../products/preorder.lib'
import type { AffiliateVisit } from '../store-affiliates'
import { linkOrderToAffiliate } from '../store-affiliates/affiliate-orders.server'
import { bundleOrderProblem, bundleSnapshot, type BundleSnapshotItem } from '../products/bundles.lib'
import { loadBundleItems, type LoadedBundleItem } from '../products/bundles.server'
import {
  parseCustomerFields,
  parseCustomerInputsSnapshot,
  recheckCustomerInputs,
  type CustomerInputsSnapshot,
} from '../products/customer-fields.lib'

/**
 * Snapshot on every store-website order placed while the store delivers itself
 * (store shipping spec §6.5): how the shipping was priced and what the
 * customer paid for it. Drives the seller shipping credit (§6.8).
 */
export interface StoreShippingSnapshot {
  method: 'own'
  pricedBy: 'zone' | 'tallaby_rates'
  zoneId?: string
  zoneName?: { ar: string; en: string | null }
  place: string | null
  billedPiastres: number
  /** Zone orders (F-150): the zone price before rules and limits, in piastres. */
  basePiastres?: number
  /** Zone orders (F-150): the store rules that changed the price, in order. */
  rules?: { id: string; deltaPiastres: number }[]
  /** Zone orders (F-150): the store's min or max price that capped it, or null. */
  clamped?: 'min' | 'max' | null
  /**
   * Who collects the customer's money (`storeShippingCollector`). The seller
   * shipping credit is posted only for `tallaby`; cash paid to the deliverer
   * (COD) is `seller` (the seller already holds the shipping).
   */
  collector: 'tallaby' | 'seller'
}

/** Internal control-flow signal: coupon lost a concurrent usage-limit race. */
class CouponClaimFailedError extends Error {}

/** Internal control-flow signal: a cart line's product is not one the cart's store shows (F-87c). */
class ProductOutsideStoreError extends Error {
  constructor(readonly label: string) {
    super('product_outside_store')
  }
}

export type OrderSource = 'website' | 'external' | 'storefront' | 'manual'

export interface PaymentOverrides {
  paymentMethod: string
  paymentStatus: 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded' | 'partially_refunded' | 'collected'
  status:
    | 'pending'
    | 'payment_processing'
    | 'confirmed'
    | 'shipping_soon'
    | 'shipped'
    | 'out_for_delivery'
    | 'delivered'
    | 'cancelled'
    | 'refund_requested'
    | 'refunded'
    | 'returned'
  paidAt?: string
  /** When true, inserts a payments row after order creation (external paid flow). */
  recordPayment?: boolean
}

/**
 * Admin-entered replacements for the automatically calculated money fields.
 * Used by the external-order desk, where the operator agrees a shipping fee or
 * a discount with the customer by phone that the rate table cannot know about.
 */
export interface OrderPricingOverrides {
  /** Replaces the calculated shipping cost (EGP). */
  shippingCost?: number
  /** Replaces the total order discount (EGP); recorded as a manual line. */
  discountAmount?: number
}

export interface PlaceOrderFromCartInput {
  userId: string
  cartId: string
  shippingAddressId?: string
  billingAddressId?: string
  /**
   * 'pickup' (0232, F-194): the customer collects it from the shop, so delivery
   * costs nothing and the shop takes any cash. `shippingAddressId` is then the
   * `is_pickup` row. Only `createOrder` sets it, after checking the store offers it.
   */
  deliveryMethod?: 'delivery' | 'pickup'
  paymentMethod: string
  couponCode?: string
  notes?: string
  isGift?: boolean
  giftMessage?: string
  orderSource?: OrderSource
  paymentOverrides?: PaymentOverrides
  pricingOverrides?: OrderPricingOverrides
  locale?: string
  skipCoupons?: boolean
  /**
   * Send the customer their order-confirmation email once the order commits.
   * Defaults to true; set false for flows that intentionally stay silent.
   */
  sendConfirmationEmail?: boolean
  /**
   * Storefront orders: the store's checkout methods (Store settings › Payment
   * methods). A method the store has not enabled, or COD above its max order,
   * is refused. Omit for the marketplace and admin flows.
   */
  storefrontPayments?: StorefrontCheckoutPayments
  /**
   * A seller's own discount on a manual order (ROADMAP.md F-05). Unlike
   * `pricingOverrides.discountAmount`, it lowers the seller's line totals, so
   * the seller pays for it.
   */
  sellerDiscount?: { amountPiastres: number; label: string }
  /** Who and where, for the stock history. */
  stockContext?: StockContext
  /** Extra keys for `orders.metadata`. */
  orderMetadata?: Record<string, unknown>
  /** The order waits for the customer: the fee comes when they confirm. */
  deferPlacementFee?: boolean
  /**
   * Only `createManualOrder` sets this, after the seller saw the warning. It means
   * nothing unless `orderSource` is 'manual', and no customer path passes it (0151).
   */
  allowBelowMinOrderQuantity?: boolean
  /**
   * A test order (0155, ROADMAP.md F-76): the seller trying their own store
   * before it is activated. Only `createOrder` sets it, from the server's own
   * activation check and the store's preview pass, never from the client. It
   * takes no stock, claims no coupon use, earns no affiliate commission, pays no
   * platform fee, and sends the buyer nothing. Paying from the customer wallet is
   * refused: no ledger money moves for a test.
   */
  testOrder?: boolean
  /**
   * The store affiliate's link this shopper last opened (0237, ROADMAP.md F-199), from the
   * store host's cookie. Only `createOrder` sets it. The order keeps that affiliate's
   * commission; its price, stock and money are the same with or without it.
   */
  affiliateVisit?: AffiliateVisit | null
}

export interface PlaceOrderInventoryItem {
  snapshot: {
    id: string
    sellerId: string
    /** The order's store (`orders.store_id`); null for a marketplace order. */
    storeId: string | null
    categoryId: string | null
    brandId: string | null
  }
  stockBoundaryCrossed: boolean
}

export type PlaceOrderFromCartResult =
  | {
      success: true
      data: {
        order: typeof orders.$inferSelect
        orderItems: (typeof orderItems.$inferSelect)[]
        inventoryItems: PlaceOrderInventoryItem[]
      }
    }
  | {
      success: false
      error: string
      minimumPurchase?: number
      /** With error 'belowMinOrderQuantity': each product under its minimum, every seller's. */
      minOrderShortfalls?: (MinOrderShortfall & { title: string; sellerId: string })[]
      /** With error 'customerInputsChanged' (F-91): the cart lines the customer must review. */
      customerInputLines?: { cartItemId: string; productId: string; title: string }[]
    }

/**
 * Forces the order's discount total to an admin-entered amount.
 *
 * Coupon-attributed lines are kept untouched so coupon_usage and affiliate
 * auditing still reconcile; the difference is carried by a single manual line,
 * which keeps the stored invariant "sum of discounts.amount == discount_amount"
 * true no matter what the operator typed.
 */
function applyDiscountOverride(
  lines: OrderDiscountLine[],
  totalDiscount: number,
  override: number | undefined,
  maxDiscount: number,
): { lines: OrderDiscountLine[]; totalDiscount: number } {
  if (override == null) return { lines, totalDiscount }

  const couponLines = lines.filter(
    (line) => line.type === 'coupon' || line.type === 'free_shipping_coupon',
  )
  const couponTotal = couponLines.reduce(
    (sum, line) => sum + Number(line.amount),
    0,
  )

  const target = Math.min(
    Math.max(override, couponTotal),
    Math.max(maxDiscount, couponTotal),
  )
  const manualAmount = target - couponTotal

  const nextLines = [...couponLines]
  if (manualAmount > 0.004) {
    nextLines.push({
      type: 'manual_adjustment',
      label: 'Discount (set by admin)',
      amount: formatDecimal(manualAmount),
    })
  }

  return {
    lines: nextLines,
    totalDiscount: nextLines.reduce((sum, line) => sum + Number(line.amount), 0),
  }
}

export async function placeOrderFromCart(
  input: PlaceOrderFromCartInput,
): Promise<PlaceOrderFromCartResult> {
  const {
    userId,
    cartId,
    shippingAddressId,
    billingAddressId,
    deliveryMethod = 'delivery',
    paymentMethod,
    couponCode,
    notes,
    isGift,
    giftMessage,
    orderSource = 'website',
    paymentOverrides,
    pricingOverrides,
    locale = 'en',
    skipCoupons = false,
    sendConfirmationEmail = true,
    storefrontPayments,
    sellerDiscount,
    stockContext,
    orderMetadata,
    deferPlacementFee = false,
    allowBelowMinOrderQuantity,
    testOrder = false,
    affiliateVisit,
  } = input
  // Manual orders follow the store's rules: blocklist, zones and catalog.
  const isStoreOrder = orderSource === 'storefront' || orderSource === 'manual'

  const cart = await db.query.carts.findFirst({
    where: and(eq(carts.id, cartId), eq(carts.userId, userId)),
    with: {
      cartItems: {
        where: eq(cartItems.savedForLater, false),
        with: {
          product: {
            with: {
              productTranslations: true,
              seller: {
                columns: {
                  freeDelivery: true,
                },
              },
            },
          },
        },
      },
    },
  })

  if (!cart || cart.cartItems.length === 0) {
    return { success: false, error: 'Cart is empty' }
  }

  // The order's currency is the store's, read here: never from the client or a
  // stale cart. No conversion, the amounts are the same numbers (ROADMAP.md F-61).
  // Marketplace carts have no store and stay in EGP.
  let orderCurrency: string = DEFAULT_CURRENCY
  // The seller of the cart's store, from the store row: a seller's own
  // free-delivery coupon works only there (F-150g).
  let storeSellerId: string | null = null
  if (cart.storeId) {
    const [store] = await db
      .select({ settings: stores.settings, sellerId: stores.sellerId })
      .from(stores)
      .where(eq(stores.id, cart.storeId))
      .limit(1)
    orderCurrency = parseStoreCurrency(store?.settings).currency
    storeSellerId = store?.sellerId ?? null
  }
  const isForeignCurrency = orderCurrency !== DEFAULT_CURRENCY
  // Only a store's own rules can price this cart: refuse it on any other flow.
  if (isForeignCurrency && !isStoreOrder) {
    return { success: false, error: 'storePaymentNotInCurrency' }
  }

  // Store offers, worked out here from the database, never from the client.
  // A free gift that no longer qualifies leaves the order and is never charged;
  // one on its own leaves an empty cart. Marketplace and manual carts get none.
  const storeOffers = await storeCartDiscounts(
    orderSource === 'storefront' ? cart.storeId : null,
    cart.cartItems,
  )
  const keptLines = cart.cartItems
    .map((item, index) => ({
      item,
      offer: storeOffers.lines[index] ?? null,
      gift: storeOffers.gifts[index] ?? null,
      crossSellApplies: storeOffers.crossSellIndexes.includes(index),
    }))
    .filter((_, index) => !storeOffers.invalidGiftIndexes.includes(index))
  cart.cartItems = keptLines.map(({ item }) =>
    item.giftRuleId ? { ...item, price: '0.00', quantity: 1 } : item,
  )
  if (cart.cartItems.length === 0) {
    return { success: false, error: 'Cart is empty' }
  }

  const isDigitalOnlyCart = cart.cartItems.every(
    (item) => item.product.productType === 'digital',
  )
  const isPickup = deliveryMethod === 'pickup' && !isDigitalOnlyCart

  let shippingAddress:
    | { id: string; state: string; city: string; country: string; addressLine1: string; phone: string }
    | undefined
  if (!isDigitalOnlyCart) {
    if (!shippingAddressId) {
      return { success: false, error: 'Shipping address is required' }
    }

    shippingAddress = await db.query.userAddresses.findFirst({
      where: and(
        eq(userAddresses.id, shippingAddressId),
        eq(userAddresses.userId, userId),
        // A pickup row holds the shop's address: never somewhere to deliver to.
        eq(userAddresses.isPickup, deliveryMethod === 'pickup'),
      ),
    })

    // A row with no address is a digital order's name and phone (F-108f): nothing can be shipped to it.
    if (!shippingAddress?.addressLine1.trim()) {
      return { success: false, error: 'Shipping address not found' }
    }
  }

  // Only digital products (F-108f): no address, just the customer's own name and phone row.
  const contact =
    isDigitalOnlyCart && shippingAddressId
      ? await db.query.userAddresses.findFirst({
          where: and(eq(userAddresses.id, shippingAddressId), eq(userAddresses.userId, userId)),
          columns: { phone: true },
        })
      : undefined
  if (isDigitalOnlyCart && shippingAddressId && !contact) {
    return { success: false, error: 'Shipping address not found' }
  }

  for (const item of cart.cartItems) {
    if (item.product.status !== 'active') {
      return {
        success: false,
        error: `Product is no longer available: ${item.product.sku ?? item.productId}`,
      }
    }
  }

  // Product bundles (0188, F-07f; docs/plans/bundles.md §2–§3): a bundle line
  // takes its stock from its items, read once for the whole cart from the
  // order's store (the bundle's own on a marketplace cart). A bundle with no
  // items, a trashed item, an item of another store or a missing variant is
  // refused before any stock, coupon or money. The snapshot written on the
  // line is the same list the stock is taken from.
  const bundleItemsById = new Map<string, LoadedBundleItem[]>()
  const bundleSnapshotById = new Map<string, BundleSnapshotItem[]>()
  const bundleIdsByStore = new Map<string, string[]>()
  for (const item of cart.cartItems) {
    if (!item.product.isBundle) continue
    const bundleStoreId = cart.storeId ?? item.product.storeId
    if (!bundleStoreId) return { success: false, error: 'bundleUnavailable' }
    bundleIdsByStore.set(bundleStoreId, [...(bundleIdsByStore.get(bundleStoreId) ?? []), item.productId])
  }
  for (const [bundleStoreId, ids] of bundleIdsByStore) {
    const loaded = await loadBundleItems(bundleStoreId, ids, { locale })
    for (const id of ids) {
      const items = loaded.get(id)
      if (!items || bundleOrderProblem(bundleStoreId, items)) {
        return { success: false, error: 'bundleUnavailable' }
      }
      bundleItemsById.set(id, items)
      bundleSnapshotById.set(id, bundleSnapshot(items))
    }
  }

  // Customer requirements (F-91): a line's inputs are checked again against the
  // product's fields NOW. The cart price already holds the extras worked out on
  // add; if a field changed (a new required field, a removed option, another
  // extra) the customer reviews the line instead of being charged a different
  // amount. Seller and admin flows (manual, external) keep what the line holds.
  const customerInputsByLine = new Map<string, CustomerInputsSnapshot | null>()
  const changedInputLines: { cartItemId: string; productId: string; title: string }[] = []
  for (const item of cart.cartItems) {
    const stored = parseCustomerInputsSnapshot(item.customerInputs)
    if (orderSource !== 'storefront' && orderSource !== 'website') {
      customerInputsByLine.set(item.id, stored)
      continue
    }
    const fields = item.giftRuleId ? [] : parseCustomerFields(item.product.customerFields)
    if (!fields.length && !stored) continue
    const check = recheckCustomerInputs(fields, stored)
    if (check.ok) customerInputsByLine.set(item.id, check.snapshot)
    else
      changedInputLines.push({
        cartItemId: item.id,
        productId: item.productId,
        title: pickProductTitle(item.product.productTranslations, locale, item.product.sku, item.productId),
      })
  }
  if (changedInputLines.length > 0) {
    return { success: false, error: 'customerInputsChanged', customerInputLines: changedInputLines }
  }

  // The seller's minimum per product (0151), summed across variants. Before any
  // stock, coupon or money. Gifts and cross-sell lines whose offer applies stay outside.
  if (shouldEnforceMinOrder(orderSource, allowBelowMinOrderQuantity)) {
    const shortfalls = minOrderShortfalls(
      keptLines.map(({ item, crossSellApplies }) => ({
        ...item,
        minOrderQuantity: item.product.minOrderQuantity,
        crossSellApplies,
      })),
      { isExempt: (line) => line.crossSellApplies },
    )
    if (shortfalls.length > 0) {
      return {
        success: false,
        error: 'belowMinOrderQuantity',
        minOrderShortfalls: shortfalls.map((shortfall) => {
          const item = cart.cartItems.find((line) => line.productId === shortfall.productId)!
          return {
            ...shortfall,
            sellerId: item.sellerId,
            title: pickProductTitle(item.product.productTranslations, locale, item.product.sku, item.productId),
          }
        }),
      }
    }
  }

  // Store websites: the seller blocked this shipping phone on the store
  // (ROADMAP.md F-02). Refused before any stock, coupon or money is touched.
  if (
    isStoreOrder &&
    cart.storeId &&
    (shippingAddress ?? contact) &&
    (await isStorePhoneBlocked(cart.storeId, (shippingAddress ?? contact)!.phone))
  ) {
    return { success: false, error: 'storeCustomerBlocked' }
  }

  let subtotal = 0
  const tax = 0
  const hasDigitalItems = cart.cartItems.some(
    (item) => item.product.productType === 'digital',
  )

  const shippingItems = cart.cartItems.map((item) => ({
    quantity: item.quantity,
    price: item.price,
    sellerId: item.sellerId,
    product: {
      productType: item.product.productType,
      freeDelivery: item.product.freeDelivery,
      dimensions: item.product.dimensions,
      sellerId: item.product.sellerId,
      seller: item.product.seller,
    },
  }))

  const cartSubtotal = cart.cartItems.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0,
  )

  // Address is required at place-order time; if state is missing, bill fallback rate
  const destinationState = shippingAddress?.state?.trim()
    ? shippingAddress.state
    : '__missing_state__'

  const tallabyShippingCost = calculateLocationShippingCost({
    items: shippingItems,
    destinationState,
    cartSubtotal,
  })!

  // Store websites: when the seller delivers, the store's own zones price the
  // order (store shipping spec §6.5); places no zone covers fall back to the
  // rate above or are refused. The marketplace, admin-set shipping and
  // digital-only carts keep the rate table untouched.
  let storeQuote: StorefrontShipping | null = null
  if (
    isStoreOrder &&
    cart.storeId &&
    pricingOverrides?.shippingCost == null &&
    !isDigitalOnlyCart &&
    !isPickup &&
    shippingAddress
  ) {
    const context = await getStorefrontShippingContext(cart.storeId)
    // Store rules (F-150) read the cart only when the store has rules, and see
    // the order's final payment method (admin overrides included).
    const ruleLines =
      context && context.rules.length > 0
        ? await loadRuleCartLines(
            cart.storeId,
            cart.cartItems.map((item) => ({
              productId: item.productId,
              variantId: cartLineVariantId(item.variant),
              quantity: item.quantity,
              unitPrice: Number(item.price),
            })),
          )
        : []
    storeQuote = context
      ? resolveStoreOrderShipping(context, {
          address: shippingAddress,
          items: shippingItems,
          subtotal: cartSubtotal,
          tallabyRate: () => tallabyShippingCost,
          ruleLines,
          paymentMethod: rulePaymentMethod(paymentOverrides?.paymentMethod ?? paymentMethod),
        })
      : null
    if (storeQuote?.kind === 'not_covered') {
      return { success: false, error: 'storeShippingNotCovered' }
    }
    if (storeQuote?.kind === 'outside_egypt') {
      return { success: false, error: 'storeShippingOutsideEgypt' }
    }
  }
  const zoneQuote = storeQuote?.kind === 'zone' ? storeQuote : null

  const calculatedShippingCost = isPickup
    ? 0
    : zoneQuote
      ? zoneQuote.shippingCost
      : tallabyShippingCost

  // An admin-entered shipping fee replaces the rate table outright, and every
  // downstream waiver (threshold / seller free delivery) is then measured
  // against it so a discount can never exceed what is actually billed.
  const shippingCost =
    pricingOverrides?.shippingCost != null
      ? Math.max(0, pricingOverrides.shippingCost)
      : calculatedShippingCost

  // sellers.free_delivery waives that seller's shipment entirely — recorded as
  // a discount so the order still stores the real shipping cost.
  // On a zone-priced order the zone is one shipment, so the seller flag waives
  // all of it or nothing.
  const sellerFreeDeliveryDiscount = Math.min(
    shippingCost,
    zoneQuote
      ? zoneSellerFreeDeliveryDiscount(zoneQuote, shippingItems)
      : calculateSellerFreeDeliveryDiscount({
          items: shippingItems,
          destinationState,
          cartSubtotal,
        }),
  )

  const orderItemsData = cart.cartItems.map((item) => {
    const itemSubtotal = Number(item.price) * item.quantity
    subtotal += itemSubtotal

    const variant = item.variant as {
      id?: string
      sku?: string
      option1?: string | null
      option2?: string | null
      option3?: string | null
      title?: string | null
    } | null
    const variantTitle = formatVariantTitleFromCart(variant)

    const productName = pickProductTitle(
      item.product.productTranslations,
      locale,
      item.product.sku,
      item.productId,
    )

    return {
      productId: item.productId,
      variantId: variant?.id || null,
      sellerId: item.sellerId,
      sku: variant?.sku || item.product.sku,
      productName,
      variantName: variantTitle,
      quantity: item.quantity,
      price: item.price,
      subtotal: formatDecimal(itemSubtotal),
      tax: formatDecimal(tax),
      shippingCost: '0.00',
      total: formatDecimal(itemSubtotal),
      discountAmount: '0.00',
      // Set per seller once coupons are applied (platform fee, see below).
      commissionRate: 0,
      commissionAmount: '0.00',
      sellerEarning: formatDecimal(itemSubtotal),
      metadata: null as ({ platformFee?: PlatformFeeSnapshot } & Record<string, unknown>) | null,
      // Snapshot of the customer requirements (F-91); `price` already includes their extras.
      customerInputs: customerInputsByLine.get(item.id) ?? null,
      // Pre-order (0179, F-23b): the product's expected delivery date, read from the row here, never from the client.
      preorderShipsAt: preorderSnapshotDate(item.product),
      isPreorder: item.product.preorderEnabled === true,
      // Bundle (0188, F-07f): the items this line took stock from; cancel and return restore them.
      bundleItems: item.product.isBundle ? (bundleSnapshotById.get(item.productId) ?? null) : null,
      currency: orderCurrency,
      condition: item.product.condition,
      fulfillmentType: item.product.fulfillmentType,
      status: 'pending' as const,
    }
  })

  // Line discounts sit beside the coupon's on orders.discounts.
  const lineDiscountLines: OrderDiscountLine[] = []

  // Line offers (quantity tiers F-07, cross-sell F-32, automatic rules F-13a):
  // the biggest one per line. They come out of the seller's own line, and without
  // an offer every number stays as it was.
  keptLines.forEach(({ offer, gift }, index) => {
    const item = orderItemsData[index]!
    if (gift) item.metadata = { freeGift: gift }
    if (!offer || offer.discountPiastres <= 0) return
    item.discountAmount = formatDecimal(offer.discountPiastres / 100)
    item.total = formatDecimal(Number(item.subtotal) - offer.discountPiastres / 100)
    item.metadata = { ...offer.metadata }
  })
  lineDiscountLines.push(...storeOffers.discountLines)

  let merchandiseDiscount = 0
  // Tallaby's cart threshold is a platform promotion; a zone has its own free-over.
  const thresholdShippingDiscount = zoneQuote
    ? 0
    : getThresholdShippingDiscount(subtotal, shippingCost)
  let shippingDiscount = Math.max(
    thresholdShippingDiscount,
    sellerFreeDeliveryDiscount,
  )
  let appliedCoupon: typeof coupons.$inferSelect | null = null

  if (!skipCoupons && couponCode) {
    const normalizedCode = couponCode.trim().toUpperCase()
    const coupon = await db.query.coupons.findFirst({
      where: and(
        sql`UPPER(${coupons.code}) = ${normalizedCode}`,
        // Coupons per store (F-87k): another store's code is like an unknown one.
        // The store is the cart row's, never a client value.
        couponInStore(cart.storeId),
        eq(coupons.isActive, true),
        sql`(${coupons.startsAt} IS NULL OR ${coupons.startsAt} <= NOW())`,
        sql`(${coupons.expiresAt} IS NULL OR ${coupons.expiresAt} >= NOW())`,
      ),
    })

    if (coupon) {
      if (
        coupon.usageLimit &&
        coupon.usageCount &&
        coupon.usageCount >= coupon.usageLimit
      ) {
        return { success: false, error: 'Coupon usage limit reached' }
      }

      const channel = orderSource === 'storefront' ? 'storefront' : 'marketplace'
      if (!isCouponAllowedOnChannel(coupon, channel)) {
        return { success: false, error: 'couponNotForThisStore' }
      }
      // A Tallaby coupon is priced in EGP, so it can't take money off another currency.
      if (isForeignCurrency && !coupon.sellerId) {
        return { success: false, error: 'couponNotForThisStore' }
      }

      // Seller coupons only ever touch that seller's products (and, when
      // set, the products the seller picked); platform coupons cover all.
      const eligibleItems = orderItemsData.filter((item) =>
        isLineEligibleForCoupon(coupon, item),
      )
      // On the net price: a coupon stacks on top of a cross-sell offer.
      const eligibleSubtotal = eligibleItems.reduce(
        (sum, item) => sum + Number(item.total),
        0,
      )

      if (coupon.sellerId && eligibleSubtotal <= 0) {
        return { success: false, error: 'couponNoEligibleItems' }
      }

      if (
        coupon.minimumPurchase &&
        eligibleSubtotal < Number(coupon.minimumPurchase)
      ) {
        return {
          success: false,
          error: 'minPurchase',
          minimumPurchase: Number(coupon.minimumPurchase),
        }
      }

      if (coupon.discountType === 'percentage') {
        merchandiseDiscount =
          eligibleSubtotal * (Number(coupon.discountValue) / 100)
      } else if (coupon.discountType === 'fixed_amount') {
        merchandiseDiscount = Number(coupon.discountValue)
      } else if (
        coupon.discountType === 'free_shipping' &&
        (!coupon.sellerId ||
          // A store's own free-delivery coupon, on its own storefront (F-150g).
          (orderSource === 'storefront' && isOwnStoreCoupon(coupon, storeSellerId)))
      ) {
        // The largest waiver still wins; never summed.
        shippingDiscount = Math.max(shippingDiscount, shippingCost)
      }

      if (
        coupon.maximumDiscount &&
        merchandiseDiscount > Number(coupon.maximumDiscount)
      ) {
        merchandiseDiscount = Number(coupon.maximumDiscount)
      }

      if (merchandiseDiscount > eligibleSubtotal) {
        merchandiseDiscount = eligibleSubtotal
      }

      // A seller-funded discount comes out of that seller's lines: each
      // eligible line carries its share, and the platform fee is taken on
      // what the customer actually pays for it.
      if (coupon.sellerId && merchandiseDiscount > 0) {
        const shares = allocateDiscountAcrossLines(
          merchandiseDiscount,
          eligibleItems.map((item) => Number(item.total)),
        )
        eligibleItems.forEach((item, index) => {
          const lineDiscount = Number(item.discountAmount) + (shares[index] ?? 0)
          item.discountAmount = formatDecimal(lineDiscount)
          item.total = formatDecimal(Number(item.subtotal) - lineDiscount)
        })
      }

      appliedCoupon = coupon
    }
  }

  // The seller's own discount comes out of the lines like a seller coupon, so
  // the fee and the delivery credit both see what the customer really pays.
  if (sellerDiscount && sellerDiscount.amountPiastres > 0) {
    const nets = orderItemsData.map((item) => Number(item.total))
    const goods = nets.reduce((sum, value) => sum + value, 0)
    const amount = Math.min(sellerDiscount.amountPiastres / 100, goods)
    const shares = allocateDiscountAcrossLines(amount, nets)
    orderItemsData.forEach((item, index) => {
      const share = shares[index] ?? 0
      item.discountAmount = formatDecimal(Number(item.discountAmount) + share)
      item.total = formatDecimal(Number(item.subtotal) - Number(item.discountAmount))
    })
    if (amount > 0) {
      lineDiscountLines.push({
        type: 'seller_discount',
        label: sellerDiscount.label,
        amount: formatDecimal(amount),
      })
    }
  }

  // Platform fee (PLAN.md §13.2, D1/D2/D22): a flat EGP 5 per seller, capped at
  // its line totals after its own coupon, 0 during the seller's 7-day trial
  // or when exempt. Snapshotted per line; never recomputed.
  const feeSellerIds = [...new Set(orderItemsData.map((item) => item.sellerId))]
  const feeProfiles = await db
    .select({
      id: sellers.id,
      feePlan: sellers.feePlan,
      feeTrialStartedAt: sellers.feeTrialStartedAt,
      feeTrialEndsAt: sellers.feeTrialEndsAt,
      isCommissionExempt: sellers.isCommissionExempt,
      plan: sellers.plan,
      planExpiresAt: sellers.planExpiresAt,
      planGraceUntil: sellers.planGraceUntil,
    })
    .from(sellers)
    .where(inArray(sellers.id, feeSellerIds))
  const lineFees = computeOrderLineFees(
    orderItemsData,
    new Map(feeProfiles.map((profile) => [profile.id, profile])),
    new Date(),
    isForeignCurrency,
  )
  orderItemsData.forEach((item, index) => {
    const fee = lineFees[index]!
    item.commissionRate = fee.commissionRate
    item.commissionAmount = fee.commissionAmount
    item.sellerEarning = fee.sellerEarning
    item.metadata = { ...item.metadata, platformFee: fee.platformFee }
  })

  const {
    lines: builtDiscountLines,
    totalDiscount: builtTotalDiscount,
    couponContribution,
  } = buildOrderDiscountLines({
    merchandiseDiscount,
    shippingDiscount,
    thresholdShippingDiscount,
    sellerFreeDeliveryDiscount,
    coupon: appliedCoupon
      ? {
          id: appliedCoupon.id,
          code: appliedCoupon.code,
          name: appliedCoupon.name,
          discountType: appliedCoupon.discountType,
          discountValue: appliedCoupon.discountValue,
        }
      : null,
  })

  const { lines: overriddenLines, totalDiscount: overriddenDiscount } = applyDiscountOverride(
    builtDiscountLines,
    builtTotalDiscount,
    pricingOverrides?.discountAmount,
    subtotal + shippingCost,
  )
  // Line discounts sit beside the coupon's; "sum of discounts = discount_amount" still holds.
  const discountLines = [...overriddenLines, ...lineDiscountLines]
  const totalDiscount =
    overriddenDiscount + lineDiscountLines.reduce((sum, line) => sum + Number(line.amount), 0)

  const totalAmount = subtotal + shippingCost + tax - totalDiscount
  const orderNumber = generateOrderNumber()

  // A bundle line moves its items' stock (orderStockLinesOf); a cart with no
  // bundle gives exactly one line per cart line, as before.
  type StockLineMeta = { productId: string; sellerId: string; categoryId: string | null; brandId: string | null }
  const stockLineMeta = new Map<string, StockLineMeta>()
  const stockLines: StockLine[] = orderStockLinesOf(
    cart.cartItems.map((item) => {
      const variant = item.variant as { id?: string } | null
      const parts = item.product.isBundle ? bundleItemsById.get(item.productId) : undefined
      if (parts) {
        for (const part of parts) {
          stockLineMeta.set(part.variantId ? `variant:${part.variantId}` : `product:${part.productId}`, {
            productId: part.productId,
            sellerId: item.sellerId,
            categoryId: part.categoryId,
            brandId: part.brandId,
          })
        }
      } else {
        stockLineMeta.set(variant?.id ? `variant:${variant.id}` : `product:${item.productId}`, {
          productId: item.productId,
          sellerId: item.sellerId,
          categoryId: item.product.categoryId,
          brandId: item.product.brandId,
        })
      }
      return {
        productId: item.productId,
        variantId: variant?.id || null,
        quantity: item.quantity,
        bundleItems: parts ? (bundleSnapshotById.get(item.productId) ?? null) : null,
      }
    }),
  )

  const resolvedPaymentMethod =
    paymentOverrides?.paymentMethod ?? paymentMethod

  // Digital products (F-108b): a customer checkout with any digital product
  // takes no cash on delivery (nothing is delivered to pay for), so no COD
  // deposit either, whatever the client sent. Seller and admin orders keep
  // their own payment.
  if (
    (orderSource === 'storefront' || orderSource === 'website') &&
    !isPaymentMethodAllowedForCart(resolvedPaymentMethod, { hasDigital: hasDigitalItems })
  ) {
    return { success: false, error: DIGITAL_NO_COD_ERROR }
  }

  // A discount override can be smaller than the waiver the rate rules found,
  // in which case shipping really is billed again — so COD eligibility is
  // judged on the discount that actually made it onto the order.
  const effectiveShippingDiscount =
    pricingOverrides?.discountAmount != null
      ? Math.min(shippingDiscount, totalDiscount)
      : shippingDiscount
  const billedShipping = Math.max(0, shippingCost - effectiveShippingDiscount)

  // Wallets and Egyptian payment methods are EGP only (ROADMAP.md F-61), whatever
  // the client sent.
  if (!isMethodAllowedForCurrency(orderCurrency, resolvedPaymentMethod, storefrontPayments?.gateway?.provider)) {
    return { success: false, error: 'storePaymentNotInCurrency' }
  }

  // The 90 EGP cap is a Tallaby-rider rule; a seller zone decides COD itself.
  if (resolvedPaymentMethod === 'cash_on_delivery') {
    if (zoneQuote) {
      if (!zoneQuote.codEnabled) {
        return { success: false, error: 'storeShippingNoCod' }
      }
    } else if (!isCodEligibleForShipping(billedShipping)) {
      return {
        success: false,
        error:
          'Cash on delivery is not available when shipping cost exceeds 90 EGP',
      }
    }
  }

  // Storefront online payment through the store's gateway, which the order
  // keeps a snapshot of. The seller's own gateway (ROADMAP.md F-39): the money
  // goes straight to the seller, so the order is seller-collected (fee-only on
  // delivery, PLAN.md §13.4). Tallaby Pay (F-100): Tallaby collects, so it is
  // not seller-collected (design §3).
  const storeGateway =
    storefrontPayments?.gateway && resolvedPaymentMethod === 'online_payment'
      ? storefrontPayments.gateway
      : null
  const sellerGateway =
    storeGateway && gatewayCollector(storeGateway.provider) === 'seller' ? storeGateway : null
  // Storefront InstaPay / Vodafone Cash / e& Cash: paid to the seller's own
  // details (owner, 2026-10-31; PLAN.md P3-07 Part B), so seller-collected
  // too, with a snapshot of what the customer was shown.
  const sellerTransfer = sellerTransferFor(storefrontPayments, resolvedPaymentMethod)
  // Cash for a pickup order is paid at the shop, whoever marks it as picked up.
  const pickupCash = isPickup && resolvedPaymentMethod === 'cash_on_delivery'
  const sellerCollected = Boolean(sellerGateway || sellerTransfer || pickupCash)

  // COD deposit (ROADMAP.md F-21): a storefront COD order pays the store's
  // percent of the total first, to the seller's own gateway or transfers
  // (snapshotted here, like sellerPayment), and the rest on delivery. Worked
  // out from the server total, never a client number. No money moves here and
  // the fee is unchanged. The seller's where / from-total rules (owner,
  // 2026-11-28) are judged on this address and total.
  const offeredDeposit =
    orderSource === 'storefront' && resolvedPaymentMethod === 'cash_on_delivery'
      ? (storefrontPayments?.deposit ?? null)
      : null
  const depositSetting =
    offeredDeposit &&
    depositAppliesTo(offeredDeposit, {
      place: shippingAddress && !isPickup ? resolveAddressPlace(shippingAddress) : null,
      totalPiastres: Math.round(Number(totalAmount) * 100),
    })
      ? offeredDeposit
      : null
  const depositSplit = depositSetting ? splitDeposit(totalAmount, depositSetting) : null
  const deposit =
    depositSetting && depositSplit && depositSplit.depositPiastres > 0
      ? {
          percent: depositSetting.percent ?? null,
          amount: formatDecimal(depositSplit.depositPiastres / 100),
          snapshot: {
            ...(storefrontPayments?.gateway && {
              gateway: {
                provider: storefrontPayments.gateway.provider,
                integrationId: storefrontPayments.gateway.integrationId,
              },
            }),
            transfers: Object.values(storefrontPayments?.transfers ?? {}),
          },
        }
      : null

  // Tallaby Pay (F-100): the fee and hold are read once, here, so a later rate
  // change never alters this order (design §3); a COD deposit paid with it
  // carries the same snapshot.
  const tallabyPaySettings =
    storefrontPayments?.gateway?.provider === 'tallaby_pay' && (storeGateway || deposit)
      ? await getTallabyPaySettings()
      : null
  // F-100j: a store whose customers pay the Tallaby Pay fee adds it on top of
  // the order when the shopper pays the whole order with Tallaby Pay (never COD,
  // a deposit, or another gateway). Worked out here from the fee just read,
  // never from a client number: total = base + round_half_up(base × bps).
  // The stored total is what the shopper pays; the fee is also kept on its own
  // (orders.payment_fee_amount) and in the snapshot, so settlement credits the
  // seller exactly the base.
  const customerFee =
    tallabyPaySettings && storeGateway?.provider === 'tallaby_pay' && storeGateway.feePayer === 'customer'
      ? customerTallabyPayFee(amountToPiastres(formatDecimal(totalAmount)), tallabyPaySettings.feeBps)
      : null
  const chargedTotalAmount = customerFee ? piastresToAmount(customerFee.chargedPiastres) : formatDecimal(totalAmount)
  const tallabyPayMeta =
    tallabyPaySettings && storefrontPayments?.gateway
      ? storeGatewayOrderMetadata(storefrontPayments.gateway, tallabyPaySettings, customerFee)
      : null
  const gatewayMeta = storeGateway
    ? (tallabyPayMeta ?? storeGatewayOrderMetadata(storeGateway, null))
    : null

  const storeShipping: StoreShippingSnapshot | null =
    storeQuote && (storeQuote.kind === 'zone' || storeQuote.kind === 'tallaby_rates')
      ? {
          method: 'own',
          pricedBy: storeQuote.kind,
          ...(storeQuote.kind === 'zone'
            ? {
                zoneId: storeQuote.zoneId,
                zoneName: storeQuote.zoneName,
                basePiastres: Math.round(storeQuote.basePrice * 100),
                rules: storeQuote.rules.map(({ ruleId, deltaPiastres }) => ({ id: ruleId, deltaPiastres })),
                clamped: storeQuote.clamped,
              }
            : {}),
          place: storeQuote.place,
          billedPiastres: Math.round(billedShipping * 100),
          collector: sellerCollected
            ? 'seller'
            : storeShippingCollector(resolvedPaymentMethod),
        }
      : null
  // The EGP 5 fee is taken at creation, except for sellers whose part looks
  // fake or duplicated: theirs waits for delivery (owner, 2026-10-31).
  const feeHolds = await detectFeeHolds({
    userId,
    address: shippingAddress,
    lines: orderItemsData,
  })
  const hasFeeHolds = Object.keys(feeHolds).length > 0

  const baseOrderMetadata: Record<string, unknown> | null =
    storeShipping || sellerCollected || hasFeeHolds || orderMetadata || deposit || gatewayMeta
      ? {
          ...orderMetadata,
          ...(hasFeeHolds && { feeHolds }),
          ...(storeShipping && { storeShipping }),
          ...(sellerCollected && { paymentCollector: 'seller' }),
          ...(gatewayMeta && {
            paymentCollector: gatewayMeta.paymentCollector,
            paymentGateway: gatewayMeta.paymentGateway,
          }),
          ...(sellerTransfer && { sellerPayment: sellerTransfer }),
          ...(deposit && { deposit: deposit.snapshot }),
          ...(tallabyPayMeta?.tallabyPay && { tallabyPay: tallabyPayMeta.tallabyPay }),
        }
      : null

  if (
    storefrontPayments &&
    !isStorefrontCheckoutMethodAllowed(
      storefrontPayments,
      resolvedPaymentMethod,
      totalAmount,
    )
  ) {
    return {
      success: false,
      error: 'This payment method is not available in this store',
    }
  }

  const resolvedStatus =
    paymentOverrides?.status ??
    (paymentMethod === 'online_payment' ? 'payment_processing' : 'pending')
  const resolvedPaymentStatus =
    paymentOverrides?.paymentStatus ?? 'pending'

  // A test order moves no customer-wallet money (F-76).
  if (testOrder && !isTestOrderPaymentAllowed(resolvedPaymentMethod)) {
    return {
      success: false,
      error: 'This payment method is not available in this store',
    }
  }

  let newOrder: typeof orders.$inferSelect | undefined
  let createdOrderItems: (typeof orderItems.$inferSelect)[] = []
  // True when the order's messages were saved with it (0219), so nothing is sent from here.
  let followUpsSaved = false
  let digitalDue = false
  let digitalSaved = false
  let stockResults: Awaited<ReturnType<typeof decrementStock>> = []

  try {
    await db.transaction(async (tx) => {
      // A store cart sells only what its own store shows (F-87c): the store is
      // the cart's, the switch is read with this transaction, before any stock
      // moves. Marketplace carts have no store and skip it.
      if (cart.storeId) {
        const [outside] = await productsOutsideStore(
          cart.storeId,
          cart.cartItems.map((item) => item.productId),
          tx,
        )
        if (outside) {
          const item = cart.cartItems.find((line) => line.productId === outside)
          throw new ProductOutsideStoreError(item?.product.sku ?? outside)
        }
      }

      // A test order takes no stock (F-76).
      if (!testOrder) stockResults = await decrementStock(tx, stockLines, stockContext)

      if (appliedCoupon && !testOrder) {
        const claimed = await claimCouponUsage(tx, appliedCoupon.id)
        if (!claimed) {
          throw new CouponClaimFailedError()
        }
      }

      const walletPartialRemainder =
        parseWalletPartialPaymentMethod(resolvedPaymentMethod)

      let insertPaymentMethod = resolvedPaymentMethod
      let insertMetadata: Record<string, unknown> | null = baseOrderMetadata
      let partialWalletAmount: string | null = null
      let upgradeToFullWallet = false
      let walletForPayment: Awaited<
        ReturnType<typeof getOrCreateUserWallet>
      > | null = null

      if (walletPartialRemainder) {
        walletForPayment = await getOrCreateUserWallet(tx, userId)
        if (walletForPayment.status !== 'active') {
          throw new WalletNotActiveError(
            walletForPayment.id,
            walletForPayment.status,
          )
        }

        const available =
          Number(walletForPayment.balance) -
          Number(walletForPayment.reservedBalance)

        if (available <= 0) {
          throw new InsufficientWalletBalanceError(walletForPayment.id)
        }

        if (available >= totalAmount) {
          upgradeToFullWallet = true
          insertPaymentMethod = 'wallet'
        } else {
          partialWalletAmount = formatDecimal(available)
          insertPaymentMethod = walletPartialRemainder
          insertMetadata = {
            ...baseOrderMetadata,
            walletPaidAmount: partialWalletAmount,
            paymentMix: 'wallet_partial',
          }
        }
      }

      ;[newOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId,
          cartId,
          subtotal: formatDecimal(subtotal),
          shippingCost: formatDecimal(shippingCost),
          tax: formatDecimal(tax),
          discountAmount: formatDecimal(totalDiscount),
          discounts: discountLines,
          totalAmount: chargedTotalAmount,
          ...(customerFee && { paymentFeeAmount: piastresToAmount(customerFee.feePiastres) }),
          currency: orderCurrency,
          status: resolvedStatus,
          paymentStatus: resolvedPaymentStatus,
          paymentMethod: insertPaymentMethod,
          shippingAddressId: shippingAddressId || null,
          billingAddressId: billingAddressId || shippingAddressId || null,
          isGift: isGift || false,
          giftMessage,
          couponCode: skipCoupons ? undefined : couponCode,
          notes,
          hasDigitalItems,
          isDigitalOnly: isDigitalOnlyCart,
          deliveryMethod: isPickup ? 'pickup' : 'delivery',
          orderSource,
          paidAt: paymentOverrides?.paidAt ?? null,
          metadata: insertMetadata,
          isTest: testOrder,
          ...(deposit && {
            depositAmount: deposit.amount,
            depositPercent: deposit.percent,
            depositStatus: 'awaiting',
          }),
        })
        .returning()

      createdOrderItems = await tx
        .insert(orderItems)
        .values(
          orderItemsData.map((item) => ({
            ...item,
            orderId: newOrder!.id,
          })) as (typeof orderItems.$inferInsert)[],
        )
        .returning()

      // A test order uses up no coupon and earns no affiliate commission (F-76).
      if (appliedCoupon && !testOrder) {
        await tx.insert(couponUsage).values({
          couponId: appliedCoupon.id,
          userId,
          orderId: newOrder!.id,
          discountAmount: formatDecimal(couponContribution),
        })

        // Affiliate attribution is resolved and snapshotted here, inside the
        // order's own transaction, rather than left to be inferred later from
        // the coupon table — see packages/db/src/affiliates/commission.ts for
        // why the commission is based on the pre-discount `subtotal`.
        // Commissions are paid into EGP customer wallets, so only EGP orders earn them.
        const affiliate = isForeignCurrency
          ? null
          : await resolveAffiliateForCoupon(tx, appliedCoupon.id, userId)
        if (affiliate) {
          await createPendingAffiliateCommission(tx, {
            affiliate,
            orderId: newOrder!.id,
            orderEligibleAmount: formatDecimal(subtotal),
            shippingAmount: formatDecimal(shippingCost),
          })
        }
      }

      if (affiliateVisit && !testOrder) await linkOrderToAffiliate(tx, newOrder!, affiliateVisit)

      if (resolvedPaymentMethod === 'wallet' || upgradeToFullWallet) {
        const wallet =
          walletForPayment ?? (await getOrCreateUserWallet(tx, userId))
        await postWalletTransaction(tx, {
          walletId: wallet.id,
          userId,
          type: 'order_payment',
          amount: formatDecimal(totalAmount),
          direction: 'debit',
          referenceType: WALLET_REFERENCE_TYPES.order,
          referenceId: newOrder!.id,
          description: `Order ${orderNumber}`,
        })

        const paidNow = new Date().toISOString()
        ;[newOrder] = await tx
          .update(orders)
          .set({
            status: 'confirmed',
            paymentStatus: 'paid',
            paidAt: paidNow,
            updatedAt: paidNow,
            paymentMethod: 'wallet',
            metadata: baseOrderMetadata,
          })
          .where(eq(orders.id, newOrder!.id))
          .returning()

        await tx.insert(payments).values({
          orderId: newOrder!.id,
          amount: formatDecimal(totalAmount),
          method: 'wallet',
          currency: orderCurrency,
          status: 'paid',
          capturedAt: paidNow,
        })
      } else if (partialWalletAmount != null && walletForPayment) {
        await postWalletTransaction(tx, {
          walletId: walletForPayment.id,
          userId,
          type: 'order_payment',
          amount: partialWalletAmount,
          direction: 'debit',
          referenceType: WALLET_REFERENCE_TYPES.order,
          referenceId: newOrder!.id,
          description: `Order ${orderNumber} (partial wallet)`,
        })

        const capturedAt = new Date().toISOString()
        await tx.insert(payments).values({
          orderId: newOrder!.id,
          amount: partialWalletAmount,
          method: 'wallet',
          currency: orderCurrency,
          status: 'paid',
          capturedAt,
        })
      }

      if (paymentOverrides?.recordPayment) {
        await tx.insert(payments).values({
          orderId: newOrder!.id,
          amount: chargedTotalAmount,
          method: resolvedPaymentMethod,
          currency: orderCurrency,
          status: resolvedPaymentStatus,
          capturedAt: paymentOverrides.paidAt ?? new Date().toISOString(),
        })
      }

      // Card orders still waiting for their payment are charged when the
      // payment webhook confirms them; an abandoned payment costs nothing.
      // A test order pays no fee (F-76; postOrderFees refuses it too).
      if (newOrder!.status !== 'payment_processing' && !deferPlacementFee && !testOrder) {
        await chargeOrderPlacementFee(tx, newOrder!.id)
      }

      await tx
        .delete(cartItems)
        .where(
          and(
            eq(cartItems.cartId, cartId),
            eq(cartItems.savedForLater, false),
          ),
        )

      await tx
        .update(carts)
        .set({
          status: 'completed',
          currency: orderCurrency,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(carts.id, cartId))

      // Already paid (the customer's whole balance, or a payment recorded with the order): its files go out now (F-108f).
      digitalDue = hasDigitalItems && newOrder!.paymentStatus === 'paid'
      if (digitalDue) {
        digitalSaved = await enqueueOutbox(tx, [
          { kind: 'digital-delivery', refId: newOrder!.id, storeId: newOrder!.storeId ?? null, sellerId: null },
        ])
      }

      if (sendConfirmationEmail) {
        followUpsSaved = await enqueueOutbox(
          tx,
          orderPlacedJobs(
            { orderId: newOrder!.id, storeId: newOrder!.storeId ?? null },
            { isTest: testOrder, awaitingPayment: newOrder!.status === 'payment_processing' },
          ),
        )
      }
    })
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      return {
        success: false,
        error: `Insufficient stock for ${err.kind === 'variant' ? 'a selected option' : 'a product'} in your cart`,
      }
    }
    if (err instanceof CouponClaimFailedError) {
      return { success: false, error: 'Coupon usage limit reached' }
    }
    if (err instanceof ProductOutsideStoreError) {
      return { success: false, error: `Product is no longer available: ${err.label}` }
    }
    if (err instanceof InsufficientWalletBalanceError) {
      return { success: false, error: 'Insufficient wallet balance' }
    }
    if (err instanceof WalletNotActiveError || err instanceof WalletNotFoundError) {
      return { success: false, error: 'Wallet is not available for payment' }
    }
    throw err
  }

  if (digitalDue && !digitalSaved) {
    await fulfillDigitalOrderItems(newOrder!.id).catch((error) =>
      console.error('placeOrderFromCart: digital delivery failed for', newOrder!.orderNumber, (error as Error)?.name),
    )
  }

  // Past this point the order is committed. Its messages were saved with it
  // (the backend sends them), or are sent from here: best-effort, never
  // allowed to fail the order, and the backend de-duplicates so a retried
  // checkout cannot send a second email.
  if (sendConfirmationEmail && !followUpsSaved) {
    // A test order's buyer is the seller trying their store: no customer mail
    // (F-76). The seller's own "new order" mail below still goes out.
    if (!testOrder) {
      const emailResult = await sendOrderConfirmationEmail({
        orderId: newOrder!.id,
        locale,
      })
      if (!emailResult.success) {
        console.error(
          'placeOrderFromCart: order confirmation email not sent for',
          newOrder!.orderNumber,
          emailResult.error,
        )
      }
    }
    // Seller "new order" + low-stock mail. Orders awaiting an online payment
    // are skipped by the backend; the payment webhook sends them on confirm.
    await sendOrderEventEmail(newOrder!.id, 'placed')
    // The shopper's WhatsApp receipt (F-109): never for a test order; the backend skips
    // payment_processing orders (the payment webhook queues them on confirm).
    if (!testOrder) await notifyOrderWhatsApp(newOrder!.id, 'order_placed')
  }

  const inventoryItems: PlaceOrderInventoryItem[] = stockResults.map((r) => {
    const item = stockLineMeta.get(`${r.kind}:${r.id}`)!
    return {
      snapshot: {
        id: item.productId,
        sellerId: item.sellerId,
        // The order's store (orders.store_id, copied from the cart), for its product tag (F-87c).
        storeId: newOrder!.storeId ?? null,
        categoryId: item.categoryId,
        brandId: item.brandId,
      },
      stockBoundaryCrossed: r.stockBoundaryCrossed,
    }
  })

  return {
    success: true,
    data: {
      order: newOrder!,
      orderItems: createdOrderItems,
      inventoryItems,
    },
  }
}

export { InsufficientStockError }
