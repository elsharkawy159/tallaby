"use server";

import { noEmit } from "@workspace/agent/site";
import { getAiCreditStatus } from "@workspace/lib/billing/credits";
import { getBillingState } from "@workspace/lib/billing/server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import {
  actionIdSchema,
  editWithAiUploadsInputSchema,
  type EditWithAiConfirmView,
  type EditWithAiInput,
  type EditWithAiResult,
  type EditWithAiTurnView,
  type EditWithAiUpload,
  type EditWithAiUploadsInput,
} from "./edit-with-ai.dto";
import { agentErrorKey, editWithAiContext, editWithAiRuntime, pendingActionOf } from "./edit-with-ai-agent.server";
import { signEditWithAiFileLink, signEditWithAiUploads } from "./edit-with-ai-files.server";
import { access, canUseSkill, fail, runEditWithAiSurface, switchOn } from "./edit-with-ai-turn.server";

/**
 * "Edit with AI" (owner request 2026-11-26): the chat of the website editor's
 * AI layout. The turn itself is `runEditWithAiSurface` (`edit-with-ai-turn.server.ts`,
 * its doc has the order of checks and the cost rules); this file keeps the
 * attachment uploads, the from-file import link and confirm / cancel of the
 * cards a turn proposed. Logs ids and counts only.
 */

// Bursts per instance; the daily cap is the real, cross-instance limit.
const actionLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });


/** The seller's AI credits now, read after the turn's claim or refund settled. Never cached; null while billing is off or when the read fails. */
async function creditsLeft(sellerId: string, billingLive: boolean): Promise<number | null> {
  if (!billingLive) return null;
  return getAiCreditStatus(sellerId)
    .then((status) => status.total)
    .catch(() => null);
}

// ---------------------------------------------------------------------------
// Uploads
// ---------------------------------------------------------------------------

/**
 * Signed uploads for the turn's attachments: photos into the store's media
 * library, products files into the private files bucket. The paths are made
 * here for the session's seller and store; the browser can't choose them.
 */
export async function createEditWithAiUploads(storeId: string, input: EditWithAiUploadsInput): Promise<EditWithAiResult<EditWithAiUpload[]>> {
  const who = await access(storeId);
  if (typeof who === "string") return fail(who);
  try {
    if (!(await switchOn())) return fail("notFound");
    if (!actionLimiter.check(`edit-ai-upload:${who.sellerId}`)) return fail("rateLimited");
    const parsed = editWithAiUploadsInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    // Products files only feed the products import.
    if (parsed.data.files.some((file) => file.kind === "file") && !canUseSkill(who, "products")) return fail("uploadUnavailable");
    const signed = await signEditWithAiUploads(who.sellerId, who.storeId, parsed.data.files);
    if (!signed.ok) return fail(signed.error === "unavailable" ? "uploadUnavailable" : "attachmentInvalid");
    return { success: true, data: signed.uploads };
  } catch {
    console.error("[edit-with-ai] uploads failed", { storeId: who.storeId });
    return fail("generic");
  }
}

/** The from-file import's bridge: a short-lived link to the seller's own attached products file. */
export async function editWithAiImportFile(storeId: string, fileRef: string): Promise<EditWithAiResult<{ url: string; name: string; type: string }>> {
  const who = await access(storeId);
  if (typeof who === "string") return fail(who);
  if (!canUseSkill(who, "products")) return fail("notFound");
  try {
    if (!(await switchOn())) return fail("notFound");
    if (!actionLimiter.check(`edit-ai-file:${who.sellerId}`)) return fail("rateLimited");
    const link = await signEditWithAiFileLink(who.sellerId, who.storeId, String(fileRef ?? ""));
    return link ? { success: true, data: link } : fail("notFound");
  } catch {
    console.error("[edit-with-ai] file link failed", { storeId: who.storeId });
    return fail("generic");
  }
}

// ---------------------------------------------------------------------------
// Confirm and cancel (the agent core's pending actions)
// ---------------------------------------------------------------------------

/** Runs one proposed store change the seller confirmed. Free (F-136): the message that proposed it was charged; the runtime doesn't charge writes. */
export async function confirmEditWithAiAction(storeId: string, actionId: string): Promise<EditWithAiResult<EditWithAiConfirmView>> {
  const who = await access(storeId);
  if (typeof who === "string") return fail(who);
  try {
    if (!(await switchOn())) return fail("notFound");
    if (!actionLimiter.check(`edit-ai-confirm:${who.sellerId}`)) return fail("rateLimited");
    if (!actionIdSchema.safeParse(actionId).success) return fail("invalidInput");
    // The card's own skill decides the permission: a staff member can't confirm a change their role couldn't ask for.
    const pending = await pendingActionOf({ sellerId: who.sellerId, storeId: who.storeId }, actionId);
    if (!pending || !canUseSkill(who, pending.skill)) return fail("notFound");
    const ctx = editWithAiContext({ sellerId: who.sellerId, storeId: who.storeId, userId: who.userId, locale: "ar", publishProducts: pending.publishes });
    const done = await editWithAiRuntime(who.sellerId, who.storeId).confirmAction(ctx, actionId);
    console.info("[edit-with-ai] confirmed", { storeId: who.storeId, tool: done.tool, credits: done.creditsCharged, replayed: done.replayed });
    const billing = await getBillingState().catch(() => null);
    return { success: true, data: { tool: done.tool, result: done.result, creditsUsed: done.creditsCharged, creditsRemaining: await creditsLeft(who.sellerId, billing?.billingLive === true) } };
  } catch (error) {
    const key = agentErrorKey(error);
    console.error("[edit-with-ai] confirm failed", { storeId: who.storeId, error: key });
    return fail(key);
  }
}

export async function cancelEditWithAiAction(storeId: string, actionId: string): Promise<EditWithAiResult<null>> {
  const who = await access(storeId);
  if (typeof who === "string") return fail(who);
  try {
    if (!(await switchOn())) return fail("notFound");
    if (!actionLimiter.check(`edit-ai-cancel:${who.sellerId}`)) return fail("rateLimited");
    if (!actionIdSchema.safeParse(actionId).success) return fail("invalidInput");
    const pending = await pendingActionOf({ sellerId: who.sellerId, storeId: who.storeId }, actionId);
    if (!pending || !canUseSkill(who, pending.skill)) return fail("notFound");
    const ctx = editWithAiContext({ sellerId: who.sellerId, storeId: who.storeId, userId: who.userId, locale: "ar", publishProducts: false });
    await editWithAiRuntime(who.sellerId, who.storeId).cancelAction(ctx, actionId);
    return { success: true, data: null };
  } catch (error) {
    return fail(agentErrorKey(error));
  }
}

// ---------------------------------------------------------------------------
// The turn
// ---------------------------------------------------------------------------

export async function editWithAiTurn(storeId: string, input: EditWithAiInput): Promise<EditWithAiResult<EditWithAiTurnView>> {
  return runEditWithAiSurface(storeId, input, noEmit);
}
