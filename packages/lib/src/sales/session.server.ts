/**
 * Employees on partners.tallaby.com (ROADMAP.md F-202d): who the signed-in person is in the
 * team, and when their login gets their record. Everything here waits for `sales_team_open`, read
 * fresh each time. Nothing here knows about pay. Server-only.
 */
import { db, eq, salesInvitations, sql } from "@workspace/db";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { isSwitchOn } from "../stores/platform-switches.server";
import { withoutValues, type Tx } from "./access.server";
import { invitationHolds } from "./invitation.server";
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
export async function getTeamMember(userId: string): Promise<TeamMember | null> {
  const member = await getSalesMember(userId);
  if (!member || member.status === "invited") return null;
  const today = cairoDate(new Date());
  if (member.endedOn && today > addCalendarDays(member.endedOn, DAYS_AFTER_LEAVING)) return null;
  if (!(await isSwitchOn("sales_team_open"))) return null;
  const { id, name, role, status, referralCode, managerId, joinedOn, endedOn } = member;
  return { id, name, role, status, code: referralCode, managerId, joinedOn, endedOn, employed: joinedOn <= today && (endedOn === null || today <= endedOn) };
}

/**
 * What shows that whoever signed in is the person invited. A password alone never does:
 * somebody else may have signed up with this email, and its owner may have confirmed it.
 *   new_password: they opened a link sent to the email and chose the password just now.
 *   google: they signed in with Google. Counts only for a login without a password.
 *   invitation: the token of the invitation, together with a sign-in just now.
 */
export type LinkProof = "new_password" | "google" | { invitation: string };

/** Asked for every Google sign-in: somebody may know a password that was set before Google was added. */
async function hasNoPassword(tx: Tx, userId: string): Promise<boolean> {
  const [row] = await tx.execute<{ none: boolean }>(sql`SELECT coalesce(encrypted_password, '') = '' AS none FROM auth.users WHERE id = ${userId}`);
  return row?.none === true;
}

/** Gives the person who signed in the record that waits for their email (`linkSalesMember`), once the team is open. The invitation has done its work then. */
export async function linkAtSignIn(userId: string, confirmedEmail: string, proof: LinkProof): Promise<TeamMember | null> {
  if (!(await isSwitchOn("sales_team_open"))) return null;
  try {
    await db.transaction(async (tx) => {
      const proven = proof === "new_password" || (proof === "google" ? await hasNoPassword(tx, userId) : await invitationHolds(tx, confirmedEmail, proof.invitation));
      const member = proven ? await linkSalesMember(userId, confirmedEmail, tx) : null;
      if (member) await tx.delete(salesInvitations).where(eq(salesInvitations.memberId, member.id));
    });
  } catch (error) {
    throw withoutValues(error);
  }
  return getTeamMember(userId);
}
