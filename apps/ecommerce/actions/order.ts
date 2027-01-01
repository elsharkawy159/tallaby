// apps/ecommerce/actions/order.ts
"use server";

import { db } from "@workspace/db";
import { isOnlineCardPaymentEnabled } from "@workspace/lib/payments";
import { customerInputValuesOf, parseCustomerInputsSnapshot } from "@workspace/lib/products/customer-fields";
import { ONLINE_CARD_PAYMENT_ENABLED } from "@/lib/constants";
import {
  carts,
  cartItems,
  orders,
  orderItems,
  reviews,
  deliveries,
  payments,
  userWalletTransactions,
  eq,
  and,
  desc,
  inArray,
  sql,
} from "@workspace/db";
import {
  orderStockLinesOf,
  restoreStock,
  stockResultSource,
  type StockLine,
} from "@workspace/db/inventory";
import { cancelPendingAffiliateCommission } from "@workspace/db/affiliates";
import { enqueueOutbox } from "@workspace/db/outbox";
import { orderMovesStock } from "@workspace/db/wallet";
import { richTextToPlainText } from "@workspace/tiptap/plain-text";
import {
  DuplicateWalletTransactionError,
  postWalletTransaction,
  WALLET_REFERENCE_TYPES,
} from "@workspace/db/wallet";
import { placeOrderFromCart, sendOrderEventEmail, sendRefundIssuedEmail } from "@workspace/lib/orders";
import { cartProductsOutsideStoreCatalog, getStorefrontShippingContext } from "@workspace/lib/stores/server";
import { isAtSupplier } from "@workspace/lib/suppliers/state/server";
import { isSwitchOn } from "@/lib/platform-switches.server";
import {
  applyInvalidation,
  invalidateProductInventory,
} from "@workspace/cache";
import { getCurrentUserId } from "@/lib/get-current-user-id";
import {
  getCartScope,
  getStorefrontCheckoutPayments,
  isCartStoreOffline,
} from "@/lib/storefront.server";
import { hasStoreTrackingConsent, STORE_TRACKING_CONSENT_COOKIE } from "@/lib/storefront-consent";
import { cookies, headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { getAppLocale } from "@/lib/request-locale.server";
import { currencyDefaultLabel, formatPricePlain } from "@workspace/lib";
import { after } from "next/server";
import { isMarketplaceRequest } from "@/lib/marketplace/marketplace-host.server";
import { buildOrderPagePath, verifyOrderAccess } from "@/lib/order-access-token";
import { getUser } from "./auth";
import { getServiceClient } from "@workspace/db/supabase/service";
import { cartHasDigitalProduct, cartIsDigitalOnly, DIGITAL_NO_COD_ERROR, STOREFRONT_ONLY_METHODS } from "@workspace/lib/payments/store-methods";
import { parseCheckoutContact } from "@workspace/lib/shipping/checkout-address";
import { saveContactAddressRow } from "@workspace/lib/shipping/contact-address/server";
import { checkoutCountries } from "@workspace/lib/shipping/store-quote";
import { EGYPT, getPlace } from "@workspace/lib/places";
import { orderStatusJobs } from "@workspace/lib/orders/follow-ups";
import { parseWalletPartialPaymentMethod } from "@workspace/lib/orders/payment";
import {
  PAYMENT_PROOF_BUCKET,
  PAYMENT_PROOF_MAX_BYTES,
  buildPaymentProofPath,
  sniffPaymentProofType,
} from "@workspace/lib/orders/payment-proof";
import { revalidateCartCheckout } from "@/lib/revalidate-cart-checkout";
import { isDepositPending } from "@workspace/lib/orders/cod-deposit";
import { markDepositReported, notifyDeposit } from "@workspace/lib/orders/cod-deposit/server";
import { clearPendingCouponCode } from "@/lib/affiliate-coupon-cookie";
import { resolveOrderFulfillment, type PickupInput } from "@/lib/order-fulfillment.server";
import { getStorefrontCheckout, getStorefrontMinOrder, getStorefrontOrderCountries } from "@/lib/storefront-checkout-form.server";
import { checkOrderCountry } from "@workspace/lib/stores/order-countries";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import { getOrderEmailField, resolveOrderNotificationEmail } from "@workspace/lib/orders/notification-email/server";
import { checkCheckoutAnswers, type CheckoutAnswer } from "@workspace/lib/orders/checkout-answers";
import { fieldMode } from "@workspace/lib/stores/checkout-form";
import type { DeliveryMethod, OrderPickup } from "@workspace/lib/stores/fulfillment-options";
import { isStoreOrderAllowed, recordStoreOrder, storeOrderRateKeys } from "@/lib/order-rate-limit.server";
import type { OrderRateKeys } from "@/lib/order-rate-limit.lib";
import { activeMinOrderPiastres, checkMinOrder, itemsSubtotalPiastres, piastresToEgpText } from "@workspace/lib/stores/min-order";
import { CAMPAIGN_COOKIE, decodeCampaignCookie } from "@workspace/lib/campaigns/utm";
import { AFFILIATE_COOKIE, decodeAffiliateCookie } from "@workspace/lib/store-affiliates";

/** placeOrderFromCart's store-shipping refusals → checkout message keys. */
const STORE_SHIPPING_ERRORS: Record<string, "notDeliveredHere" | "egyptOnly" | "zoneNoCod" | "orderNotAccepted" | "paymentNotInCurrency" | "bundleUnavailable"> = {
  // A bundle (0188, F-07f) with no items, a trashed item or one of another store.
  bundleUnavailable: "bundleUnavailable",
  storeShippingNotCovered: "notDeliveredHere",
  storePaymentNotInCurrency: "paymentNotInCurrency",
  storeShippingOutsideEgypt: "egyptOnly",
  storeShippingNoCod: "zoneNoCod",
  // A phone the seller blocked (ROADMAP.md F-02): neutral, never "you are blocked".
  storeCustomerBlocked: "orderNotAccepted",
};

/** Internal control-flow signal: a concurrent request already transitioned this order (cancel idempotency guard). */
class OrderAlreadyTransitionedError extends Error {}

/** A supplier has the order (F-99), so only the store can still stop it. */
class OrderAtSupplierError extends Error {}

/**
 * Formats a number to a string with 2 decimal places for database storage.
 */
function formatDecimal(value: number): string {
  return value.toFixed(2);
}

export async function createOrder(data: {
  cartId: string;
  shippingAddressId?: string;
  billingAddressId?: string;
  paymentMethod: string;
  couponCode?: string;
  notes?: string;
  isGift?: boolean;
  giftMessage?: string;
  variantId?: string;
  /** Store websites (F-25, F-194): the extra checkout fields by key; checked against the store's form. */
  checkoutAnswers?: Record<string, string | boolean>;
  /** Store websites (F-194): the customer collects it from the shop, instead of `shippingAddressId`. */
  pickup?: PickupInput;
  /** Optional, for this order's updates (F-64). Only kept where the store offers the field. */
  notificationEmail?: string;
  /** Only digital products (F-108f): who the customer is. The server decides if this cart needs an address. */
  contact?: { fullName: string; phone: string; country?: string };
}) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return { success: false, error: "Unable to get user ID" };
    }


    // The seller took this store's website offline, or it is offline for billing (a
    // seller still not activated when the trial's days are over): it takes no orders.
    // Inside the trial a seller who isn't activated still takes real orders
    // (ROADMAP.md F-84, F-84i).
    if (await isCartStoreOffline(data.cartId)) {
      return { success: false, error: "This store is temporarily unavailable" };
    }

    // The cart's store may no longer show a product added to it (a selected
    // catalog dropped it, D24; after the split, another store's product, F-87c);
    // refuse like an unavailable product. placeOrderFromCart checks it again
    // inside its transaction.
    const [unsold] = await cartProductsOutsideStoreCatalog(data.cartId, undefined, {
      catalogSplit: await isSwitchOn("stores_catalog_split"),
    });
    if (unsold) {
      return { success: false, error: `Product is no longer available: ${unsold}` };
    }

    // Storefront: only the store's enabled methods (checked again with the
    // order total inside placeOrderFromCart).
    const storefrontPayments = await getStorefrontCheckoutPayments();

    // WE Pay and Orange Cash are paid to a seller's own wallet, so only a
    // store website offers them; the marketplace has no account for them.
    const transferMethod = parseWalletPartialPaymentMethod(data.paymentMethod) ?? data.paymentMethod;
    if (!storefrontPayments && (STOREFRONT_ONLY_METHODS as readonly string[]).includes(transferMethod)) {
      return { success: false, error: "This payment method is not available" };
    }

    // Card: on a storefront only through the seller's own gateway (F-39,
    // checked in placeOrderFromCart); on the marketplace, Tallaby's switch.
    if (
      data.paymentMethod === "online_payment" &&
      (storefrontPayments
        ? !storefrontPayments.gateway
        : !(ONLINE_CARD_PAYMENT_ENABLED && isOnlineCardPaymentEnabled()))
    ) {
      return { success: false, error: "Online card payment is unavailable" };
    }

    // Digital products (F-108f), read from the cart itself: a cart with nothing to
    // ship takes a name and phone, and no address the browser sends.
    const productTypes = await db.query.cartItems.findMany({
      where: and(
        eq(cartItems.cartId, data.cartId),
        eq(cartItems.savedForLater, false),
        sql`EXISTS (SELECT 1 FROM carts c WHERE c.id = ${data.cartId} AND c.user_id = ${userId})`,
      ),
      columns: { id: true },
      with: { product: { columns: { productType: true } } },
    });
    const hasDigitalProduct = cartHasDigitalProduct(productTypes);
    let contact: { fullName: string; phone: string; country: string } | null = null;
    if (cartIsDigitalOnly(productTypes)) {
      const scope = await getCartScope();
      const shipping = scope ? await getStorefrontShippingContext(scope.storeId) : null;
      const countries = shipping ? checkoutCountries(shipping.currency, shipping.zones) : null;
      const sent = data.contact?.country;
      const code = countries ? (sent && countries.options.includes(sent) ? sent : countries.default) : EGYPT;
      const anyPhone = (scope ? await getStorefrontCheckout() : null)?.addressRules.anyPhone;
      const parsed = parseCheckoutContact({ fullName: data.contact?.fullName, phone: data.contact?.phone }, { anyPhone }, code);
      if (!parsed.ok) {
        const t = await getTranslations("checkout.simpleForm.errors");
        const phoneError = anyPhone ? "phoneAnyCountry" : code === EGYPT ? "phone" : code === "SA" ? "phoneSaudi" : "phoneInternational";
        return { success: false, error: t(parsed.errors[0] === "fullName" ? "fullName" : phoneError) };
      }
      contact = { ...parsed.value, country: getPlace(code)?.nameEn ?? "Egypt" };
    }

    // Store websites: the store's checkout form (ROADMAP.md F-25a, F-194).
    // Hidden fields are dropped, required ones enforced, and the answers kept
    // on the order. Without saved settings the notes pass through unchanged.
    let notes = data.notes;
    let checkoutAnswers: CheckoutAnswer[] = [];
    // Store websites: delivered, or collected from the shop (F-194).
    let deliveryMethod: DeliveryMethod = "delivery";
    let shippingAddressId = data.shippingAddressId;
    let pickup: OrderPickup | null = null;
    let notificationEmail: string | null = null;
    // Store websites: the language of the order's WhatsApp messages (F-127), as the shopper saw the checkout.
    let messageLocale: "ar" | "en" | null = null;
    // Store websites: orders per IP, phone and user (ROADMAP.md F-02e).
    let orderRateKeys: OrderRateKeys | null = null;
    if (storefrontPayments) {
      const rateScope = await getCartScope();
      if (rateScope) {
        orderRateKeys = await storeOrderRateKeys({
          storeId: rateScope.storeId,
          userId,
          shippingAddressId: contact ? undefined : data.shippingAddressId,
          phone: contact?.phone ?? data.pickup?.phone,
        });
        if (!(await isStoreOrderAllowed(orderRateKeys))) {
          const t = await getTranslations("checkout");
          return { success: false, error: t("tooManyOrders") };
        }
      }

      // Store websites: orders from the store's own countries only, when the seller turned it on
      // (ROADMAP.md F-115 A5). The country comes from the request; unknown = allowed.
      const orderCountries = await getStorefrontOrderCountries();
      if (orderCountries) {
        const check = checkOrderCountry({ enabled: true }, getClientCountry(await headers()), orderCountries.countries);
        if (!check.ok) {
          const t = await getTranslations("checkout");
          return { success: false, error: t("countryNotAccepted") };
        }
      }

      // Store websites: the store's minimum order (ROADMAP.md F-13b). The
      // items subtotal of this user's cart, before shipping and coupons, in
      // piastres; validation only, no price changes.
      const minOrder = await getStorefrontMinOrder();
      if (activeMinOrderPiastres(minOrder) != null) {
        const lines = await db
          .select({ price: cartItems.price, quantity: cartItems.quantity })
          .from(cartItems)
          .innerJoin(carts, eq(carts.id, cartItems.cartId))
          .where(and(eq(carts.id, data.cartId), eq(carts.userId, userId), eq(cartItems.savedForLater, false)));
        const minCheck = checkMinOrder(minOrder, itemsSubtotalPiastres(lines));
        if (!minCheck.ok) {
          const t = await getTranslations("checkout");
          if (rateScope && rateScope.currency !== "EGP") {
            const label = currencyDefaultLabel(rateScope.currency);
            const locale = await getLocale();
            return {
              success: false,
              error: t("minOrderNotReachedIn", {
                minimum: formatPricePlain(minCheck.minimumPiastres / 100, locale, label),
                missing: formatPricePlain(minCheck.shortPiastres / 100, locale, label),
              }),
            };
          }
          return {
            success: false,
            error: t("minOrderNotReached", {
              minimum: piastresToEgpText(minCheck.minimumPiastres),
              missing: piastresToEgpText(minCheck.shortPiastres),
            }),
          };
        }
      }

      const checkout = await getStorefrontCheckout();
      if (checkout) {
        const checked = checkCheckoutAnswers(checkout.form, { values: data.checkoutAnswers, notes: data.notes });
        if (!checked.ok) {
          const t = await getTranslations("storeCheckoutForm");
          return { success: false, error: t(`errors.${checked.error}`) };
        }
        notes = checked.notes;
        checkoutAnswers = checked.answers;

        // The store comes from the host and the user from the session. A digital
        // product's file goes to this email, so that cart always needs one (F-108f).
        const emailMode = fieldMode(checkout.form, "email");
        if (hasDigitalProduct || emailMode !== "hidden") {
          const t = await getTranslations("checkout.simpleForm.errors");
          const email = await resolveOrderNotificationEmail(userId, checkout.storeId, data.notificationEmail, { required: hasDigitalProduct });
          if (!email.ok) return { success: false, error: t(hasDigitalProduct ? "emailForFile" : "email") };
          // A customer with a real account email already has one, and isn't asked.
          if (emailMode === "required" && !email.email && (await getOrderEmailField(userId, checkout.storeId)).show) {
            return { success: false, error: t("emailRequired") };
          }
          notificationEmail = email.email;
        }

        const fulfillment = await resolveOrderFulfillment({
          checkout,
          userId,
          cartId: data.cartId,
          shippingAddressId: data.shippingAddressId,
          pickup: data.pickup,
        });
        if (!fulfillment.ok) {
          const t = await getTranslations("checkout");
          return { success: false, error: t(fulfillment.error) };
        }
        ({ deliveryMethod, shippingAddressId, pickup } = fulfillment);
      }

      // Arabic or English (F-144a): a page in another store language sends its messages in English.
      if (rateScope) messageLocale = await getAppLocale();
    } else if (hasDigitalProduct) {
      // The marketplace asks for an email only where a file goes to it (F-108f).
      const email = await resolveOrderNotificationEmail(userId, null, data.notificationEmail, { required: true });
      if (!email.ok) {
        const t = await getTranslations("checkout.simpleForm.errors");
        return { success: false, error: t("emailForFile") };
      }
      notificationEmail = email.email;
    }

    const orderMetadata = {
      ...(notificationEmail && { notificationEmail }),
      ...(checkoutAnswers.length > 0 && { checkoutAnswers }),
      ...(pickup && { pickup }),
      ...(messageLocale && { whatsapp: { locale: messageLocale } }),
    };

    const contactId = contact ? await saveContactAddressRow(userId, contact) : null;

    const result = await placeOrderFromCart({
      userId,
      cartId: data.cartId,
      shippingAddressId: contactId ?? shippingAddressId,
      billingAddressId: contactId ?? (deliveryMethod === "pickup" ? shippingAddressId : data.billingAddressId),
      deliveryMethod,
      paymentMethod: data.paymentMethod,
      couponCode: data.couponCode,
      notes,
      isGift: data.isGift,
      giftMessage: data.giftMessage,
      orderSource: storefrontPayments ? "storefront" : "website",
      locale: "en",
      storefrontPayments: storefrontPayments ?? undefined,
      // Whose link the shopper last opened on this store (0237, F-199).
      affiliateVisit: storefrontPayments ? decodeAffiliateCookie((await cookies()).get(AFFILIATE_COOKIE)?.value) : null,
      ...(Object.keys(orderMetadata).length > 0 && { orderMetadata }),
    });

    if (!result.success) {
      if (result.error === "minPurchase" && result.minimumPurchase != null) {
        return {
          success: false,
          error: "minPurchase",
          minimumPurchase: result.minimumPurchase,
        };
      }
      // Under a product's minimum (0151): names what to fix, for every product.
      if (result.error === "belowMinOrderQuantity" && result.minOrderShortfalls?.length) {
        const t = await getTranslations("checkout");
        return {
          success: false,
          error: t("minOrderQuantityError", {
            items: result.minOrderShortfalls.map((s) => t("minOrderQuantityErrorItem", { title: s.title, minimum: s.minimum, current: s.current })).join(" · "),
          }),
          minOrderShortfalls: result.minOrderShortfalls,
        };
      }
      // Customer requirements changed since the line was added (F-91): the customer reviews it.
      if (result.error === "customerInputsChanged" && result.customerInputLines?.length) {
        const t = await getTranslations("customerFields.errors");
        return {
          success: false,
          error: t("changedAtCheckout", { items: result.customerInputLines.map((line) => line.title).join("، ") }),
          customerInputLines: result.customerInputLines,
        };
      }
      // A cart with a digital product takes no cash on delivery (F-108b).
      if (result.error === DIGITAL_NO_COD_ERROR) {
        const t = await getTranslations("checkout");
        return { success: false, error: t("digitalNoCod") };
      }
      const shippingKey = STORE_SHIPPING_ERRORS[result.error];
      if (shippingKey) {
        const t = await getTranslations("checkout");
        return { success: false, error: t(shippingKey) };
      }
      return { success: false, error: result.error };
    }

    const { order, orderItems: createdOrderItems, inventoryItems } = result.data;
    await recordStoreOrder(orderRateKeys);

    await applyInvalidation(invalidateProductInventory(inventoryItems), {
      from: "ecommerce",
      mode: "action",
    });

    revalidateCartCheckout();
    await clearPendingCouponCode();

    // Campaign tracking (ROADMAP.md F-26a): the store host's first-touch UTM
    // cookie, re-sanitized, merged into orders.metadata.utm after the order
    // committed. Reporting only; a failure never touches the order.
    if (storefrontPayments && order.storeId) {
      try {
        const touch = decodeCampaignCookie((await cookies()).get(CAMPAIGN_COOKIE)?.value);
        const scope = touch ? await getCartScope() : null;
        if (touch && scope?.storeId === order.storeId) {
          const orderId = order.id;
          const storeId = order.storeId;
          after(async () => {
            try {
              await db
                .update(orders)
                .set({ metadata: sql`coalesce(${orders.metadata}, '{}'::jsonb) || jsonb_build_object('utm', ${JSON.stringify(touch)}::jsonb)` })
                .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)));
            } catch {
              console.error("Order campaign tracking failed");
            }
          });
        }
      } catch {
        console.error("Order campaign tracking failed");
      }
    }

    const metaEventId = order.id;
    // Tallaby CAPI is marketplace-only; storefront orders skip it (PLAN.md P5-05).
    if (await isMarketplaceRequest()) {
      try {
        const { sendMetaCapiEvent } = await import("@/lib/meta/meta.server");
        const { getMetaCapiUserData } = await import("@/lib/meta/meta.user");
        const { toMetaContentIds } = await import("@/lib/meta/meta.product");
        const { DEFAULT_CURRENCY } = await import("@/lib/constants");

        const productIds = createdOrderItems.map((item) => item.productId);
        const numItems = createdOrderItems.reduce(
          (sum, item) => sum + Number(item.quantity || 0),
          0
        );
        const { userData, eventSourceUrl } = await getMetaCapiUserData();

        await sendMetaCapiEvent({
          eventName: "Purchase",
          eventId: metaEventId,
          eventSourceUrl: eventSourceUrl ?? undefined,
          userData,
          customData: {
            content_ids: toMetaContentIds(productIds),
            content_type: "product",
            value: Number(order.totalAmount),
            currency: order.currency || DEFAULT_CURRENCY,
            num_items: numItems,
            order_id: order.id,
          },
        });
      } catch (metaError) {
        console.error("Meta CAPI Purchase failed:", metaError);
      }
    } else {
      // The store's own CAPI (PLAN.md P7-05): only for an order of the store
      // this host serves, only after the visitor accepted tracking on it
      // (D19), and only after the response, so a slow or failing Meta call
      // never touches checkout.
      try {
        const scope = await getCartScope();
        const consent = (await cookies()).get(STORE_TRACKING_CONSENT_COOKIE)?.value;
        if (scope && order.storeId === scope.storeId && hasStoreTrackingConsent(consent)) {
          const purchase = {
            storeId: scope.storeId,
            order: { id: order.id, totalAmount: order.totalAmount, currency: order.currency },
            items: createdOrderItems.map((item) => ({ productId: item.productId, quantity: item.quantity })),
          };
          after(async () => {
            const { sendStorePurchaseEvent } = await import("@/lib/meta/store-meta-capi.server");
            await sendStorePurchaseEvent(purchase);
          });
        }
      } catch {
        console.error("Store Meta CAPI scheduling failed");
      }
    }

    return {
      success: true,
      data: {
        order,
        orderItems: createdOrderItems,
        orderPagePath: buildOrderPagePath(order.id),
        metaEventId,
      },
    };
  } catch (error) {
    console.error("Error creating order:", error);
    return { success: false, error: "Failed to create order" };
  }
}

