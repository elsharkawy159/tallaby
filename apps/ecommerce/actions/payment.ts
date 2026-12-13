"use server";

import { getAppLocale } from "@/lib/request-locale.server";
import { and, db, eq, orders } from "@workspace/db";
import { getPaymentProvider } from "@workspace/lib/payments";
import { readOrderGateway } from "@workspace/lib/payments/store-gateways";
import { createStoreGatewayCheckout } from "@workspace/lib/payments/store-gateways/server";
import { getCurrentUserId } from "@/lib/get-current-user-id";
import { getRequestSiteUrl } from "@/lib/storefront.server";
import { createKashierCheckoutUrl } from "./kashier";
import { createPaymobCheckoutUrl, getPaymobPaymentOrder } from "./paymob";

/**
 * Provider-agnostic entry points for the checkout payment step. The active
 * gateway is chosen by PAYMENT_PROVIDER; callers never name a provider.
 *
 * `presentation` tells the page how to show the returned URL: Paymob's unified
 * checkout is embedded, Kashier's hosted session takes over the browser.
 *
 * A storefront order placed with the seller's own gateway (ROADMAP.md F-39,
 * `orders.metadata.paymentGateway`) is paid on that gateway instead, never on
 * Tallaby's.
 */
export async function getPaymentOrder(orderId: string) {
  // Order loading is identical for every provider.
  return getPaymobPaymentOrder(orderId);
}

export async function createPaymentCheckoutUrl(orderId: string) {
  const userId = await getCurrentUserId();
  if (userId) {
    const order = await db.query.orders.findFirst({
      where: and(eq(orders.id, orderId), eq(orders.userId, userId)),
      columns: { metadata: true },
    });
    if (order && readOrderGateway(order.metadata)) {
      const result = await createStoreGatewayCheckout({
        orderId,
        userId,
        siteUrl: await getRequestSiteUrl(),
        // The payment page's language: Arabic or English (F-144a).
        locale: await getAppLocale(),
      });
      return result.success
        ? {
            success: true as const,
            error: undefined,
            data: { checkoutUrl: result.data.checkoutUrl, orderId, presentation: "redirect" as const },
          }
        : { success: false as const, error: "Failed to initialize payment" };
    }
  }

  if (getPaymentProvider() === "kashier") {
    const result = await createKashierCheckoutUrl(orderId);
    return result.success
      ? {
          ...result,
          data: { ...result.data, presentation: "redirect" as const },
        }
      : result;
  }

  const result = await createPaymobCheckoutUrl(orderId);
  return result.success
    ? { ...result, data: { ...result.data, presentation: "iframe" as const } }
    : result;
}

/**
 * Pay a COD order's deposit (ROADMAP.md F-21) by card on the seller's own
 * gateway snapshotted at checkout. The order must be the caller's; the lib
 * checks the deposit is still unpaid and the gateway still the store's, and
 * charges the deposit amount only. The webhook marks it paid.
 */
export async function createDepositCheckoutUrl(orderId: string) {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false as const, error: "Unauthorized" };
  const result = await createStoreGatewayCheckout({
    orderId: String(orderId),
    userId,
    siteUrl: await getRequestSiteUrl(),
    locale: await getAppLocale(),
    purpose: "deposit",
  });
  return result.success
    ? { success: true as const, data: { checkoutUrl: result.data.checkoutUrl } }
    : { success: false as const, error: result.error };
}
