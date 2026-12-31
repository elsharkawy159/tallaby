/**
 * Employees on partners.tallaby.com (ROADMAP.md F-202d): who the signed-in person is in the
 * team, and when their login gets their record. Everything here waits for `sales_team_open`, read
 * fresh each time. Nothing here knows about pay. Server-only.
 */
import { db, eq, salesInvitations } from "@workspace/db";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { isSwitchOn } from "../stores/platform-switches.server";
import { withoutValues, type Queryable } from "./access.server";
import { invitedLogin } from "./invitation.server";
import { getSalesMember, linkSalesMember } from "./members.server";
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
export async function getTeamMember(userId: string, q: Queryable = db): Promise<TeamMember | null> {
  const member = await getSalesMember(userId, q);
  if (!member || member.status === "invited") return null;
  const today = cairoDate(new Date());
  if (member.endedOn && today > addCalendarDays(member.endedOn, DAYS_AFTER_LEAVING)) return null;
  if (!(await isSwitchOn("sales_team_open", q))) return null;
  const { id, name, role, status, referralCode, managerId, joinedOn, endedOn } = member;
  return { id, name, role, status, code: referralCode, managerId, joinedOn, endedOn, employed: joinedOn <= today && (endedOn === null || today <= endedOn) };
}

/**
 * Why an invitation doesn't open:
 *   invitation: it is too old, used, replaced, or was sent to another email than this login's.
 *   password: they came with Google, but the login has a password, which somebody else may know. They type it.
 *   new_password: a change of the login's email waits to be confirmed, maybe somebody else's. A new password ends it.
 *   contact: the login can also be opened with an account that has another email. Only a person can sort that out.
 */
export type InvitationRefusal = "invitation" | "password" | "new_password" | "contact";

/**
 * Gives a login the employee's record it was invited to, for the token of the invitation and
 * nothing else: any other sign-in shows some mailbox, not the invited one, as a login can change
 * its email. `how` they signed in just now is for the caller to know: a password they typed or
 * chose, or Google. `endOtherSessions` runs before anything is saved, and when it fails nothing
 * is: a session somebody else has must not get the record too, and the invitation still works.
 */
export async function linkAtSignIn(userId: string, token: string, how: "password" | "google", endOtherSessions: () => Promise<void>): Promise<TeamMember | InvitationRefusal> {
  if (!(await isSwitchOn("sales_team_open"))) return "invitation";
  try {
    const refusal = await db.transaction(async (tx): Promise<InvitationRefusal | null> => {
      const invited = await invitedLogin(tx, userId, token);
      // Also after waiting for another use of the same token: that one may have linked it, and ended this session.
      if (await getSalesMember(userId, tx)) return null;
      if (!invited) return "invitation";
      if (!invited.onlyTheirs || (how === "google" && !invited.google)) return "contact";
      if (invited.changing) return "new_password";
      if (how === "google" && invited.password) return "password";
      await endOtherSessions();
      const member = await linkSalesMember(userId, invited.email, tx);
      if (!member) return "invitation";
      await tx.delete(salesInvitations).where(eq(salesInvitations.memberId, member.id));
      return null;
    });
    if (refusal) return refusal;
  } catch (error) {
    throw withoutValues(error);
  }
  return (await getTeamMember(userId)) ?? "invitation";
}
