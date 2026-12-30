"use server";

import { markWhatsappPromptSeen } from "@workspace/lib/partners/server";
import { ownAction, type OwnActionError } from "@/lib/own-action.server";

/** The partner answered the group invitation, whatever they chose: it never opens by itself again. */
export async function answerWhatsappPrompt(): Promise<{ error: OwnActionError | null }> {
  return ownAction(
    "whatsapp prompt",
    async (partnerId) => {
      await markWhatsappPromptSeen(partnerId);
      return { error: null };
    },
    { whenSuspended: "allow" },
  );
}
