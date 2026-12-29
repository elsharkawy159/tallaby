import { createHash } from "node:crypto";
import { createElement } from "react";
import { db, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { TalentEmail, talentEmailSubject } from "@workspace/emails";
import { returnUnreadChatMail, takeUnreadChatMail, type UnreadChatMail } from "@workspace/lib/freelancers/server";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { EMAIL_TYPES } from "../email-delivery";
import { sendOnce } from "./send-once";

/** A uuid derived from the person and the message, so each message mails them once. */
function referenceOf({ conversationId, userId, seq }: UnreadChatMail): string {
  const hash = createHash("sha256").update(`${conversationId}:${userId}:${seq}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

async function sendOne(due: UnreadChatMail): Promise<void> {
  const [mail] = [
    ...((await db.execute(sql`
      SELECT trim(au.email) AS email, CASE other.side WHEN 'work' THEN f.display_name ELSE c.display_name END AS name
        FROM talent_conversation_members me
        JOIN auth.users au ON au.id = me.user_id
        JOIN talent_conversation_members other ON other.conversation_id = me.conversation_id AND other.user_id <> me.user_id
        LEFT JOIN freelancers f ON f.user_id = other.user_id
        LEFT JOIN talent_clients c ON c.user_id = other.user_id
       WHERE me.conversation_id = ${due.conversationId}::uuid AND me.user_id = ${due.userId}::uuid AND me.read_seq < ${due.seq}`)) as Iterable<{ email: string | null; name: string | null }>),
  ];
  // Read since, or the other person left.
  if (!mail?.email || !mail.name) return;
  await sendOnce({
    emailType: EMAIL_TYPES.talentMessageUnread,
    referenceId: referenceOf(due),
    recipient: mail.email,
    subject: talentEmailSubject("message_unread"),
    content: createElement(TalentEmail, { kind: "message_unread", title: "", name: mail.name, reason: null, url: `${talentOrigin()}/dashboard/messages/${due.conversationId}` }),
  });
}

/**
 * Emails about chat messages on talent.tallaby.com that nobody read for 10
 * minutes (ROADMAP.md F-189e, 0230). Never throws; one that fails is tried again
 * an hour later and doesn't stop the others. No email holds the message.
 */
export async function sendUnreadChatEmails(): Promise<void> {
  try {
    for (const due of await takeUnreadChatMail()) {
      try {
        await sendOne(due);
      } catch (error) {
        logServerError("freelancers", "unread message email failed", { conversationId: due.conversationId }, error);
        await returnUnreadChatMail(due);
      }
    }
  } catch (error) {
    logServerError("freelancers", "unread message emails failed", {}, error);
  }
}
