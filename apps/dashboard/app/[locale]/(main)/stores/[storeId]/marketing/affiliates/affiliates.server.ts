"use server";

import { z } from "zod";
import { logServerError } from "@workspace/db/log";
import { effectivePlanId } from "@workspace/lib/billing";
import { hasFeature } from "@workspace/lib/plans";
import type { StaffPermission } from "@workspace/lib/staff";
import { affiliateInputSchema } from "@workspace/lib/store-affiliates";
import {
  addStoreAffiliate,
  type AffiliateStoreRef,
  deleteStoreAffiliate,
  getStoreAffiliateActivity,
  markAffiliatePaid,
  undoAffiliatePayout,
  updateStoreAffiliate,
} from "@workspace/lib/store-affiliates/server";
import { isAccessError, loadSeller } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import type { AffiliateActivityResult, AffiliateError, AffiliateResult } from "./affiliates.dto";

/**
 * Marketing › Affiliates (0237, ROADMAP.md F-199). The store and the person's permission are checked
 * on every call; the currency and what is owed come from the server. Marking as paid is a note: no
 * wallet moves.
 */

const limiter = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });
const idSchema = z.uuid();
const isId = (value: unknown): value is string => idSchema.safeParse(value).success;

const fail = (error: AffiliateError) => ({ success: false as const, error });

async function change(
  storeId: string,
  permission: StaffPermission,
  run: (ref: AffiliateStoreRef, actorUserId: string) => Promise<AffiliateError | null>,
): Promise<AffiliateResult> {
  try {
    const { actor, seller, store } = await requireStoreOrStaff(String(storeId), permission, { forWrite: true });
    if (!limiter.check(`store-affiliates:${seller.sellerId}`)) return fail("rateLimited");
    const error = await run({ sellerId: seller.sellerId, storeId: store.id }, actor.userId);
    if (error) return fail(error);
    revalidateDashboardPath(`/stores/${store.id}/marketing/affiliates`);
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    logServerError("affiliates", "change failed", { storeId: String(storeId) }, error);
    return fail("generic");
  }
}

const currencyOf = async ({ sellerId, storeId }: AffiliateStoreRef) => (await loadStoreMoney(sellerId))[storeId]?.currency ?? "EGP";

/** Adds an affiliate (paid plans), or changes the one with `id`. */
export async function saveAffiliateAction(storeId: string, id: string | null, input: unknown): Promise<AffiliateResult> {
  return change(storeId, id === null ? "marketing.add" : "marketing.edit", async (ref) => {
    const parsed = affiliateInputSchema.safeParse(input);
    // The schema's messages are error keys.
    if (!parsed.success) return (parsed.error.issues[0]?.message ?? "generic") as AffiliateError;
    if (id !== null) return isId(id) ? updateStoreAffiliate(ref, id, parsed.data, await currencyOf(ref)) : "notFound";
    const account = await loadSeller(ref.sellerId);
    if (!account || !hasFeature(effectivePlanId(account), "affiliates")) return "needsPlan";
    return addStoreAffiliate(ref, parsed.data, await currencyOf(ref));
  });
}

export async function deleteAffiliateAction(storeId: string, id: string): Promise<AffiliateResult> {
  return change(storeId, "marketing.delete", async (ref) => (isId(id) ? deleteStoreAffiliate(ref, id) : "notFound"));
}

/** `piastres` is the amount on the seller's screen; a different amount owed now saves nothing. */
export async function markAffiliatePaidAction(storeId: string, id: string, currency: string, piastres: number): Promise<AffiliateResult> {
  return change(storeId, "marketing.edit", async (ref, actorUserId) =>
    isId(id) ? markAffiliatePaid(ref, id, { currency: String(currency), piastres: Number(piastres), actorUserId }) : "notFound",
  );
}

export async function undoAffiliatePayoutAction(storeId: string, id: string, payoutId: string): Promise<AffiliateResult> {
  return change(storeId, "marketing.edit", async (ref) => (isId(id) && isId(payoutId) && (await undoAffiliatePayout(ref, id, payoutId)) ? null : "notFound"));
}

/** An affiliate's newest orders and payments, read when their details open. */
export async function loadAffiliateActivityAction(storeId: string, id: string): Promise<AffiliateActivityResult> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "marketing.view");
    const activity = isId(id) ? await getStoreAffiliateActivity({ sellerId: seller.sellerId, storeId: store.id }, id) : null;
    return activity ? { success: true, activity } : fail("notFound");
  } catch (error) {
    if (isAccessError(error)) return fail("notFound");
    logServerError("affiliates", "activity failed", { storeId: String(storeId) }, error);
    return fail("generic");
  }
}
