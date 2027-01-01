import { checkOpenChatPayments } from "@workspace/chat-agent/billing";
import { readOutsideSites } from "@workspace/chat-agent/site-job";
import { logServerError } from "@workspace/db/log";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { sendChatAccountEmails } from "./emails/chat-account-email";

const whileOn = (what: string, work: () => Promise<unknown>) => async (): Promise<void> => {
  try {
    if (await isSwitchOn("tallaby_chat_external")) await work();
  } catch (error) {
    logServerError("store-chat", `${what} failed`, {}, error);
  }
};

/** What chat.tallaby.com needs done by itself (ROADMAP.md F-206f): payments whose callback was lost, then the emails that are due. */
export const runOutsideChat = whileOn("outside chat run", async () => {
  await checkOpenChatPayments();
  await sendChatAccountEmails();
});

/** Reading the websites: new ones that take long, and every open one once a day. */
export const runSiteReadings = whileOn("reading websites", readOutsideSites);
