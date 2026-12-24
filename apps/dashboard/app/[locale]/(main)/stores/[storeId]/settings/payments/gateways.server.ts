"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import {
  connectStoreGateway,
  disableTallabyPay,
  disconnectStoreGateway,
  enableTallabyPay,
  setTallabyPayFeePayer,
  type StoreGatewayOverview,
} from "@workspace/lib/payments/store-gateways/server";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import type { GatewayErrorKey, GatewayResult } from "./gateways.dto";

/**
 * Store settings › Payment methods › Online card payments (ROADMAP.md F-39).
 * The seller's gateway keys go from the form to the gateway (to verify them)
 * and then into AES-256-GCM; nothing sent back contains them. Never log the
 * input. storeId is explicit and re-checked with requireStore.
 */

/** Connecting calls the gateway with whatever is pasted: 5 a minute per store stops key-guessing through us. */
const connectLimiter = createRateLimiter({ limit: 5, windowMs: 60_000 });
const disconnectLimiter = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });
const tallabyPayLimiter = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });

const ERRORS: Record<string, GatewayErrorKey> = {
  invalid_secret_key: "invalidSecretKey",
  invalid_public_key: "invalidPublicKey",
  mode_mismatch: "modeMismatch",
  invalid_integration_id: "invalidIntegrationId",
  invalid_hmac_secret: "invalidHmacSecret",
  invalid_merchant_id: "invalidMerchantId",
  invalid_api_key: "invalidApiKey",
  invalid_mode: "invalidMode",
  keys_rejected: "keysRejected",
  gateway_unreachable: "gatewayUnreachable",
  other_gateway_connected: "otherGatewayConnected",
  webhooks_not_configured: "webhooksNotConfigured",
  not_available: "notAvailable",
  unsupported: "notAvailable",
  no_credentials: "notAvailable",
  not_live: "tallabyPayNotLive",
  plan_required: "tallabyPayPlanRequired",
  terms_required: "termsRequired",
  currency_not_supported: "currencyNotSupported",
  store_read_only: "readOnly",
  not_found: "notFound",
  not_connected: "notAvailable",
  invalid_fee_payer: "generic",
};

export type GatewayForm = Record<string, string>;

export async function connectGateway(
  storeId: string,
  provider: string,
  input: GatewayForm,
): Promise<GatewayResult<StoreGatewayOverview>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!connectLimiter.check(`gateway-connect:${store.id}`)) return { success: false, error: "rateLimited" };

    // Only the fields a gateway form has, as strings; validated in @workspace/lib.
    const clean: Record<string, string> = {};
    for (const key of ["secretKey", "publicKey", "hmacSecret", "cardIntegrationId", "walletIntegrationId", "merchantId", "paymentApiKey", "apiKey", "mode"]) {
      const value = input?.[key];
      if (typeof value === "string") clean[key] = value.slice(0, 600);
    }

    const result = await connectStoreGateway(seller.sellerId, seller.userId, store.id, String(provider), clean);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    revalidateDashboardPath(`/stores/${store.id}/settings/payments`);
    revalidateDashboardPath(`/stores/${store.id}/apps/${provider}`);
    revalidateDashboardPath(`/stores/${store.id}/apps/${provider}/settings`);
    // Website footers show the gateway's card logos (cached storefront profile).
    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    return { success: true, data: result.data };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    // The name only: an error object could carry the submitted keys.
    console.error("[store-gateways] connect failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

/** Tallaby Pay's App Center slug (`tallaby-pay`), for revalidation. */
const TALLABY_PAY_APP_PATH = "apps/tallaby-pay";

async function afterTallabyPayChange(storeId: string, subdomain: string) {
  revalidateDashboardPath(`/stores/${storeId}/settings/payments`);
  revalidateDashboardPath(`/stores/${storeId}/${TALLABY_PAY_APP_PATH}`);
  revalidateDashboardPath(`/stores/${storeId}/${TALLABY_PAY_APP_PATH}/settings`);
  // Website footers show the gateway's card logos (cached storefront profile).
  await applyInvalidation(invalidateStorefront([subdomain]), { from: "dashboard", mode: "action" });
}

/**
 * Tallaby Pay › Turn on (ROADMAP.md F-100b): no keys, only the seller's yes to
 * the terms. Ownership, EGP, the launch switch and one-gateway-per-store are
 * all checked in @workspace/lib, under the store row lock.
 */
export async function turnOnTallabyPay(storeId: string, termsAccepted: boolean): Promise<GatewayResult<StoreGatewayOverview>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!tallabyPayLimiter.check(`tallaby-pay:${store.id}`)) return { success: false, error: "rateLimited" };
    const result = await enableTallabyPay(seller.sellerId, seller.userId, store.id, { termsAccepted: termsAccepted === true });
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    await afterTallabyPayChange(store.id, store.subdomain);
    return { success: true, data: result.data };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    console.error("[store-gateways] tallaby pay turn on failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

/** Tallaby Pay › Turn off: checkout stops offering it; orders already paid still reach the earnings. */
export async function turnOffTallabyPay(storeId: string): Promise<GatewayResult<null>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!tallabyPayLimiter.check(`tallaby-pay:${store.id}`)) return { success: false, error: "rateLimited" };
    const result = await disableTallabyPay(seller.sellerId, seller.userId, store.id);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    await afterTallabyPayChange(store.id, store.subdomain);
    return { success: true, data: null };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    console.error("[store-gateways] tallaby pay turn off failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

/**
 * Tallaby Pay › Who pays the fee (ROADMAP.md F-100j): `seller` or `customer`.
 * Only the value is sent; ownership and the connected row are checked in
 * @workspace/lib. Applies to the next order placed.
 */
export async function chooseTallabyPayFeePayer(
  storeId: string,
  feePayer: string,
): Promise<GatewayResult<{ feePayer: "seller" | "customer" }>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!tallabyPayLimiter.check(`tallaby-pay:${store.id}`)) return { success: false, error: "rateLimited" };
    const result = await setTallabyPayFeePayer(seller.sellerId, seller.userId, store.id, feePayer);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    revalidateDashboardPath(`/stores/${store.id}/settings/payments`);
    revalidateDashboardPath(`/stores/${store.id}/${TALLABY_PAY_APP_PATH}/settings`);
    return { success: true, data: result.data };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    console.error("[store-gateways] tallaby pay fee payer failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

export async function disconnectGateway(storeId: string, provider: string): Promise<GatewayResult<null>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!disconnectLimiter.check(`gateway-disconnect:${store.id}`)) return { success: false, error: "rateLimited" };
    const result = await disconnectStoreGateway(seller.sellerId, seller.userId, store.id, String(provider));
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    revalidateDashboardPath(`/stores/${store.id}/settings/payments`);
    revalidateDashboardPath(`/stores/${store.id}/apps/${provider}`);
    revalidateDashboardPath(`/stores/${store.id}/apps/${provider}/settings`);
    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    return { success: true, data: null };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    console.error("[store-gateways] disconnect failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}
