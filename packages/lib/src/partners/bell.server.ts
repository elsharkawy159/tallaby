/**
 * A partner's bell, and the emails waiting to go (ROADMAP.md F-202a, 0242).
 * Server-only.
 *
 * `partner_notifications` holds both: the page reads the bell, the backend takes
 * the rows whose type has an email.
 */
import { and, db, desc, eq, isNull, partnerNotifications, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { pgCode } from "./partners.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type PartnerBell =
  | "merchant_signed_up"
  | "first_payment"
  | "commission_earned"
  | "identity_verified"
  | "identity_rejected"
  | "payout_paid"
  | "payout_rejected"
  | "trial_ending"
  | "terms_changed";
export type PartnerMailType = Exclude<PartnerBell, "commission_earned" | "trial_ending" | "terms_changed">;

/** The setting each email follows: `partners.email_merchants` or `partners.email_payouts`. */
const MERCHANT_EMAILS: PartnerMailType[] = ["merchant_signed_up", "first_payment"];
const PAYOUT_EMAILS: PartnerMailType[] = ["identity_verified", "identity_rejected", "payout_paid", "payout_rejected"];

export const PARTNER_BELLS_SHOWN = 50;
/** Also in the index `partner_notifications_mail_idx` (0243). */
const MAIL_ATTEMPTS = 3;
const MAIL_MAX_AGE_HOURS = 24;
/** Longer than sending one batch can take. */
const MAIL_CLAIM_MINUTES = 15;

/**
 * Whether the partner wants the email of `type`. Needs `partners p` in the query.
 * Never for a seller who didn't join: they can't reach the settings that switch it off.
 */
const wantsEmail = (type: ReturnType<typeof sql>) =>
  sql`(p.terms_accepted_at IS NOT NULL AND CASE WHEN ${type} IN ${MERCHANT_EMAILS} THEN p.email_merchants WHEN ${type} IN ${PAYOUT_EMAILS} THEN p.email_payouts ELSE false END)`;

/**
 * One bell for a partner; nothing for a closed account or an id with no partner.
 * A repeated `dedupeKey` changes nothing, except for `commission_earned`: its
 * `data` is `{ count, amount }`, which add up, and the bell is unread again.
 *
 * Runs in a savepoint and never throws: the sign-up, commission or decision it
 * tells about stays. `data` goes to the partner, so nothing they may not see.
 */
export async function ringPartner(
  tx: Tx,
  input: { partnerId: string; type: PartnerBell; data: Record<string, unknown>; dedupeKey: string },
): Promise<void> {
  const { partnerId, type, data, dedupeKey } = input;
  const onRepeat =
    type === "commission_earned"
      ? sql`DO UPDATE SET
          data = jsonb_build_object(
            'count', (partner_notifications.data->>'count')::int + (excluded.data->>'count')::int,
            'amount', ((partner_notifications.data->>'amount')::numeric + (excluded.data->>'amount')::numeric)::numeric(10,2)::text
          ),
          read_at = NULL,
          created_at = now()`
      : sql`DO NOTHING`;
  try {
    await tx.transaction(async (sp) => {
      // KEY SHARE is what the foreign key takes anyway. Taken here, it makes the bell wait for a close and then see it.
      // An email that is off now has no attempt left, so it isn't sent late when it is switched on again.
      await sp.execute(sql`
        INSERT INTO partner_notifications (partner_id, type, data, dedupe_key, email_attempts)
        SELECT p.id, ${type}, ${JSON.stringify(data)}::jsonb, ${dedupeKey}, CASE WHEN ${wantsEmail(sql`${type}::text`)} THEN 0 ELSE ${MAIL_ATTEMPTS}::int END
        FROM partners p
        WHERE p.id = ${partnerId} AND p.status <> 'closed'
        FOR KEY SHARE
        ON CONFLICT (partner_id, dedupe_key) ${onRepeat}
      `);
    });
  } catch (error) {
    // The code only: a database message can repeat what it refused, such as a name.
    logServerError("referrals", "partner bell failed", { type, partnerId, code: pgCode(error) });
  }
}

export type PartnerBellRow = { id: string; type: PartnerBell; data: Record<string, unknown>; read: boolean; createdAt: string };

export async function listPartnerBells(partnerId: string): Promise<PartnerBellRow[]> {
  const rows = await db
    .select()
    .from(partnerNotifications)
    .where(eq(partnerNotifications.partnerId, partnerId))
    .orderBy(desc(partnerNotifications.createdAt))
    .limit(PARTNER_BELLS_SHOWN);
  return rows.map((row) => ({ id: row.id, type: row.type as PartnerBell, data: row.data, read: row.readAt !== null, createdAt: row.createdAt }));
}

export async function markPartnerBellsRead(partnerId: string): Promise<void> {
  await db
    .update(partnerNotifications)
    .set({ readAt: sql`now()` })
    .where(and(eq(partnerNotifications.partnerId, partnerId), isNull(partnerNotifications.readAt)));
}

/** An email to send. `email` is the login's address: never log it. */
export type PartnerMail = {
  id: string;
  partnerId: string;
  type: PartnerMailType;
  data: Record<string, unknown>;
  name: string;
  locale: "ar" | "en";
  email: string;
};

/**
 * Takes emails to send, oldest first. Call `finishPartnerMail` after each send.
 *
 * What the two columns of a row say:
 *   emailed_at NULL                   waiting, or never to be sent (no attempt left)
 *   emailed_at set, email_attempts >0 taken at that time
 *   emailed_at set, email_attempts 0  sent
 *
 * SKIP LOCKED keeps two workers from taking the same row at the same moment, and
 * the saved time keeps the second away until the first has surely finished. A row
 * still only "taken" after 15 minutes failed, or its worker stopped, so it is
 * taken again: at most 3 times, and only in its first 24 hours. A worker that
 * stops between sending and `finishPartnerMail` leaves an email that goes twice,
 * unless the provider gets the row's id as its idempotency key.
 *
 * A row whose email isn't wanted, or whose login has no address, loses its
 * attempts instead, so switching it on again sends nothing old.
 */
export async function takePartnerMail(limit = 20): Promise<PartnerMail[]> {
  const rows = await db.execute<PartnerMail & { wanted: boolean }>(sql`
    WITH due AS (
      SELECT n.id, p.name, p.locale, au.email, ${wantsEmail(sql`n.type`)} AND coalesce(au.email, '') <> '' AS wanted
      FROM partner_notifications n
      JOIN partners p ON p.id = n.partner_id
      LEFT JOIN auth.users au ON au.id = n.partner_id
      WHERE n.type IN ${[...MERCHANT_EMAILS, ...PAYOUT_EMAILS]}
        AND n.created_at > now() - make_interval(hours => ${MAIL_MAX_AGE_HOURS}::int)
        AND n.email_attempts < ${MAIL_ATTEMPTS}
        AND (n.emailed_at IS NULL
          OR (n.email_attempts > 0 AND n.emailed_at < now() - make_interval(mins => ${MAIL_CLAIM_MINUTES}::int)))
      ORDER BY n.created_at
      LIMIT ${limit}
      FOR UPDATE OF n SKIP LOCKED
    )
    UPDATE partner_notifications n
    SET email_attempts = CASE WHEN due.wanted THEN n.email_attempts + 1 ELSE ${MAIL_ATTEMPTS}::int END,
        emailed_at = CASE WHEN due.wanted THEN now() ELSE n.emailed_at END
    FROM due
    WHERE n.id = due.id
    RETURNING n.id, n.partner_id AS "partnerId", n.type, n.data, due.name, due.locale, due.email, due.wanted
  `);
  return [...rows].filter((row) => row.wanted).map(({ id, partnerId, type, data, name, locale, email }) => ({ id, partnerId, type, data, name, locale, email }));
}

/**
 * How a send went. A failed one stays taken: the next try comes when its 15
 * minutes are over, so a short outage at the provider doesn't use up all three.
 */
export async function finishPartnerMail(id: string, sent: boolean): Promise<void> {
  if (!sent) return;
  await db.update(partnerNotifications).set({ emailedAt: sql`now()`, emailAttempts: 0 }).where(eq(partnerNotifications.id, id));
}
