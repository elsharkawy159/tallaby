/**
 * Employees on partners.tallaby.com (ROADMAP.md F-202d): who the signed-in person is in the
 * team, and the email that invites them. Everything here waits for `sales_team_open`, read
 * fresh each time. Nothing here knows about pay. Server-only.
 */
import { randomUUID } from "node:crypto";
import { adminAuditLog, and, db, desc, eq, inArray, sql } from "@workspace/db";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { sendSalesInvitationEmail } from "../orders/notify";
import { isSwitchOn } from "../stores/platform-switches.server";
import { salesChange, SalesError, type Result, type Tx } from "./access.server";
import { getSalesMember, linkSalesMember } from "./members.server";
import { assertNotOwn, lockMember } from "./plans.server";
import type { SalesRole } from "./roles.lib";

/** An employee, for their own pages and their team's. No pay, email or phone. */
export type TeamMember = {
  id: string;
  name: string;
  role: SalesRole;
  status: "active" | "paused" | "ended";
  code: string;
  managerId: string | null;
  /** Cairo days, both worked. */
  joinedOn: string;
  endedOn: string | null;
  /** By the dates, as for the links: today is a day they work here, so a partner link of theirs brings nobody. */
  employed: boolean;
};

/** How long somebody who left still finds a page that says so. */
const DAYS_AFTER_LEAVING = 90;

/** The employee behind a login, or null. Asks for the record first: for everybody else it is one lookup. */
export async function getTeamMember(userId: string): Promise<TeamMember | null> {
  const member = await getSalesMember(userId);
  if (!member || member.status === "invited") return null;
  const today = cairoDate(new Date());
  if (member.endedOn && today > addCalendarDays(member.endedOn, DAYS_AFTER_LEAVING)) return null;
  if (!(await isSwitchOn("sales_team_open"))) return null;
  const { id, name, role, status, referralCode, managerId, joinedOn, endedOn } = member;
  return { id, name, role, status, code: referralCode, managerId, joinedOn, endedOn, employed: joinedOn <= today && (endedOn === null || today <= endedOn) };
}

/** Gives a person who signed in the record that waits for their email (`linkSalesMember`), once the team is open. */
export async function linkAtSignIn(userId: string, confirmedEmail: string): Promise<TeamMember | null> {
  if (!(await isSwitchOn("sales_team_open"))) return null;
  await linkSalesMember(userId, confirmedEmail);
  return getTeamMember(userId);
}

// ---------------------------------------------------------------------------
// The invitation
// ---------------------------------------------------------------------------

const SENT = "sales_member_invitation_sent";
const FAILED = "sales_member_invitation_failed";
const MINUTES_BETWEEN = 10;

/** Rows of the audit log, so no address and no link. `invitation` is the id the email is sent under. */
const record = (tx: Tx, actorId: string, memberId: string, action: typeof SENT | typeof FAILED, invitation: string) =>
  writeAdminAudit(tx, { actorId, sellerId: null, targetType: "sales_member", targetId: memberId, action, before: {}, after: { invitation }, reason: action === SENT ? "Invitation sent" : "Invitation not sent" });

/**
 * Emails somebody who hasn't signed in yet how to. The backend reads the address and makes
 * the link itself: neither ever comes back here. The first step saves that it is sent, so
 * two admins can't both send it; the email itself goes after that, and nobody waits for it.
 * One that failed can be tried again at once, under the same id: if it did arrive after
 * all, the second one doesn't.
 */
export async function sendTeamInvitation(actorId: string, memberId: string): Promise<Result> {
  const saved = await salesChange(db, actorId, "sales.manage", async (tx) => {
    if (!z.uuid().safeParse(memberId).success) throw new SalesError("not_found");
    if (!(await isSwitchOn("sales_team_open", tx))) throw new SalesError("team_closed");
    const member = await lockMember(tx, memberId);
    await assertNotOwn(tx, actorId, member);
    if (member.status === "ended") throw new SalesError("ended");
    if (member.userId !== null) throw new SalesError("has_login");
    if (member.linkedAt !== null) throw new SalesError("login_deleted");
    const [last] = await tx
      .select({ action: adminAuditLog.action, invitation: sql<string>`${adminAuditLog.after} ->> 'invitation'` })
      .from(adminAuditLog)
      .where(
        and(
          eq(adminAuditLog.targetType, "sales_member"),
          eq(adminAuditLog.targetId, memberId),
          inArray(adminAuditLog.action, [SENT, FAILED]),
          sql`${adminAuditLog.createdAt} > now() - make_interval(mins => ${MINUTES_BETWEEN})`,
        ),
      )
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(1);
    if (last?.action === SENT) throw new SalesError("sent_recently");
    const invitationId = last?.invitation ?? randomUUID();
    await record(tx, actorId, memberId, SENT, invitationId);
    return { invitationId };
  });
  if (!saved.ok) return saved;

  const { invitationId } = saved;
  if ((await sendSalesInvitationEmail({ memberId, invitationId })).success) return { ok: true };
  await db.transaction((tx) => record(tx, actorId, memberId, FAILED, invitationId));
  return { ok: false, error: "not_sent" };
}
