"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { signIdentityUploads, submitIdentityCheck } from "@workspace/lib/identity/server";
import { cancelTallabyPayPayout, requestTallabyPayPayout } from "@workspace/lib/tallaby-pay/server";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import type { CancelWithdrawalResult, KycError, RequestWithdrawalResult, SignKycPhotosResult, SubmitKycResult } from "./earnings.dto";

/**
 * Store › Tallaby Pay earnings actions (ROADMAP.md F-100e; design §7, §10).
 * The seller comes from the session and the store is checked against it
 * (rule 5); the client sends only the store id from the route, the form and a
 * payout id, all re-checked in the lib. An admin pays the request by hand
 * (Admin › Tallaby Pay). Earnings are never cached (rule 8): only
 * revalidatePath. The page itself is F-100f.
 */

const withdrawLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });
const kycLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });
const kycPhotoLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

function accessError(error: unknown): { success: false; error: "readOnly" | "notFound" | "suspended" } | null {
  if (!isAccessError(error)) return null;
  if (error.code === "store_read_only") return { success: false, error: "readOnly" };
  if (error.code === "not_found") return { success: false, error: "notFound" };
  return { success: false, error: "suspended" };
}

const earningsPath = (storeId: string) => `/stores/${storeId}/earnings`;

/** Opens a withdrawal request for the store's available earnings (default: all of it). */
export async function requestTallabyPayWithdrawal(storeId: string, input: unknown): Promise<RequestWithdrawalResult> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true, verifiedSession: true });
    if (!withdrawLimiter.check(`tallaby-pay-withdraw:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const result = await requestTallabyPayPayout({
      sellerId: seller.sellerId,
      storeId: store.id,
      userId: seller.userId,
      input,
    });
    if (!result.success) return { success: false, error: result.error };
    revalidateDashboardPath(earningsPath(store.id));
    return { success: true, payoutId: result.data.payoutId, amount: result.data.amount };
  } catch (error) {
    const denied = accessError(error);
    if (denied) return denied;
    // The name only: the input holds the payout destination.
    console.error("[earnings] withdrawal request failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

/** Cancels the store's open withdrawal request; its amount is available again. */
export async function cancelTallabyPayWithdrawal(storeId: string, payoutId: string): Promise<CancelWithdrawalResult> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true, verifiedSession: true });
    if (!withdrawLimiter.check(`tallaby-pay-withdraw:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const result = await cancelTallabyPayPayout({
      sellerId: seller.sellerId,
      storeId: store.id,
      payoutId: String(payoutId),
      userId: seller.userId,
    });
    if (!result.success) return { success: false, error: result.error };
    revalidateDashboardPath(earningsPath(store.id));
    return { success: true };
  } catch (error) {
    const denied = accessError(error);
    if (denied) return denied;
    console.error("[earnings] withdrawal cancel failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

/** What the service answers, as a key of `tallabyPayEarnings.errors`. */
const KYC_REFUSED = {
  invalid_input: "invalid_input",
  not_allowed: "notFound",
  pending: "kyc_pending",
  verified: "already_verified",
  photo_missing: "upload_failed",
  photo_invalid: "photo_type",
} as const;

/**
 * The account's ID check (owner 2026-11-18: needed before the first
 * withdrawal; photos since F-217). It belongs to the seller account, not a
 * store; `storeId` only picks the page to refresh and is checked like any other.
 * Not `forWrite`: a read-only store doesn't stop the account's check.
 */
async function runKyc<T>(storeId: string, limiter: typeof kycLimiter, work: (sellerId: string, storeId: string) => Promise<T>): Promise<T | { error: KycError }> {
  try {
    const { seller, store } = await requireStore(String(storeId), { verifiedSession: true });
    if (!limiter.check(`tallaby-pay-kyc:${seller.sellerId}`)) return { error: "rateLimited" };
    return await work(seller.sellerId, store.id);
  } catch (error) {
    const denied = accessError(error);
    if (denied) return { error: denied.error };
    // The name only: the input holds the person's name.
    console.error("[earnings] ID check failed", (error as Error)?.name);
    return { error: "generic" };
  }
}

/** Addresses the browser may send the photos of one ID to. */
export async function signKycPhotos(storeId: string, input: unknown): Promise<SignKycPhotosResult> {
  return runKyc<SignKycPhotosResult>(storeId, kycPhotoLimiter, async (sellerId) => {
    const signed = await signIdentityUploads(sellerId, input);
    return signed.success ? { error: null, checkId: signed.checkId, uploads: signed.uploads } : { error: signed.error };
  });
}

export async function submitKyc(storeId: string, input: unknown): Promise<SubmitKycResult> {
  return runKyc<SubmitKycResult>(storeId, kycLimiter, async (sellerId, ownStoreId) => {
    const result = await submitIdentityCheck(sellerId, "tallaby_pay", input);
    if (!result.success) return { error: KYC_REFUSED[result.error] };
    revalidateDashboardPath(earningsPath(ownStoreId));
    return { error: null };
  });
}
