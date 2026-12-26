"use server";

import { revalidatePath } from "next/cache";
import { isAiChoice } from "@workspace/ai/choice";
import { logServerError } from "@workspace/db/log";
import { setAiSwitches } from "@workspace/lib/admin/ai-choice/server";
import { adminActorId, type AdminActionResult } from "../_lib/saas-admin.server";
import { AI_CHOICE_LABELS } from "./ai-usage.lib";

const NOT_ALLOWED = "You don't have permission to do this.";

/** Changes the AI for every seller. The lib re-checks the admin and logs it. */
export async function setAiChoiceAction(choice: unknown): Promise<AdminActionResult> {
  const adminId = await adminActorId("canManageSettings");
  if (!adminId) return { success: false, error: NOT_ALLOWED };
  if (!isAiChoice(choice)) return { success: false, error: "Pick one of the listed AIs." };
  try {
    const result = await setAiSwitches(adminId, { ai_claude: choice !== "gemini", ai_claude_sonnet: choice === "claude_sonnet" });
    if (!result.success) return { success: false, error: NOT_ALLOWED };
    revalidatePath("/ai-usage");
    return { success: true, message: `${AI_CHOICE_LABELS[choice]} answers sellers within 30 seconds` };
  } catch (error) {
    logServerError("admin", "AI choice change failed", { choice }, error);
    return { success: false, error: "Something went wrong. Try again." };
  }
}
