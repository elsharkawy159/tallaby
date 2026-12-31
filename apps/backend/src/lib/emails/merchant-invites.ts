import { createElement } from "react";
import { and, db, emailDeliveries, eq, inArray } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { EMAIL_SITE_URL, emailPathPrefix, MerchantInviteEmail, merchantInviteSubject } from "@workspace/emails";
import { INVITE_EMAIL_TRIES, INVITE_EMAILS_A_RUN } from "@workspace/lib/sales/invites";
import { endInviteByProvider, failInviteMail, finishInviteMail, prepareInviteMail, takeInviteMail, type InviteMail } from "@workspace/lib/sales/server";
import { EMAIL_TYPES, findEmailDelivery } from "../email-delivery";
import { EmailNotSent } from "../resend";
import { addDays, formatDate } from "./format";
import { sendOnce } from "./send-once";

/*
 * The emails of merchants' invites (ROADMAP.md F-202d, 0252). Which are due, how often one is
 * tried and what an invite becomes is in @workspace/lib/sales/invites/emails.server.
 *
 * A new try is a new email with a new link, so it has a reference of its own: the same
 * reference would be the same email to the provider, and its old link is dead.
 * Logs and email records hold the invite's id, never a link or a name.
 */

const EMAIL_TYPE = { invite: EMAIL_TYPES.merchantInvite, reminder: EMAIL_TYPES.merchantInviteReminder } as const;

/** The last day the link works from start to end; on the last day itself, today. */
function lastDay(expiresAt: string): Date {
  const day = addDays(expiresAt, -1);
  return day.getTime() < Date.now() ? new Date() : day;
}

async function sendOne(mail: InviteMail): Promise<void> {
  // The try before may have gone out while saving that failed.
  const before = mail.lastReference && (await findEmailDelivery(EMAIL_TYPE[mail.kind], mail.lastReference));
  if (before && before.status !== "claimed") return finishInviteMail(mail);
  if (mail.tries > INVITE_EMAIL_TRIES) return failInviteMail(mail);

  const links = await prepareInviteMail(mail);
  if (!links) return;
  const { from, senderName, merchantName, locale } = mail;
  const reminder = mail.kind === "reminder";
  // www: mail services post to the one-click address themselves, and tallaby.com only redirects there.
  const site = `${EMAIL_SITE_URL}${emailPathPrefix(locale)}/invite`;
  try {
    const result = await sendOnce({
      emailType: EMAIL_TYPE[mail.kind],
      referenceId: mail.reference,
      recipient: links.to,
      subject: merchantInviteSubject({ locale, from, senderName, reminder }),
      content: createElement(MerchantInviteEmail, {
        locale,
        from,
        senderName,
        merchantName,
        until: formatDate(lastDay(mail.expiresAt), locale),
        url: `${site}/${links.token}`,
        stopUrl: `${site}/stop/${links.stopToken}`,
        reminder,
      }),
      headers: { "List-Unsubscribe": `<${EMAIL_SITE_URL}/api/invite/stop/${links.stopToken}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      metadata: { inviteId: mail.inviteId },
    });
    if (result.status === "skipped") throw new EmailNotSent(result.reason);
  } catch (error) {
    if (error instanceof EmailNotSent) await failInviteMail(mail);
    throw error;
  }
  await finishInviteMail(mail);
}

/** Sends the invites and reminders that are due, a few at a time. Never throws: one that fails waits for its next try. */
export async function sendInviteEmails(): Promise<void> {
  try {
    for (const mail of await takeInviteMail(INVITE_EMAILS_A_RUN)) {
      await sendOne(mail).catch((error) => logServerError("sales", "an invite email failed", { inviteId: mail.inviteId, kind: mail.kind, tries: mail.tries }, error));
    }
  } catch (error) {
    logServerError("sales", "invite emails failed", {}, error);
  }
}

/** A bounce that may pass (a full mailbox) ends nothing. */
const ENDS = { "email.bounced": "bounced", "email.complained": "complained", "email.failed": "failed", "email.suppressed": "failed" } as const;

/**
 * An event of the provider about an email that may be an invite's. Safe to repeat. Throws when
 * it can't be saved, so the provider sends the event again.
 */
export async function noteInviteEvent({ type, resendEmailId, bounceType }: { type: string; resendEmailId: string | null; bounceType?: string }): Promise<void> {
  const what = ENDS[type as keyof typeof ENDS] as (typeof ENDS)[keyof typeof ENDS] | undefined;
  if (!what || !resendEmailId || (what === "bounced" && bounceType !== "Permanent")) return;
  const [mail] = await db
    .select({ emailType: emailDeliveries.emailType, metadata: emailDeliveries.metadata })
    .from(emailDeliveries)
    .where(and(eq(emailDeliveries.resendEmailId, resendEmailId), inArray(emailDeliveries.emailType, Object.values(EMAIL_TYPE))));
  // A reminder that wasn't sent on ends nothing: the invite itself arrived.
  if (!mail || (what === "failed" && mail.emailType === EMAIL_TYPE.reminder)) return;
  await endInviteByProvider((mail.metadata as { inviteId: string }).inviteId, what);
}
