import { createElement } from "react";
import { and, db, eq, isNull, ne, salesMembers, sql } from "@workspace/db";
import { getServiceClient } from "@workspace/db/supabase/service";
import { emailPathPrefix, resolveEmailLocale, SalesInvitationEmail, salesInvitationSubject } from "@workspace/emails";
import { makeInvitationToken } from "@workspace/lib/sales/server";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { EMAIL_TYPES } from "../email-delivery";
import { EmailNotSent } from "../resend";
import { sendOnce, type SendOnceResult } from "./send-once";

/**
 * Supabase's own one-time token for this address: opening it proves the email and signs
 * the person in, to set their password. Supabase makes the login when there is none, and
 * sends nothing itself. Its error may repeat the address, so only the code goes on.
 */
async function passwordToken(email: string): Promise<string> {
  const { data, error } = await getServiceClient().auth.admin.generateLink({ type: "invite", email });
  if (error) throw new EmailNotSent(`Supabase made no invitation link (${error.code ?? "unknown"})`);
  return data.properties.hashed_token;
}

/**
 * Invites a sales employee to partners.tallaby.com (ROADMAP.md F-202d, 0247). Only ids come
 * in: the address is the record's own and the link is made here, so Admin never holds
 * either. One link and at most one email per invitation, however often it is asked for.
 * Throws `EmailNotSent` when nothing went out for certain, anything else when it may have.
 */
export async function sendSalesInvitation({ memberId, invitationId }: { memberId: string; invitationId: string }): Promise<SendOnceResult> {
  if (!(await isSwitchOn("sales_team_open"))) return { status: "skipped", reason: "team_closed" };
  const [member] = await db
    .select({
      email: salesMembers.email,
      locale: salesMembers.locale,
      // The table is written out: Drizzle leaves it off when a query has one table, and `email` would be the login's own.
      hasLogin: sql<boolean>`EXISTS (SELECT 1 FROM auth.users au WHERE lower(au.email) = lower(sales_members.email) AND au.email_confirmed_at IS NOT NULL)`,
    })
    .from(salesMembers)
    .where(and(eq(salesMembers.id, memberId), isNull(salesMembers.userId), isNull(salesMembers.linkedAt), ne(salesMembers.status, "ended")))
    .limit(1);
  if (!member) return { status: "skipped", reason: "not_found" };

  const made = await makeInvitationToken({ memberId, invitationId });
  if (made === "replaced") return { status: "skipped", reason: made };
  if (typeof made === "string") return { status: "duplicate", ...(made === "sending" && { inProgress: true }) };

  const locale = resolveEmailLocale(member.locale);
  const site = `${partnersOrigin()}${emailPathPrefix(locale)}`;
  // After the #: a browser never sends that part, so no server, proxy or analytics log holds the tokens.
  const url = member.hasLogin ? `${site}/invitation#${made.token}` : `${site}/set-password#${await passwordToken(member.email)}.${made.token}`;
  return sendOnce({
    emailType: EMAIL_TYPES.salesTeamInvitation,
    referenceId: invitationId,
    recipient: member.email,
    subject: salesInvitationSubject(locale),
    content: createElement(SalesInvitationEmail, { locale, hasLogin: member.hasLogin, url }),
  });
}
