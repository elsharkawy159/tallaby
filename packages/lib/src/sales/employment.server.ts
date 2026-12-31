/**
 * Who worked for Tallaby on a given day (ROADMAP.md F-202d, 0247). Server-only, and it
 * imports nothing of the sales team, so the referral code can ask too.
 */
import { and, db, eq, isNull, or, salesMembers, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { cairoDate } from "../emails/seller-insights.lib";
import type { Queryable } from "./access.server";

/**
 * Employed on a Cairo day, the joining day and the last day included, now or in an
 * earlier period. Only the dates count, not the status: a paused person still works here,
 * an invited one does from their joining day, before they first sign in, and one who left
 * still did on the days before. So a sign-up saved days later gets the same answer.
 * Needs `sales_members` in the query.
 */
export const employedOn = (day: string): SQL<boolean> => sql<boolean>`(
  (${salesMembers.joinedOn} <= ${day}::date AND (${salesMembers.endedOn} IS NULL OR ${salesMembers.endedOn} >= ${day}::date))
  OR EXISTS (SELECT 1 FROM sales_member_periods p WHERE p.member_id = ${salesMembers.id} AND ${day}::date BETWEEN p.joined_on AND p.ended_on)
)`;

/** Whether this employee worked here on the Cairo day of `at`. */
export async function worked(q: Queryable, memberId: string, at: Date): Promise<boolean> {
  const [row] = await q.select({ employed: employedOn(cairoDate(at)) }).from(salesMembers).where(eq(salesMembers.id, memberId));
  return row?.employed === true;
}

/**
 * Whether this login belongs to somebody employed on that Cairo day. The login's email finds
 * only a record that waits for its first sign-in: one linked before, whose login was deleted,
 * is never given to whoever has that email now.
 */
export async function isEmployedLogin(q: Queryable, login: { userId: string; email: string | null | SQL }, day: string): Promise<boolean> {
  const [row] = await q
    .select({ id: salesMembers.id })
    .from(salesMembers)
    .where(
      and(
        or(eq(salesMembers.userId, login.userId), and(isNull(salesMembers.userId), isNull(salesMembers.linkedAt), sql`lower(${salesMembers.email}) = lower(${login.email})`)),
        employedOn(day),
      ),
    )
    .limit(1);
  return row !== undefined;
}

/**
 * Whether this login works here today, by the rule that decides who gets a merchant: also before
 * the sales team opens and before they open their invitation. One query, and only yes or no.
 */
export const worksHereToday = (userId: string, q: Queryable = db): Promise<boolean> =>
  isEmployedLogin(q, { userId, email: sql`(SELECT au.email FROM auth.users au WHERE au.id = ${userId})` }, cairoDate(new Date()));
