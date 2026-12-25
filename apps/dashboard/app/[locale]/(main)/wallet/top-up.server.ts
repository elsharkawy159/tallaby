"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { db, eq, sellers, users } from "@workspace/db";
import { getServiceClient } from "@workspace/db/supabase/service";
import { CARD_TOP_UPS_ENABLED, TOP_UP_PROOF_BUCKET, isOwnTopUpProofPath } from "@workspace/lib/store-wallet";
import {
  startStoreTopUp,
  submitManualStoreTopUp,
  type StartTopUpError,
  type SubmitManualTopUpError,
} from "@workspace/lib/store-wallet/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { createSharedRateLimiter } from "@workspace/redis";
import { TOP_UP_RETURN_PARAM, safeTopUpReturnPath } from "@/lib/wallet/top-up-return.lib";

/**
 * Store wallet › Top up (PLAN.md §13.4, P6-09). The amount is validated on the
 * server; the wallet is credited only by the signed Kashier or Paymob webhook
 * (apps/backend, P6-10), never from here or the return page.
 */

const topUpLimiter = createSharedRateLimiter({ name: "wallet-top-up", limit: 10, windowMs: 10 * 60_000 });

export type TopUpActionError = StartTopUpError | "rateLimited" | "notAllowed";
export type TopUpActionResult = { success: true; sessionUrl: string } | { success: false; error: TopUpActionError };

/**
 * `returnTo` is the dashboard page the seller came from (F-145g): checked here
 * and only added to the return URL as `from`, for a "Back to where you were"
 * button. It changes nothing that is paid or credited.
 */
export async function startTopUp(amount: string, returnTo?: unknown): Promise<TopUpActionResult> {
  try {
    if (!CARD_TOP_UPS_ENABLED) return { success: false, error: "notAllowed" };
    const seller = await requireSeller({ forWrite: true, verifiedSession: true });
    if (!(await topUpLimiter.consume(`top-up:${seller.sellerId}`)).ok) return { success: false, error: "rateLimited" };

    // Name and phone only fill Paymob's bill and receipt (Kashier ignores them): the account's,
    // else the seller's display name and support phone.
    const [user] = await db
      .select({
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        sellerName: sellers.displayName,
        sellerPhone: sellers.supportPhone,
      })
      .from(users)
      .leftJoin(sellers, eq(sellers.id, seller.sellerId))
      .where(eq(users.id, seller.userId));
    const origin = (await headers()).get("origin");
    const base = (process.env.NEXT_PUBLIC_SITE_URL || origin || "").replace(/\/$/, "");
    const locale = (await getLocale()) === "en" ? "en" : "ar";
    const from = safeTopUpReturnPath(returnTo);
    const back = from ? `?${new URLSearchParams({ [TOP_UP_RETURN_PARAM]: from })}` : "";

    const result = await startStoreTopUp({
      sellerId: seller.sellerId,
      actorId: seller.userId,
      amount: String(amount),
      email: user?.email ?? null,
      fullName: user?.fullName?.trim() || user?.sellerName?.trim() || null,
      phone: user?.phone?.trim() || user?.sellerPhone?.trim() || null,
      // Arabic is the default locale (no prefix); an English seller comes back to the English page.
      returnUrl: `${base}${locale === "en" ? "/en" : ""}/wallet/top-up${back}`,
      locale,
    });
    return result.success ? { success: true, sessionUrl: result.sessionUrl } : result;
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "notAllowed" };
    console.error("[store-top-up] start failed", (error as Error)?.message);
    return { success: false, error: "provider_error" };
  }
}

const manualLimiter = createSharedRateLimiter({ name: "wallet-manual-top-up", limit: 6, windowMs: 10 * 60_000 });

export type ManualTopUpActionError = SubmitManualTopUpError | "rateLimited" | "notAllowed" | "generic";
export type ManualTopUpActionResult = { success: true; amount: string } | { success: false; error: ManualTopUpActionError };

/**
 * Store wallet › Top up by InstaPay transfer (owner request 2026-10-18; back in
 * the seller UI beside Kashier since 2026-11-18). The UI offers InstaPay only;
 * `vodafone_cash` is still accepted here for old clients.
 * The browser has already uploaded the receipt into the seller's own folder of
 * the private bucket; this checks the path and that the file exists, then
 * records a PENDING request. The wallet is credited only when an admin
 * approves it (apps/admin › Store top-ups).
 */
export async function submitManualTopUp(input: {
  method: string;
  amount: string;
  proofPath: string;
  senderPhone?: string;
}): Promise<ManualTopUpActionResult> {
  try {
    const seller = await requireSeller({ forWrite: true, verifiedSession: true });
    if (!(await manualLimiter.consume(`manual-top-up:${seller.sellerId}`)).ok) return { success: false, error: "rateLimited" };
    if (!isOwnTopUpProofPath(seller.sellerId, input?.proofPath)) return { success: false, error: "invalid_proof" };

    // The file must really be there (the upload could have failed or been skipped).
    const { error: missing } = await getServiceClient().storage.from(TOP_UP_PROOF_BUCKET).createSignedUrl(input.proofPath, 60);
    if (missing) return { success: false, error: "invalid_proof" };

    const result = await submitManualStoreTopUp({
      sellerId: seller.sellerId,
      actorId: seller.userId,
      data: {
        method: input.method,
        amount: input.amount,
        proofPath: input.proofPath,
        ...(input.senderPhone?.trim() && { senderPhone: input.senderPhone.trim() }),
      },
    });
    if (!result.success) return result;
    revalidateDashboardPath("/wallet");
    return { success: true, amount: result.amount };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "notAllowed" };
    console.error("[store-top-up] manual submit failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}
