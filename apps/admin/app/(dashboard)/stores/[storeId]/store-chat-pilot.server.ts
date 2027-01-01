"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { applyInvalidation, invalidateStoreIntegrations } from "@workspace/cache";
import { setStoreChatPilot } from "@workspace/chat-agent/admin";
import { logServerError } from "@workspace/db/log";
import { ADMIN_DEFAULT_REASON } from "@workspace/lib/admin";
import { adminActorId, type AdminActionResult } from "../../_lib/saas-admin.server";

const inputSchema = z.object({ storeId: z.guid(), pilot: z.boolean() });

/**
 * Tallaby Chat's pilot list (ROADMAP.md F-206b). `setStoreChatPilot` checks the
 * admin again in the database, finds the store's seller there and writes the
 * audit row. The store's integrations cache is cleared, so its chat button
 * comes or goes at once.
 */
export async function setStoreChatPilotAction(input: unknown): Promise<AdminActionResult> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return { success: false, error: "Only admins can do this." };
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "This store no longer exists." };
  const { storeId, pilot } = parsed.data;
  try {
    const result = await setStoreChatPilot(actorId, { storeId, pilot, reason: ADMIN_DEFAULT_REASON });
    if (!result.success) return { success: false, error: result.error === "not_admin" ? "Only admins can do this." : "This store no longer exists." };
    await applyInvalidation(invalidateStoreIntegrations(result.scope.accountId, storeId), { from: "admin", mode: "action" });
    revalidatePath(`/stores/${storeId}`);
    return { success: true, message: pilot ? "Added to the Tallaby Chat pilot and logged." : "Removed from the Tallaby Chat pilot and logged." };
  } catch (error) {
    logServerError("admin", "store chat pilot change failed", { storeId }, error);
    return { success: false, error: "Something went wrong. Try again." };
  }
}
