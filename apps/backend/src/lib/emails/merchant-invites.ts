import { createElement } from "react";
import { and, db, emailDeliveries, eq, ne, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { EMAIL_SITE_URL, emailPathPrefix, MerchantInviteEmail, merchantInviteSubject } from "@workspace/emails";
import { INVITE_EMAIL_TRIES, INVITE_EMAILS_A_RUN } from "@workspace/lib/sales/invites";
import { endInviteByProvider, failInviteMail, finishInviteMail, prepareInviteMail, takeInviteMail, type InviteMail } from "@workspace/lib/sales/server";
import { EMAIL_TYPES } from "../email-delivery";
import { EmailNotSent, invitesSender } from "../resend";
import { addDays, formatDate } from "./format";
import { sendOnce } from "./send-once";

/*
 * The emails of merchants' invites (ROADMAP.md F-202d, 0252). Which are due, how often one is
 * tried and what an invite becomes is in @workspace/lib/sales/invites/emails.server.
 *
 * A try whose answer was lost is repeated under the same reference. Its links are new, so when
 * the first one did arrive, Resend answers "another body under a used key": resend.ts counts
 * that as sent, and the links of the email that arrived work.
 *
 * They have a Resend key and a sender of their own (docs/ops/partners-setup.md): without them
 * the invites wait. Logs, tags and email records hold the invite's id, never a link or a name.
 */

const EMAIL_TYPE = { invite: EMAIL_TYPES.merchantInvite, reminder: EMAIL_TYPES.merchantInviteReminder } as const;

/** The last day the link works from start to end; on the last day itself, today. */
function lastDay(expiresAt: string): Date {
  const day = addDays(expiresAt, -1);
  return day.getTime() < Date.now() ? new Date() : day;
}

async function sendOne(mail: InviteMail, sender: string): Promise<void> {
  // Any try before may have gone out while saving that failed.
  const [before] = await db
    .select({ id: emailDeliveries.id })
    .from(emailDeliveries)
    .where(and(eq(emailDeliveries.emailType, EMAIL_TYPE[mail.kind]), sql`${emailDeliveries.metadata}->>'inviteId' = ${mail.inviteId}`, ne(emailDeliveries.status, "claimed")))
    .limit(1);
  if (before) return finishInviteMail(mail);
  // The last try got no answer: it may have arrived, so the invite stays open.
  if (mail.tries > INVITE_EMAIL_TRIES) return;

  const links = await prepareInviteMail(mail);
  if (!links) return;
  // claimEmailDelivery leaves a claim alone after 23 hours. Ours may be used again, under the same
  // key: when the process that died did send it, the provider may still know.
  await db
    .delete(emailDeliveries)
    .where(
      and(
        eq(emailDeliveries.emailType, EMAIL_TYPE[mail.kind]),
        eq(emailDeliveries.referenceId, mail.reference),
        eq(emailDeliveries.status, "claimed"),
        sql`${emailDeliveries.createdAt} <= now() - interval '23 hours' AND ${emailDeliveries.updatedAt} < now() - interval '10 minutes'`,
      ),
    );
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
      from: sender,
      account: "invites",
      tags: [
        { name: "invite_id", value: mail.inviteId },
        { name: "email_type", value: EMAIL_TYPE[mail.kind] },
      ],
      headers: { "List-Unsubscribe": `<${EMAIL_SITE_URL}/api/invite/stop/${links.stopToken}${locale === "ar" ? "" : `?lang=${locale}`}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      metadata: { inviteId: mail.inviteId },
    });
    if (result.status === "skipped") throw new EmailNotSent(result.reason);
    // Another worker has this very email in its hands: its answer decides.
    if (result.status === "duplicate" && result.inProgress) return;
  } catch (error) {
    if (error instanceof EmailNotSent) await failInviteMail(mail, links.token);
    throw error;
  }
  await finishInviteMail(mail);
}

/** Said once, when the loops start. Invites in the main account are heard through its webhook. */
export function checkInviteSettings(): void {
  const { INVITE_RESEND_API_KEY: key, RESEND_API_KEY: main, INVITE_RESEND_WEBHOOK_SECRET: secret } = process.env;
  if (key && key !== main && !secret) console.warn("sales: INVITE_RESEND_WEBHOOK_SECRET is not set, so nobody hears of bounces and spam complaints about invites (docs/ops/partners-setup.md)");
}

let missingSaid = false;

/** Sends the invites and reminders that are due, a few at a time. Never throws: one that fails waits for its next try. */
export async function sendInviteEmails(): Promise<void> {
  const sender = invitesSender();
  if (!sender) {
    // Once, not every minute. Nothing is taken, so no try is counted.
    if (!missingSaid) console.warn("sales: no invite of a merchant is sent until INVITE_RESEND_API_KEY and INVITE_EMAIL_FROM are set; they wait");
    missingSaid = true;
    return;
  }
  try {
    for (const mail of await takeInviteMail(INVITE_EMAILS_A_RUN)) {
      await sendOne(mail, sender).catch((error) => logServerError("sales", "an invite email failed", { inviteId: mail.inviteId, kind: mail.kind, tries: mail.tries }, error));
    }
  } catch (error) {
    logServerError("sales", "invite emails failed", {}, error);
  }
}

/** A bounce that may pass (a full mailbox) ends nothing. */
const ENDS = { "email.bounced": "bounced", "email.complained": "complained", "email.failed": "failed", "email.suppressed": "failed" } as const;
const ARRIVED = ["email.sent", "email.delivered"];
const UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

type InviteEvent = { type: string; resendEmailId: string | null; tags?: Record<string, string>; bounceType?: string };
type OfInvite = { inviteId: string; reminder: boolean };

/** The invite an event is about: by the record of its email or, when the answer to that was lost, by the email's own tags. */
export async function inviteOfEvent({ resendEmailId, tags }: Pick<InviteEvent, "resendEmailId" | "tags">): Promise<OfInvite | null> {
  const [mail] = resendEmailId
    ? await db.select({ emailType: emailDeliveries.emailType, metadata: emailDeliveries.metadata }).from(emailDeliveries).where(eq(emailDeliveries.resendEmailId, resendEmailId)).limit(1)
    : [];
  const [emailType, inviteId] = mail ? [mail.emailType, (mail.metadata as { inviteId?: string } | null)?.inviteId] : [tags?.email_type, tags?.invite_id];
  const ofInvite = emailType === EMAIL_TYPE.invite || emailType === EMAIL_TYPE.reminder;
  return ofInvite && inviteId && UUID_RE.test(inviteId) ? { inviteId, reminder: emailType === EMAIL_TYPE.reminder } : null;
}

/**
 * An event of the provider about an invite's email. Safe to repeat. Throws when it can't be
 * saved, so the provider sends the event again.
 */
export async function noteInviteEvent({ inviteId, reminder }: OfInvite, { type, bounceType }: Pick<InviteEvent, "type" | "bounceType">): Promise<void> {
  // The answer to its email was lost, but it went out.
  if (ARRIVED.includes(type)) return finishInviteMail({ inviteId, kind: reminder ? "reminder" : "invite" });
  const what = ENDS[type as keyof typeof ENDS] as (typeof ENDS)[keyof typeof ENDS] | undefined;
  if (!what || (what === "bounced" && bounceType !== "Permanent")) return;
  // A reminder that wasn't sent on ends nothing: the invite itself arrived.
  if (what === "failed" && reminder) return;
  await endInviteByProvider(inviteId, what);
}
