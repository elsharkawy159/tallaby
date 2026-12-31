/**
 * Who holds the address of an invite, for the page the merchant opens (ROADMAP.md F-202d).
 * Server-only. Ask only after `readInvite` found the invite: the answer says who has an account.
 */
import { and, db, eq, merchantInviteLinks, sellers, sql } from "@workspace/db";
import type { Queryable } from "../access.server";
import { changingEmail, hasGoogle, hasPassword } from "../login-sql.server";
import { hashOf, isToken } from "../token.server";
import { withoutAddresses } from "./invites.server";

export type InvitedLogin = {
  id: string;
  /**
   * `unconfirmed`: somebody typed this address and never proved that it is theirs, so whoever has
   * the link takes it over. `blocked`: banned, or never confirmed and an account elsewhere opens
   * it or its email is changing. Nobody gets that one by a link.
   */
  state: "confirmed" | "unconfirmed" | "blocked";
  password: boolean;
  google: boolean;
  /** The names in `user_metadata`. Supabase removes one only when told its name. */
  metadataKeys: string[];
};

/** Null: nobody has the address. */
export async function readInvitedLogin(email: string, q: Queryable = db): Promise<InvitedLogin | null> {
  const [login] = await withoutAddresses(() =>
    q.execute<InvitedLogin>(sql`
      SELECT u.id, ${hasPassword} AS password, ${hasGoogle} AS google,
        CASE
          WHEN u.banned_until > now() THEN 'blocked'
          WHEN u.email_confirmed_at IS NOT NULL THEN 'confirmed'
          WHEN ${changingEmail} OR EXISTS (SELECT 1 FROM auth.identities o WHERE o.user_id = u.id AND o.provider <> 'email') THEN 'blocked'
          ELSE 'unconfirmed'
        END AS state,
        to_json(ARRAY(SELECT jsonb_object_keys(CASE jsonb_typeof(u.raw_user_meta_data) WHEN 'object' THEN u.raw_user_meta_data ELSE '{}' END))) AS "metadataKeys"
      FROM auth.users u
      WHERE lower(u.email) = lower(${email}) AND u.is_sso_user = false
      LIMIT 1`),
  );
  return login ?? null;
}

/** Each one holds a database connection while Supabase answers, and an app has few of them. */
const AT_ONCE = 3;
let running = 0;

/**
 * The same, one at a time for an address: a second tab waits, then sees what the first one made.
 * The login is read once it is this one's turn, right before `work`, which has to end in seconds
 * (`inTime`). After 15 seconds of waiting, or with too many at once in this process, it throws
 * and nothing was done: they try again.
 */
export async function withInvitedLogin<T>(email: string, work: (login: InvitedLogin | null) => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) throw new Error("Too many logins from invites at once");
  running++;
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL lock_timeout = '15s'`);
      await withoutAddresses(() => tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('merchant-invite-login:' || lower(${email}), 0))`));
      return work(await readInvitedLogin(email, tx));
    });
  } finally {
    running--;
  }
}

/** Whether we ever sent this link, also when its invite is over. */
export async function isInviteLink(token: string, q: Queryable = db): Promise<boolean> {
  if (!isToken(token)) return false;
  return (await q.select({ id: merchantInviteLinks.inviteId }).from(merchantInviteLinks).where(eq(merchantInviteLinks.tokenHash, hashOf(token)))).length > 0;
}

/** The store that this person made from this very link, for a second tab or an answer that was lost. */
export async function storeFromInvite(token: string, userId: string, q: Queryable = db): Promise<{ subdomain: string } | null> {
  if (!isToken(token)) return null;
  const [store] = await q
    .select({ subdomain: sellers.subdomain })
    .from(merchantInviteLinks)
    .innerJoin(sellers, and(eq(sellers.id, userId), sql`${sellers.signupOrigin}->>'invite' = ${merchantInviteLinks.inviteId}::text`))
    .where(eq(merchantInviteLinks.tokenHash, hashOf(token)));
  return store ?? null;
}
