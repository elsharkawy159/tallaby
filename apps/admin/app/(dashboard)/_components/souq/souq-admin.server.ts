"use server";

import { revalidatePath } from "next/cache";
import { applyInvalidation, souqTags } from "@workspace/cache";
import { logServerError } from "@workspace/db/log";
import {
  setSouqProductHiddenByAdmin,
  setSouqStoreHiddenByAdmin,
  type SouqAdminWriteResult,
} from "@workspace/lib/souq/admin/server";
import { adminActorId, type AdminActionResult } from "@/app/(dashboard)/_lib/saas-admin.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { SOUQ_ADMIN_ERRORS } from "./souq-admin.lib";

/**
 * Admin › Tallaby Souq (docs/plans/souq-marketplace.md §8, ROADMAP.md F-118h):
 * hide or unhide a product or a whole store. Admin / super_admin only; the lib
 * re-checks the actor in the database, reads the seller and store from the
 * database, and writes admin_audit_log in the same transaction. A change
 * purges the public Souq catalog (`souq:catalog`, broadcast to the other apps).
 */

const limiter = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });

async function finish(result: SouqAdminWriteResult, message: string, paths: string[]): Promise<AdminActionResult> {
  if (!result.ok) return { success: false, error: SOUQ_ADMIN_ERRORS[result.error] };
  if (result.changed) {
    // A committed change is never reported as failed because a cache step broke.
    try {
      await applyInvalidation({ tags: [souqTags.catalog()], paths: [] }, { from: "admin", mode: "action" });
      for (const path of paths) revalidatePath(path);
    } catch (error) {
      logServerError("admin", "souq cache purge failed", { storeId: result.storeId }, error);
    }
  }
  return { success: true, message: result.changed ? message : "Nothing changed: it was already like that." };
}

export async function setSouqProductHiddenAction(input: unknown): Promise<AdminActionResult> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return { success: false, error: SOUQ_ADMIN_ERRORS.not_admin };
  if (!limiter.check(`admin-souq:${actorId}`)) return { success: false, error: SOUQ_ADMIN_ERRORS.rate_limited };
  const value = (input ?? {}) as { productId?: unknown; hidden?: unknown };
  const productId = typeof value.productId === "string" ? value.productId : "";
  const hidden = value.hidden === true;
  try {
    const result = await setSouqProductHiddenByAdmin({ actorId, productId, hidden: value.hidden as boolean /* the lib refuses a non-boolean */ });
    return finish(
      result,
      hidden ? "Hidden from Tallaby Souq and logged. The seller can't show it again." : "Shown on Tallaby Souq again and logged.",
      [`/products/${productId}`, ...(result.ok ? [`/stores/${result.storeId}`] : [])],
    );
  } catch (error) {
    logServerError("admin", "souq product hide failed", { productId }, error);
    return { success: false, error: SOUQ_ADMIN_ERRORS.generic };
  }
}

export async function setSouqStoreHiddenAction(input: unknown): Promise<AdminActionResult> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return { success: false, error: SOUQ_ADMIN_ERRORS.not_admin };
  if (!limiter.check(`admin-souq:${actorId}`)) return { success: false, error: SOUQ_ADMIN_ERRORS.rate_limited };
  const value = (input ?? {}) as { storeId?: unknown; hidden?: unknown; reason?: unknown };
  const storeId = typeof value.storeId === "string" ? value.storeId : "";
  const hidden = value.hidden === true;
  try {
    const result = await setSouqStoreHiddenByAdmin({
      actorId,
      storeId,
      hidden: value.hidden as boolean /* the lib refuses a non-boolean */,
      reason: typeof value.reason === "string" ? value.reason : null,
    });
    return finish(
      result,
      hidden ? "Store hidden from Tallaby Souq and logged." : "Store shown on Tallaby Souq again and logged.",
      [`/stores/${storeId}`],
    );
  } catch (error) {
    logServerError("admin", "souq store hide failed", { storeId }, error);
    return { success: false, error: SOUQ_ADMIN_ERRORS.generic };
  }
}