export async function getOrders(params?: {
  status?: string;
  limit?: number;
  offset?: number;
}) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return { success: false, error: "Authentication required" };
    }

    const conditions = [eq(orders.userId, userId)];

    if (params?.status) {
      conditions.push(eq(orders.status, params.status as any));
    }

    const userOrders = await db.query.orders.findMany({
      where: and(...conditions),
      with: {
        orderItems: {
          with: {
            product: {
              columns: {
                images: true,
              },
              with: {
                productTranslations: {
                  columns: {
                    locale: true,
                    title: true,
                    slug: true,
                    description: true,
                  },
                },
              },
            },
          },
        },
        userAddress_shippingAddressId: true,
      },
      orderBy: [desc(orders.createdAt)],
      limit: params?.limit || 20,
      offset: params?.offset || 0,
    });

    const totalCount = await db
      .select({ count: sql`count(*)` })
      .from(orders)
      .where(and(...conditions));

    const enrichedOrders = await Promise.all(
      userOrders.map(async (order) => {
        const orderItemsWithReviews = await Promise.all(
          order.orderItems.map(async (item) => {
            const productReview = await db.query.reviews.findFirst({
              where: and(
                eq(reviews.orderItemId, item.id),
                eq(reviews.userId, userId),
                eq(reviews.reviewType, "product")
              ),
              columns: { id: true },
            });

            const translations = item.product?.productTranslations ?? [];
            const enTranslation =
              translations.find((t) => t.locale === "en") ?? translations[0];

            return {
              ...item,
              sellerId: item.sellerId,
              hasReview: !!productReview,
              reviewId: productReview?.id ?? null,
              product: {
                title: enTranslation?.title ?? item.productName,
                slug: enTranslation?.slug ?? "",
                images: (item.product?.images as string[] | null) ?? null,
                description: richTextToPlainText(enTranslation?.description) || null,
              },
            };
          })
        );

        const sellerIds = [
          ...new Set(orderItemsWithReviews.map((item) => item.sellerId)),
        ];
        const storeSellers = await Promise.all(
          sellerIds.map(async (sellerId) => {
            const storeReview = await db.query.reviews.findFirst({
              where: and(
                eq(reviews.orderId, order.id),
                eq(reviews.sellerId, sellerId),
                eq(reviews.userId, userId),
                eq(reviews.reviewType, "store")
              ),
              columns: { id: true },
            });
            return {
              sellerId,
              hasStoreReview: !!storeReview,
            };
          })
        );

        return {
          ...order,
          orderItems: orderItemsWithReviews,
          storeSellers,
        };
      })
    );

    return {
      success: true,
      data: enrichedOrders,
      totalCount: Number(totalCount[0]?.count),
    };
  } catch (error) {
    console.error("Error fetching orders:", error);
    return { success: false, error: "Failed to fetch orders" };
  }
}

