/**
 * The email that invites an employee to partners.tallaby.com (ROADMAP.md F-202d, 0250).
 * `sales_invitations` holds the last one of each person. Server-only.
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, db, eq, gt, isNull, salesInvitations, sql } from "@workspace/db";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import { sendSalesInvitationEmail } from "../orders/notify";
import { isSwitchOn } from "../stores/platform-switches.server";
import { SalesError, type Result, type SalesErrorCode, type Tx } from "./access.server";
import { ifUnchanged } from "./people.server";
import { assertNotOwn, lockMember } from "./plans.server";

const MINUTES_BETWEEN = 10;
const DAYS_VALID = 14;

type Status = "sending" | "sent" | "unknown" | "failed";
/** What another try hears within ten minutes. One that failed can be sent again at once. */
const WAIT: Partial<Record<string, SalesErrorCode>> = { sending: "still_sending", sent: "sent_recently", unknown: "maybe_sent" };

const AUDIT = {
  sending: ["sales_member_invitation_asked", "Invitation asked for"],
  sent: ["sales_member_invitation_sent", "Invitation sent"],
  unknown: ["sales_member_invitation_unknown", "Invitation may have been sent"],
  failed: ["sales_member_invitation_failed", "Invitation not sent"],
} as const satisfies Record<Status, readonly [string, string]>;

/** Rows of the audit log, so no address and no link. */
function record(tx: Tx, actorId: string, memberId: string, status: Status, invitation: string) {
  const [action, reason] = AUDIT[status];
  return writeAdminAudit(tx, { actorId, sellerId: null, targetType: "sales_member", targetId: memberId, action, before: {}, after: { invitation }, reason });
}

/**
 * Emails somebody who hasn't signed in yet how to, while they are still as the admin saw
 * them. The backend reads the address and makes the link itself: neither ever comes back
 * here. The first step saves that it is being sent, so two admins can't both send it; the
 * email goes after that, and nobody waits for it. Every try has a new id and a new link and ends
 * the link before it at once, also when its own email doesn't go out. A corrected address never waits.
 */
export async function sendTeamInvitation(actorId: string, seen: { memberId: string; revision: string }): Promise<Result> {
  const { memberId } = seen;
  const saved = await ifUnchanged(actorId, seen, async (tx) => {
    if (!(await isSwitchOn("sales_team_open", tx))) throw new SalesError("team_closed");
    const member = await lockMember(tx, memberId);
    await assertNotOwn(tx, actorId, member);
    if (member.status === "ended") throw new SalesError("ended");
    if (member.userId !== null) throw new SalesError("has_login");
    if (member.linkedAt !== null) throw new SalesError("login_deleted");
    const [last] = await tx
      .select({ status: salesInvitations.status })
      .from(salesInvitations)
      .where(and(eq(salesInvitations.memberId, memberId), eq(salesInvitations.email, member.email), gt(salesInvitations.updatedAt, sql`now() - make_interval(mins => ${MINUTES_BETWEEN})`)));
    const wait = last && WAIT[last.status];
    if (wait) throw new SalesError(wait);
    const invitationId = randomUUID();
    const fresh = { invitationId, email: member.email, status: "sending", tokenHash: null, expiresAt: null, createdAt: sql`now()`, updatedAt: sql`now()` };
    await tx.insert(salesInvitations).values({ memberId, ...fresh }).onConflictDoUpdate({ target: salesInvitations.memberId, set: fresh });
    await record(tx, actorId, memberId, "sending", invitationId);
    return { ok: true, invitationId };
  });
  if (!saved.ok) return saved;

  const { invitationId } = saved;
  const outcome = await sendSalesInvitationEmail({ memberId, invitationId });
  if (outcome === "sending") return { ok: false, error: "still_sending" };
  const status = outcome === "not_sent" ? "failed" : outcome;
  await db.transaction(async (tx) => {
    await tx.update(salesInvitations).set({ status, updatedAt: sql`now()` }).where(eq(salesInvitations.invitationId, invitationId));
    await record(tx, actorId, memberId, status, invitationId);
  });
  if (status === "sent") return { ok: true };
  return { ok: false, error: status === "unknown" ? "maybe_sent" : "not_sent" };
}

// ---------------------------------------------------------------------------
// The token
// ---------------------------------------------------------------------------

const hashOf = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * The one-time token for the email of an invitation. Only the backend asks, and writes it
 * only in that email; here its hash is saved. Once per try (`invitationId`): the backend asking
 * again for the same one hears where it got to. `replaced`: a newer try or address took its place.
 */
export async function makeInvitationToken({ memberId, invitationId }: { memberId: string; invitationId: string }): Promise<{ token: string } | "sent" | "sending" | "replaced"> {
  const token = randomBytes(32).toString("base64url");
  const mine = and(eq(salesInvitations.memberId, memberId), eq(salesInvitations.invitationId, invitationId));
  const [made] = await db
    .update(salesInvitations)
    .set({ tokenHash: hashOf(token), expiresAt: sql`now() + make_interval(days => ${DAYS_VALID})` })
    .where(and(mine, eq(salesInvitations.status, "sending"), isNull(salesInvitations.tokenHash), sql`EXISTS (SELECT 1 FROM sales_members m WHERE m.id = ${memberId} AND m.email = sales_invitations.email)`))
    .returning({ id: salesInvitations.invitationId });
  if (made) return { token };
  const [now] = await db.select({ status: salesInvitations.status, tokenHash: salesInvitations.tokenHash }).from(salesInvitations).where(mine);
  if (!now?.tokenHash) return "replaced";
  return now.status === "sent" ? "sent" : "sending";
}

type InvitedLogin = { email: string; password: boolean; google: boolean; onlyTheirs: boolean; changing: boolean };

/**
 * The login, when the token is the one of the last invitation, not too old, sent to the address
 * the record has now, and that is the login's own confirmed email. Else null. `onlyTheirs`: no
 * account elsewhere that opens this login (`auth.identities`; "email" is the login itself) has
 * another email, or one that is missing or not confirmed. `changing`: a change to another email can
 * still be confirmed. A new password ends that at Supabase, which empties the two tokens and leaves
 * `email_change` as it was. The record is locked until `tx` ends.
 */
export async function invitedLogin(tx: Tx, userId: string, token: string): Promise<InvitedLogin | null> {
  if (!z.string().regex(/^[\w-]{43}$/).safeParse(token).success) return null;
  const [row] = await tx.execute<InvitedLogin>(sql`
    SELECT u.email, coalesce(u.encrypted_password, '') <> '' AS password,
      lower(coalesce(u.email_change, '')) NOT IN ('', lower(u.email)) AND concat(u.email_change_token_current, u.email_change_token_new) <> '' AS changing,
      EXISTS (SELECT 1 FROM auth.identities o WHERE o.user_id = u.id AND o.provider = 'google') AS google,
      NOT EXISTS (
        SELECT 1 FROM auth.identities o WHERE o.user_id = u.id AND o.provider <> 'email'
          AND (lower(o.identity_data->>'email') = lower(u.email) AND o.identity_data->>'email_verified' = 'true') IS NOT TRUE
      ) AS "onlyTheirs"
    FROM sales_invitations i
    JOIN sales_members m ON m.id = i.member_id AND lower(m.email) = lower(i.email)
    JOIN auth.users u ON u.id = ${userId} AND lower(u.email) = lower(m.email) AND u.email_confirmed_at IS NOT NULL
    WHERE i.token_hash = ${hashOf(token)} AND i.expires_at > now()
    FOR UPDATE OF m`);
  return row ?? null;
}
