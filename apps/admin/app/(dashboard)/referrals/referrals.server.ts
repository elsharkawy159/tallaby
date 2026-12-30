"use server";

import { revalidatePath } from "next/cache";
import { logServerError } from "@workspace/db/log";
import {
  REFERRAL_ADMIN_ERROR_MESSAGES,
  markReferralPayoutPaid,
  rejectPartnerIdentity,
  rejectReferralPayout,
  relockReferrer,
  reverseReferralCommission,
  reverseReferralCommissions,
  setPartnerStatus,
  verifyPartnerIdentity,
  type ReferralAdminError,
} from "@workspace/lib/admin/server";
import { adminActorId, type AdminActionResult } from "../_lib/saas-admin.server";

/**
 * Admin › Partners actions (F-37, F-202a). Each needs the same permission as
 * store top-ups (canManageUsers), is checked again in its transaction and is
 * audited in the lib.
 */

/** Someone else got there first: what the admin sees is old. */
const STALE: ReferralAdminError[] = ["already_reviewed", "changed", "not_found", "no_login"];

const fail = (code: ReferralAdminError | "generic"): AdminActionResult => ({
  success: false,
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

export async function setPartnerStatusAction(input: { partnerId: string; status: "active" | "suspended"; reason: string }) {
  return act("status", (actorId) => setPartnerStatus(actorId, input), input.status === "active" ? "Partner reopened" : "Partner suspended");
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