export async function getOrder(orderId: string) {
  try {
    const user = await getUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    const order = await db.query.orders.findFirst({
      where: and(eq(orders.id, orderId), eq(orders.userId, user.user.id)),
      with: {
        orderItems: {
          with: {
            product: true,
            seller: {
              columns: {
                displayName: true,
                slug: true,
              },
            },
            reviews: {
              where: eq(reviews.userId, user.user.id),
            },
          },
        },
        userAddress_shippingAddressId: true,
        userAddress_billingAddressId: true,
        payments: true,
        shipments: {
          with: {
            deliveries: {
              orderBy: [desc(deliveries.createdAt)],
              limit: 1,
            },
          },
        },
        returns: {
          with: {
            returnItems: true,
            refunds: true,
          },
        },
      },
    });

    if (!order) {
      return { success: false, error: "Order not found" };
    }

    return { success: true, data: order };
  } catch (error) {
    console.error("Error fetching order:", error);
    return { success: false, error: "Failed to fetch order" };
  }
}

const MANUAL_PAYMENT_METHODS = ["instapay", "vodafone_cash", "e_cash", "we_pay", "orange_cash"] as const;
/** A customer can replace the payment screenshot this many times per order. */
const MAX_PAYMENT_PROOF_UPLOADS = 5;

