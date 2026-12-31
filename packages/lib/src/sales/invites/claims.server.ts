/**
 * Which invites give somebody a new merchant (ROADMAP.md F-202d, 0251; spec, section 8).
 * Server-only, and it imports nothing of the sales team, so the referral code can ask too.
 *
 * The id of an invite travels through the browser, so it proves nothing: an invite counts
 * only when its address is the merchant's own confirmed email. The id only says which of
 * several was opened. All of it is judged at the moment of the sign-up, so the daily repair
 * finds what the sign-up would have.
 */
import { sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import type { Queryable, Tx } from "../access.server";

export type ValidInvite = { id: string; kind: "partner" | "employee"; senderId: string };

/** The invites `i` to the confirmed email of login `userId` that were good at `at`. */
const validInvites = (userId: SQL, at: SQL) => sql`
  merchant_invites i JOIN auth.users invited ON invited.id = ${userId} AND invited.email_confirmed_at IS NOT NULL AND lower(invited.email) = i.email_normalized
  WHERE i.channel = 'email' AND i.created_at <= ${at} AND i.expires_at > ${at} AND (i.ended_at IS NULL OR i.ended_at > ${at})
    AND (i.merchant_account_id IS NULL OR i.merchant_account_id = ${userId})`;
/** The one that was opened, then the oldest. */
const bestFirst = (opened: SQL) => sql`(i.id::text IS NOT DISTINCT FROM ${opened}) DESC, i.created_at, i.id`;

/** For a query that reads the merchant's row `s` of `sellers`: all their valid invites, as a JSON list of `ValidInvite`. */
export const merchantInvitesSql = sql`coalesce((
  SELECT json_agg(json_build_object('id', i.id, 'kind', i.sender_kind, 'senderId', i.sender_id) ORDER BY ${bestFirst(sql`(s.signup_origin->>'invite')`)})
    FROM ${validInvites(sql`s.id`, sql`coalesce(s.created_at, now())`)}), '[]'::json)`;

/** The partners' invites to a login that is opening its store now, in the transaction that makes it. */
export async function partnerInvitesNow(q: Queryable, { userId, opened }: { userId: string; opened: string | undefined }): Promise<{ id: string; partnerId: string; email: string }[]> {
  return [
    ...(await q.execute<{ id: string; partnerId: string; email: string }>(sql`
      SELECT i.id, i.sender_id AS "partnerId", i.email_normalized AS email
        FROM ${validInvites(sql`${userId}::uuid`, sql`now()`)} AND i.sender_kind = 'partner'
       ORDER BY ${bestFirst(sql`${opened ?? null}::text`)} LIMIT 10`)),
  ];
}

/**
 * The merchant signed up: the invite is used, and its sender sees that. One that was
 * cancelled after the sign-up, before the repair, is used too.
 */
export async function useInvite(tx: Tx, { inviteId, merchantAccountId }: { inviteId: string; merchantAccountId: string }): Promise<void> {
  await tx.execute(sql`
    UPDATE merchant_invites i
       SET state = 'registered', registered_at = coalesce(s.created_at, now()), merchant_account_id = s.id, ended_at = NULL, not_delivered_reason = NULL, updated_at = now()
      FROM sellers s
     WHERE i.id = ${inviteId} AND i.channel = 'email' AND i.merchant_account_id IS NULL AND s.id = ${merchantAccountId}`);
}
