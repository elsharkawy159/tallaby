"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { closeOutsideAccount, endOutsidePlan, setOutsideChatSwitch, type OutsideAdminResult } from "@workspace/chat-agent/admin/outside";
import { logServerError } from "@workspace/db/log";
import { adminActorId, type AdminActionResult } from "../_lib/saas-admin.server";

/** Admin › Tallaby Chat actions. The package checks the admin again and logs each one. */

const ERRORS: Record<Extract<OutsideAdminResult, { success: false }>["error"], string> = {
  not_admin: "You don't have permission to do this.",
  not_found: "This account no longer exists. Refresh the page.",
  no_plan: "This account has no plan running. Refresh the page.",
};
const GENERIC = "Something went wrong. Try again.";
const inputSchema = z.object({ accountId: z.guid(), reason: z.string().trim().min(3).max(500) });

async function run(label: string, message: string, action: (adminId: string) => Promise<OutsideAdminResult>): Promise<AdminActionResult> {
  const adminId = await adminActorId("canManageUsers");
  if (!adminId) return { success: false, error: ERRORS.not_admin };
  try {
    const result = await action(adminId);
    if (!result.success) return { success: false, error: ERRORS[result.error] };
    revalidatePath("/chat-accounts");
    return { success: true, message };
  } catch (error) {
    logServerError("admin", `${label} failed`, {}, error);
    return { success: false, error: GENERIC };
  }
}

export async function closeChatAccountAction(input: unknown): Promise<AdminActionResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Write a reason of 3 letters or more." };
  return run("closing a chat account", "The account is closed.", (adminId) => closeOutsideAccount(adminId, parsed.data));
}

export async function endChatPlanAction(input: unknown): Promise<AdminActionResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Write a reason of 3 letters or more." };
  return run("ending a chat plan", "The plan has ended.", (adminId) => endOutsidePlan(adminId, parsed.data));
}

export async function setOutsideChatAction(on: unknown): Promise<AdminActionResult> {
  if (typeof on !== "boolean") return { success: false, error: GENERIC };
  return run("outside chat switch", on ? "Opened. It can take 30 seconds." : "Closed. It can take 30 seconds.", (adminId) => setOutsideChatSwitch(adminId, on));
}