/**
 * "I've sent the payment" for a manual-transfer order, optionally with a
 * screenshot of the transfer (`proof`, ROADMAP.md F-21p). The shopper is the
 * order's owner (signed in or the guest cookie that placed it) or holds its
 * signed access link (`accessToken`). The file's type is read from its bytes
 * and it goes to the private bucket through the service role; the seller sees
 * it on the order in the dashboard. Payload: FormData { orderId, accessToken?, proof?, purpose?, method? }.
 *
 * `purpose=deposit` (ROADMAP.md F-21): the deposit of a COD order, sent with
 * `method`, one of the seller transfers snapshotted on the order. The deposit
 * moves to `reported` and the seller's bell rings; the seller confirms it.
 */
export async function reportManualPaymentSent(formData: FormData) {
  try {
    const orderId = String(formData.get("orderId") ?? "");
    const accessToken = formData.get("accessToken");
    const proof = formData.get("proof");
    const hasAccessLink = typeof accessToken === "string" && accessToken ? verifyOrderAccess(orderId, accessToken) : false;
    const userId = hasAccessLink ? null : await getCurrentUserId();
    if (!hasAccessLink && !userId) {
      return { success: false, error: "Authentication required" };
    }

    const order = await db.query.orders.findFirst({
      where: hasAccessLink ? eq(orders.id, orderId) : and(eq(orders.id, orderId), eq(orders.userId, userId!)),
    });

    if (!order) {
      return { success: false, error: "Order not found" };
    }

    const metadata = (order.metadata as Record<string, unknown> | null) ?? {};
    const forDeposit = formData.get("purpose") === "deposit";
    const depositMethod = String(formData.get("method") ?? "");
    if (forDeposit) {
      const snapshot = (metadata.deposit as { transfers?: { method?: unknown }[] } | undefined)?.transfers ?? [];
      if (
        order.paymentMethod !== "cash_on_delivery" ||
        !isDepositPending(order.depositStatus) ||
        !snapshot.some((transfer) => transfer?.method === depositMethod)
      ) {
        return { success: false, error: "Order is not waiting for a deposit" };
      }
    } else if (
      !MANUAL_PAYMENT_METHODS.includes(
        order.paymentMethod as (typeof MANUAL_PAYMENT_METHODS)[number]
      )
    ) {
      return { success: false, error: "Order is not a manual-transfer payment" };
    }
    const now = new Date().toISOString();
    let paymentProof: { path: string; uploadedAt: string } | null = null;

    if (proof instanceof File && proof.size > 0) {
      const t = await getTranslations("checkout.transfer.proof");
      if (
        order.status === "cancelled" ||
        order.paymentStatus === "paid" ||
        order.paymentStatus === "collected" ||
        (forDeposit && order.depositStatus === "paid")
      ) {
        return { success: false, error: t("closed") };
      }
      const uploads = Number(metadata.paymentProofUploads ?? 0);
      if (uploads >= MAX_PAYMENT_PROOF_UPLOADS) {
        return { success: false, error: t("tooMany") };
      }
      if (proof.size > PAYMENT_PROOF_MAX_BYTES) {
        return { success: false, error: t("tooLarge") };
      }
      const bytes = new Uint8Array(await proof.arrayBuffer());
      const type = sniffPaymentProofType(bytes);
      if (!type) {
        return { success: false, error: t("notImage") };
      }
      const path = buildPaymentProofPath(order.id, crypto.randomUUID(), type);
      const { error: uploadError } = await getServiceClient()
        .storage.from(PAYMENT_PROOF_BUCKET)
        .upload(path, bytes, { contentType: type, upsert: false });
      if (uploadError) {
        console.error("[payment-proof] upload failed", uploadError.message);
        return { success: false, error: t("uploadFailed") };
      }
      paymentProof = { path, uploadedAt: now };
    }

    await db
      .update(orders)
      .set({
        metadata: {
          ...metadata,
          paymentSelfReported: true,
          paymentSelfReportedAt: now,
          ...(forDeposit && { depositMethod }),
          ...(paymentProof && {
            paymentProof,
            paymentProofUploads: Number(metadata.paymentProofUploads ?? 0) + 1,
          }),
        },
        updatedAt: now,
      })
      .where(eq(orders.id, order.id));

    if (forDeposit) {
      // Awaiting → reported once; a new screenshot after the seller said "not received" moves it again.
      const moved = await markDepositReported(order.id);
      if (moved || paymentProof) {
        const orderId = order.id;
        after(() => notifyDeposit(orderId, "deposit_reported"));
      }
    }

    return {
      success: true,
      data: { orderPagePath: buildOrderPagePath(order.id) },
    };
  } catch (error) {
    console.error("Error reporting manual payment:", error);
    return { success: false, error: "Failed to update order" };
  }
}

