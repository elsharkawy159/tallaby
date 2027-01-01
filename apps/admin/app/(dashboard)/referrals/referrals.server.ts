"use server";

import { revalidatePath } from "next/cache";
import { logServerError } from "@workspace/db/log";
import {
  REFERRAL_ADMIN_ERROR_MESSAGES,
  markReferralPayoutPaid,
  previewPartnerReopening,
  previewPartnerTerms,
  rejectPartnerIdentity,
  rejectReferralPayout,
  relockReferrer,
  reverseReferralCommission,
  reverseReferralCommissions,
  setPartnerStatus,
  setPartnerTerms,
  verifyPartnerIdentity,
  type BothRewarded,
  type ReferralAdminError,
  type TermsPreview,
} from "@workspace/lib/admin/server";
import type { TermsAppliesTo } from "@workspace/lib/partners";
import { adminActorId, type AdminActionResult } from "../_lib/saas-admin.server";

/**
 * Admin › Partners actions (F-37, F-202a). Each needs the same permission as
 * store top-ups (canManageUsers), is checked again in its transaction and is
 * audited in the lib.
 */

/** Someone else got there first: what the admin sees is old. */
const STALE: ReferralAdminError[] = ["already_reviewed", "changed", "not_found", "no_login", "closed", "no_change", "already_saved", "reward_both"];

const fail = (code: ReferralAdminError | "generic") => ({
  success: false as const,
  error: REFERRAL_ADMIN_ERROR_MESSAGES[code] ?? REFERRAL_ADMIN_ERROR_MESSAGES.generic,
});

type LibResult = { success: true } | { success: false; error: ReferralAdminError };

async function act(label: string, call: (actorId: string) => Promise<LibResult>, message: string): Promise<AdminActionResult> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return fail("not_admin");
  try {
    const result = await call(actorId);
    if (!result.success) {
      if (STALE.includes(result.error)) revalidatePath("/referrals", "layout");
      return fail(result.error);
    }
    revalidatePath("/referrals", "layout");
    return { success: true, message };
  } catch (error) {
    logServerError("admin", `referrals ${label} failed`, {}, error);
    return fail("generic");
  }
}

export async function markReferralPayoutPaidAction(input: { payoutId: string; reference: string }) {
  return act("mark paid", (actorId) => markReferralPayoutPaid(actorId, input), "Marked as paid");
}

export async function rejectReferralPayoutAction(input: { payoutId: string; reason: string }) {
  return act("reject payout", (actorId) => rejectReferralPayout(actorId, input), "Request rejected");
}

export async function verifyPartnerIdentityAction(input: { partnerId: string; submittedAt: string }) {
  return act("verify ID", (actorId) => verifyPartnerIdentity(actorId, input), "ID verified");
}

export async function rejectPartnerIdentityAction(input: { partnerId: string; submittedAt: string; reason: string }) {
  return act("reject ID", (actorId) => rejectPartnerIdentity(actorId, input), "ID rejected");
}

export async function setPartnerStatusAction(input: { partnerId: string; status: "active" | "suspended"; reason: string; rewardBoth?: string | null }) {
  return act("status", (actorId) => setPartnerStatus(actorId, input), input.status === "active" ? "Partner reopened" : "Partner suspended");
}

type Preview<T> = { success: true; preview: T } | { success: false; error: string };

/** What a save would do. Saves nothing. */
async function look<T>(label: string, call: (actorId: string) => Promise<{ success: true; data: T } | { success: false; error: ReferralAdminError }>): Promise<Preview<T>> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return fail("not_admin");
  try {
    const result = await call(actorId);
    return result.success ? { success: true, preview: result.data } : fail(result.error);
  } catch (error) {
    logServerError("admin", `referrals ${label} failed`, {}, error);
    return fail("generic");
  }
}

/** Which merchants of a closed partner also count for an employee. */
export async function previewPartnerReopeningAction(input: { partnerId: string }): Promise<Preview<BothRewarded>> {
  return look("preview reopening", (actorId) => previewPartnerReopening(actorId, input));
}

/** Numbers as typed: the lib checks them. */
type TermsInput = { partnerId: string; percent: number | null; months: number | null; appliesTo: TermsAppliesTo };

/** Which current merchants a change of terms touches. */
export async function previewPartnerTermsAction(input: TermsInput): Promise<Preview<TermsPreview>> {
  return look("preview terms", (actorId) => previewPartnerTerms(actorId, input));
}

export async function setPartnerTermsAction(input: TermsInput & { id: string; note: string; rewardBoth: string | null }) {
  return act("terms", (actorId) => setPartnerTerms(actorId, input), "Commission changed");
}

export async function reverseReferralCommissionsAction(input: { merchantAccountId: string; reason: string }) {
  return act("reverse", (actorId) => reverseReferralCommissions(actorId, input), "Commissions reversed");
}

export async function reverseReferralCommissionAction(input: { commissionId: string; reason: string }) {
  return act("reverse one", (actorId) => reverseReferralCommission(actorId, input), "Commission reversed");
}

export async function relockReferrerAction(input: { sellerId: string; reason: string }) {
  return act("relock", (actorId) => relockReferrer(actorId, input), "Withdrawals locked again");
}
