import { checkOpenChatPayments } from "@workspace/chat-agent/billing";
import { logServerError } from "@workspace/db/log";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { sendChatAccountEmails } from "./emails/chat-account-email";

/** What chat.tallaby.com needs done by itself (ROADMAP.md F-206f): payments whose callback was lost, then the emails that are due. */
export async function runOutsideChat(): Promise<void> {
  try {
    if (!(await isSwitchOn("tallaby_chat_external"))) return;
    await checkOpenChatPayments();
    await sendChatAccountEmails();
  } catch (error) {
    logServerError("store-chat", "outside chat run failed", {}, error);
  }
}
