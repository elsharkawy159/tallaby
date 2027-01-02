"use server";

import { revalidatePath } from "next/cache";
import { logServerError } from "@workspace/db/log";
import {
  IDENTITY_ADMIN_ERROR_MESSAGES as MESSAGES,
  openIdentityPhotos,
  rejectIdentityCheck,
  verifyIdentityCheck,
  type IdentityAdminError,
} from "@workspace/lib/identity/server";
import type { IdentitySource } from "@workspace/lib/identity";
import { sendTallabyPayKycRejectedEmail } from "@workspace/lib/orders";
import { adminActorId, type AdminActionResult } from "../_lib/saas-admin.server";

/**
 * Admin › ID checks (F-217). Each action needs `canManageUsers`; the lib checks
 * the admin again, refuses their own account and writes the audit log.
 */

type Failed = { success: false; error: string; /** Other accounts with this number: the admin is asked once more. */ others?: number };
type LibFailed = { success: false; error: IdentityAdminError; others?: number };

async function act<T, R>(label: string, call: (actorId: string) => Promise<{ success: true; data: T } | LibFailed>, done: (data: T) => R): Promise<R | Failed> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return { success: false, error: MESSAGES.not_admin };
  try {
    const result = await call(actorId);
    if (!result.success) {
      if (result.error === "changed" || result.error === "not_found") revalidatePath("/identity-checks");
      return { success: false, error: MESSAGES[result.error], ...(result.others && { others: result.others }) };
    }
    return done(result.data);
  } catch (error) {
    logServerError("identity", `${label} failed`, { actorId }, error);
    return { success: false, error: MESSAGES.generic };
  }
}

/** Links that work for a minute. Every opening is logged. */
export async function openPhotosAction(input: { checkId: string }) {
  return act("open photos", (actorId) => openIdentityPhotos(actorId, input), (photos) => ({ success: true as const, photos }));
}

type Seen = { checkId: string; submittedAt: string };

export async function verifyIdentityAction(input: Seen & { idNumber?: string; sameIdOk: boolean }) {
  return act(
    "verify",
    (actorId) => verifyIdentityCheck(actorId, input),
    () => {
      revalidatePath("/identity-checks");
      return { success: true as const, message: "ID verified" };
    },
  );
}

export async function rejectIdentityAction(input: Seen & { status: "submitted" | "verified"; reason: string }): Promise<AdminActionResult> {
  let rejected: { userId: string; source: IdentitySource } | undefined;
  const result = await act(
    "reject",
    (actorId) => rejectIdentityCheck(actorId, input),
    (data) => {
      rejected = data;
      revalidatePath("/identity-checks");
      return { success: true as const, message: input.status === "verified" ? "ID check revoked" : "ID rejected" };
    },
  );
  // Partners and Talent mail their own bells. After the commit, and best effort.
  if (rejected?.source === "tallaby_pay") {
    const { userId } = rejected;
    await sendTallabyPayKycRejectedEmail(userId).catch((error) => logServerError("identity", "rejection email failed", { userId }, error));
  }
  return result;
}
