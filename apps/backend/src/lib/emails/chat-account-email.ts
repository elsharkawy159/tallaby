import { createElement } from "react";
import { dueAccountEmails, type AccountEmail } from "@workspace/chat-agent/billing";
import { logServerError } from "@workspace/db/log";
import { ChatAccountEmail, chatAccountSubject, emailPathPrefix } from "@workspace/emails";
import { chatOrigin } from "@workspace/lib/storefront/platform-hosts";
import { EMAIL_TYPES } from "../email-delivery";
import { tallabyPayEventUuid as uuidOf } from "./seller-emails";
import { sendOnce } from "./send-once";

const TYPES = { plan_ends: EMAIL_TYPES.chatPlanEnds, stopped: EMAIL_TYPES.chatStopped, data_deleted: EMAIL_TYPES.chatDataDeleted } as const;

async function send({ key, email, locale, kind, trial, day: at }: AccountEmail) {
  const day = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "long", timeZone: "Africa/Cairo" }).format(at);
  const props = { locale, kind, trial, day };
  return sendOnce({
    emailType: TYPES[kind],
    referenceId: uuidOf(key),
    recipient: email,
    subject: chatAccountSubject(props),
    content: createElement(ChatAccountEmail, { ...props, url: `${chatOrigin()}${emailPathPrefix(locale)}/plan` }),
  });
}

/** Every email of chat.tallaby.com that is due, each at most once. One that fails is tried again at the next run. */
export async function sendChatAccountEmails(now = new Date()): Promise<number> {
  let sent = 0;
  for (const mail of await dueAccountEmails(now)) {
    try {
      if ((await send(mail)).status === "sent") sent++;
    } catch (error) {
      logServerError("store-chat", "account email failed", { kind: mail.kind }, error);
    }
  }
  return sent;
}