const CANCELLABLE_STATUSES = ["pending", "payment_processing", "confirmed"] as const;

/**
 * Cancels an order that has not shipped yet. The shopper is its owner
 * (signed in, or the guest cookie that placed it), or holds the signed
 * access link of the order page (guest checkout, order emails).
 */
export async function cancelOrder(orderId: string, reason?: string, accessToken?: string) {
  try {
    const hasAccessLink = accessToken ? verifyOrderAccess(orderId, accessToken) : false;
    const userId = hasAccessLink ? null : await getCurrentUserId();
    if (!hasAccessLink && !userId) {
      return { success: false, error: "Authentication required" };
    }

    const order = await db.query.orders.findFirst({
      where: userId ? and(eq(orders.id, orderId), eq(orders.userId, userId)) : eq(orders.id, orderId),
    });

    if (!order) {
      return { success: false, error: "Order not found" };
    }

    if (
      !CANCELLABLE_STATUSES.includes(
        order.status as (typeof CANCELLABLE_STATUSES)[number]
      )
    ) {
      return {
        success: false,
        error: "Order cannot be cancelled at this stage",
      };
    }

    const items = await db.query.orderItems.findMany({
      where: eq(orderItems.orderId, orderId),
      with: {
        product: {
          columns: { categoryId: true, brandId: true },
        },
      },
    });

    let updatedOrder: typeof orders.$inferSelect | undefined;
    let stockResults: Awaited<ReturnType<typeof restoreStock>> = [];
    let walletRefundAmount = 0;
    let messagesSaved = false;

    try {
      await db.transaction(async (tx) => {
        const [row] = await tx
          .update(orders)
          .set({
            status: "cancelled",
            cancelledAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            notes: reason || order.notes,
          })
          .where(
            and(eq(orders.id, orderId), inArray(orders.status, [...CANCELLABLE_STATUSES]))
          )
          .returning();

        if (!row) {
          throw new OrderAlreadyTransitionedError();
        }
        if (await isAtSupplier(tx, orderId)) throw new OrderAtSupplierError();
        updatedOrder = row;

        await tx
          .update(orderItems)
          .set({
            status: "cancelled",
            cancelledAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })
          .where(eq(orderItems.orderId, orderId));

        // A bundle line (0188, F-07f) puts back the items of its snapshot.
        const stockLines: StockLine[] = orderStockLinesOf(items);
        // A test order never took stock (F-76), so nothing goes back.
        if (orderMovesStock(order)) {
          stockResults = await restoreStock(tx, stockLines, { reason: "cancel", orderId, actorId: userId ?? order.userId });
        }

        await cancelPendingAffiliateCommission(tx, orderId);

        const orderPaymentDebit =
          await tx.query.userWalletTransactions.findFirst({
            where: and(
              eq(
                userWalletTransactions.referenceType,
                WALLET_REFERENCE_TYPES.order,
              ),
              eq(userWalletTransactions.referenceId, orderId),
              eq(userWalletTransactions.type, "order_payment"),
              eq(userWalletTransactions.status, "completed"),
            ),
            columns: {
              id: true,
              walletId: true,
              userId: true,
              amount: true,
            },
          });

        // A customer wallet is EGP only: an order in another currency never pays with it
        // (place-order refuses that), so it never refunds to it.
        if (orderPaymentDebit && (order.currency || "EGP") === "EGP") {
          const refundAmount = Math.abs(Number(orderPaymentDebit.amount));
          if (refundAmount > 0) {
            try {
              await postWalletTransaction(tx, {
                walletId: orderPaymentDebit.walletId,
                userId: orderPaymentDebit.userId,
                type: "refund",
                amount: formatDecimal(refundAmount),
                direction: "credit",
                referenceType: WALLET_REFERENCE_TYPES.order,
                referenceId: orderId,
                description: `Refund for cancelled order`,
              });
              walletRefundAmount = refundAmount;
            } catch (err) {
              if (!(err instanceof DuplicateWalletTransactionError)) {
                throw err;
              }
            }

            await tx
              .update(payments)
              .set({
                status: "refunded",
                updatedAt: new Date().toISOString(),
              })
              .where(
                and(
                  eq(payments.orderId, orderId),
                  eq(payments.method, "wallet"),
                  eq(payments.status, "paid"),
                ),
              );
          }
        }

        const ref = { orderId, storeId: order.storeId ?? null };
        messagesSaved = await enqueueOutbox(tx, [
          ...orderStatusJobs(ref, { email: "cancelled", cancelledBy: "customer" }),
          ...(walletRefundAmount > 0
            ? [{ kind: "refund-email" as const, refId: orderId, storeId: ref.storeId, payload: { method: "wallet" as const, amount: walletRefundAmount } }]
            : []),
        ]);
      });
    } catch (err) {
      if (err instanceof OrderAlreadyTransitionedError) {
        return {
          success: false,
          error: "Order was already updated by another request",
        };
      }
      if (err instanceof OrderAtSupplierError) {
        const t = await getTranslations("orders");
        return { success: false, error: t("cancelOrderBeingPrepared") };
      }
      throw err;
    }

    const inventoryItems = stockResults.flatMap((r) => {
      const source = stockResultSource(items, r.id);
      if (!source) return [];
      const item = source.line;
      return [
        {
          snapshot: {
            id: source.productId,
            sellerId: item.sellerId,
            // The order's store, for its product tag (F-87c).
            storeId: order.storeId ?? null,
            // A bundle item's own category and brand aren't loaded: its product and store tags cover it.
            categoryId: source.bundleItem ? null : (item.product?.categoryId ?? null),
            brandId: source.bundleItem ? null : (item.product?.brandId ?? null),
          },
          stockBoundaryCrossed: r.stockBoundaryCrossed,
        },
      ];
    });
    await applyInvalidation(invalidateProductInventory(inventoryItems), {
      from: "ecommerce",
      mode: "action",
    });

    // Cancellation mail to the customer and sellers, plus the wallet refund
    // receipt, after the response (best-effort; the backend sends each once),
    // unless they were saved with the change (0219).
    if (!messagesSaved) after(async () => {
      await sendOrderEventEmail(orderId, "cancelled", "customer");
      if (walletRefundAmount > 0) {
        await sendRefundIssuedEmail({ orderId, method: "wallet", amount: walletRefundAmount });
      }
    });

    return { success: true, data: updatedOrder };
  } catch (error) {
    console.error("Error cancelling order:", error);
    return { success: false, error: "Failed to cancel order" };
  }
}

