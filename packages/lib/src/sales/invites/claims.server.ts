/**
 * Which invites give somebody a new merchant (ROADMAP.md F-202d, 0251; spec, section 8).
 * Server-only, and it imports nothing of the sales team, so the referral code can ask too.
 *
 * The id of an invite travels through the browser, so it proves nothing: an invite counts
 * only when its address is the merchant's own confirmed email. The id only says which of
 * several was opened. All of it is judged at the moment of the sign-up, with the address of
 * that day, so the daily repair finds what the sign-up would have. An invite counts from
 * when its email went out.
 */
import { sql } from "@workspace/db";
import { isUuid } from "../../admin/saas.lib";
import type { SQL } from "drizzle-orm";
import type { Queryable, Tx } from "../access.server";
import type { SignupOrigin } from "../origin.lib";

export type ValidInvite = { id: string; kind: "partner" | "employee"; senderId: string };

/**
 * What the sign-up adds to `signup_origin` for the server only. `parseSignupOrigin` drops these
 * and `emailHash`, so a browser can't send them.
 */
export type SignupMarks = {
  /** The partner's invite that brought the merchant. */
  partnerInvite?: string;
  /** Nobody could look for one: no owner is saved until `finishPartnerLook` has. */
  partnerLookFailed?: true;
  /** The look failed, and the merchant allowed the partner of this invite to contact them. `finishPartnerLook` saves it. */
  contactInvite?: string;
  /** The partner's code was typed at the sign-up, not brought by a link. */
  typedCode?: true;
  /** An employee's code typed at the sign-up, whatever their working days: before `emp`, the one of a link. */
  typedEmployee?: string;
};

/** The hash of a login's email in lower case, as `merchant_invites.email_hash` has it. Null: it isn't confirmed. */
export const confirmedEmailHash = (userId: SQL) =>
  sql<string | null>`(SELECT encode(sha256(convert_to(lower(login.email), 'UTF8')), 'hex') FROM auth.users login WHERE login.id = ${userId} AND login.email_confirmed_at IS NOT NULL)`;

/** What a new `sellers` row keeps as `signup_origin`: also a hash of the address that is confirmed now, or null. */
export const savedOrigin = (userId: string, origin: SignupOrigin & SignupMarks): SQL =>
  sql`${JSON.stringify(origin)}::jsonb || jsonb_build_object('emailHash', ${confirmedEmailHash(sql`${userId}::uuid`)})`;

/** The address a merchant signed up with. One from before it was kept: the address of today. */
export const signupEmailHash = (seller: { id: SQL; origin: SQL }) =>
  sql<string | null>`CASE WHEN ${seller.origin} ? 'emailHash' THEN ${seller.origin}->>'emailHash' ELSE ${confirmedEmailHash(seller.id)} END`;

/** The invites `i` to an address that were good at `at`, and that no other merchant used. */
const validInvites = ({ userId, emailHash, at }: { userId: SQL; emailHash: SQL; at: SQL }) => sql`
  merchant_invites i
  WHERE i.email_hash = ${emailHash} AND i.channel = 'email' AND i.sent_at <= ${at} AND i.expires_at > ${at} AND (i.ended_at IS NULL OR i.ended_at > ${at})
    AND (i.merchant_account_id IS NULL OR i.merchant_account_id = ${userId})`;
/** The one that was opened, then the oldest. */
const bestFirst = (opened: SQL) => sql`(i.id::text IS NOT DISTINCT FROM ${opened}) DESC, i.sent_at, i.id`;

/** For a query that reads the merchant's row `s` of `sellers`: all their valid invites, as a JSON list of `ValidInvite`. */
export const merchantInvitesSql = sql`coalesce((
  SELECT json_agg(json_build_object('id', i.id, 'kind', i.sender_kind, 'senderId', i.sender_id) ORDER BY ${bestFirst(sql`(s.signup_origin->>'invite')`)})
    FROM ${validInvites({ userId: sql`s.id`, emailHash: signupEmailHash({ id: sql`s.id`, origin: sql`s.signup_origin` }), at: sql`coalesce(s.created_at, now())` })}), '[]'::json)`;

/** Whose store it is, and the moment it was made. Without one: it is being made now, in this transaction. */
export type Registration = { userId: string; opened: string | null | undefined; made?: { at: string; emailHash: string | null } };

/** The partners' invites that were good when the store was made. */
export async function partnerInvites(q: Queryable, { userId, opened, made }: Registration): Promise<{ id: string; partnerId: string; emailHash: string }[]> {
  const id = sql`${userId}::uuid`;
  const [at, emailHash] = made ? [sql`${made.at}::timestamptz`, sql`${made.emailHash}::text`] : [sql`now()`, confirmedEmailHash(id)];
  return [
    ...(await q.execute<{ id: string; partnerId: string; emailHash: string }>(sql`
      SELECT i.id, i.sender_id AS "partnerId", i.email_hash AS "emailHash"
        FROM ${validInvites({ userId: id, emailHash, at })} AND i.sender_kind = 'partner'
       ORDER BY ${bestFirst(sql`${opened ?? null}::text`)} LIMIT 10`)),
  ];
}

/** The partner who sent this invite, or null. `inviteId` may be anything a sign-up saved. */
export async function invitePartner(q: Queryable, inviteId: string): Promise<string | null> {
  if (!isUuid(inviteId)) return null;
  const [invite] = await q.execute<{ id: string }>(sql`SELECT sender_id AS id FROM merchant_invites WHERE id = ${inviteId}::uuid AND sender_kind = 'partner'`);
  return invite?.id ?? null;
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
