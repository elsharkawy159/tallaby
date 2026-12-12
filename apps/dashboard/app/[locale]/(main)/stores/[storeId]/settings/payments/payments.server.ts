"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import type { StorePayments } from "@workspace/lib/payments/store-methods";
import { getStorefrontGateway } from "@workspace/lib/payments/store-gateways/server";
import { setStoreCodDeposit, setStoreDefaultPaymentMethod, updateStorePaymentMethod } from "@workspace/lib/stores/server";
import type { CodDepositSetting } from "@workspace/lib/orders/cod-deposit";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import type { StorePaymentsErrorKey, StorePaymentsResult } from "./payments.dto";

/**
 * Store settings › Payment methods (PLAN.md §8.6, P3-07). storeId is explicit
 * and re-checked with requireStore; the change is validated, applied and
 * audited (masked) in @workspace/lib/stores/server. Never log the details.
 */

const saveLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

const ERRORS: Record<string, StorePaymentsErrorKey> = {
  invalid_details: "invalidDetails",
  invalid_input: "invalidDetails",
  last_method: "lastMethod",
  not_available: "notAvailable",
  store_read_only: "readOnly",
  not_found: "notFound",
  invalid_percent: "invalidDetails",
  invalid_amount: "invalidDetails",
  invalid_rules: "depositInvalidRules",
  cod_off: "depositCodOff",
  no_payment_method: "depositNoMethod",
};

export async function saveStorePaymentMethod(
  storeId: string,
  method: string,
  change: { enabled: boolean; details?: unknown; fee?: number; maxOrder?: number | null; note?: string },
): Promise<StorePaymentsResult<StorePayments>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!saveLimiter.check(`payments:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const result = await updateStorePaymentMethod(seller.sellerId, seller.userId, store.id, String(method), {
      enabled: change?.enabled === true,
      ...(change?.details !== undefined && { details: change.details }),
      ...(typeof change?.fee === "number" && { fee: change.fee }),
      ...((typeof change?.maxOrder === "number" || change?.maxOrder === null) && { maxOrder: change.maxOrder }),
      ...(typeof change?.note === "string" && { note: change.note }),
    });
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    revalidateDashboardPath(`/stores/${store.id}/settings/payments`);
    // Website footers list the store's payment methods (cached storefront profile).
    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    return { success: true, data: result.data };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-payments] save failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}

/** The method storefront checkout selects first; null clears it. */
export async function saveDefaultPaymentMethod(storeId: string, method: string | null): Promise<StorePaymentsResult<StorePayments>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!saveLimiter.check(`payments:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    // The gateway is read on the server, for this seller's store only.
    const gateway = await getStorefrontGateway(store.id, seller.sellerId);
    const result = await setStoreDefaultPaymentMethod(
      seller.sellerId,
      seller.userId,
      store.id,
      typeof method === "string" ? method : null,
      gateway,
    );
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    revalidateDashboardPath(`/stores/${store.id}/settings/payments`);
    return { success: true, data: result.data };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-payments] default save failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

/**
 * Cash on delivery › Deposit (ROADMAP.md F-21): the percent a COD order pays
 * first and where and from what total it is asked, or null to turn it off.
 * The setting is validated in @workspace/lib (never trusted from the client).
 * The store is explicit and re-checked; the gateway is read on the server for
 * this seller's store only.
 */
export async function saveCodDeposit(storeId: string, setting: CodDepositSetting | null): Promise<StorePaymentsResult<CodDepositSetting | null>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!saveLimiter.check(`payments:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const gateway = await getStorefrontGateway(store.id, seller.sellerId);
    const result = await setStoreCodDeposit(
      seller.sellerId,
      seller.userId,
      store.id,
      setting ?? null,
      gateway,
    );
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    revalidateDashboardPath(`/stores/${store.id}/settings/payments`);
    return { success: true, data: result.data };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-payments] deposit save failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}