export async function trackOrder(orderNumber: string) {
  try {
    const order = await db.query.orders.findFirst({
      where: eq(orders.orderNumber, orderNumber),
      columns: {
        id: true,
        orderNumber: true,
        status: true,
        createdAt: true,
        shippedAt: true,
        deliveredAt: true,
      },
      with: {
        shipments: {
          columns: {
            trackingNumber: true,
            carrier: true,
            status: true,
            estimatedDeliveryDate: true,
          },
        },
      },
    });

    if (!order) {
      return { success: false, error: "Order not found" };
    }

    return { success: true, data: order };
  } catch (error) {
    console.error("Error tracking order:", error);
    return { success: false, error: "Failed to track order" };
  }
}

export async function reorderItems(orderId: string) {
  try {
    const user = await getUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    const order = await db.query.orders.findFirst({
      where: and(eq(orders.id, orderId), eq(orders.userId, user.user.id)),
      with: {
        orderItems: true,
      },
    });

    if (!order) {
      return { success: false, error: "Order not found" };
    }

    const { addToCart } = await import("./cart");

    let addedCount = 0;
    for (const item of order.orderItems) {
      // What the shopper filled for this product (F-91) goes with it; addToCart checks it again.
      const inputs = parseCustomerInputsSnapshot(item.customerInputs);
      const result = await addToCart({
        productId: item.productId,
        quantity: item.quantity,
        variantId: item.variantId || undefined,
        ...(inputs && { customerInputs: customerInputValuesOf(inputs) }),
      });

      if (result.success) {
        addedCount++;
      }
    }

    return {
      success: true,
      message: `${addedCount} items added to cart`,
    };
  } catch (error) {
    console.error("Error reordering items:", error);
    return { success: false, error: "Failed to reorder items" };
  }
}
