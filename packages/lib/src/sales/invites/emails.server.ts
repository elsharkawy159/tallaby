/**
 * The emails of merchants' invites (ROADMAP.md F-202d, 0252): which are due, their links, what
 * became of them, the way out, and emptying what is old. Server-only; the backend's
 * merchant-invites.ts writes and sends them.
 *
 * - A worker takes an invite before it sends, so two of them never write to the same person.
 * - Each try has its own link, and all of them work until the invite ends.
 * - A try whose answer was lost is repeated under the same `reference`, so the provider doesn't
 *   send a second email. A certain refusal, or a day without a try, gives the next one a new one.
 * - One whose last try got no answer may have arrived: it stays open, and isn't tried again.
 * - Only the newest try may write.
 * - No answer here has an address, except the one the backend needs to send to.
 */
import { and, db, eq, isNull, merchantInviteLinks, merchantInviteOptOuts, merchantInvites, merchantInviteStopLinks, sql } from "@workspace/db";
import { isSwitchOn } from "../../stores/platform-switches.server";
import type { Queryable } from "../access.server";
import { endOldRequests } from "../forget-requests.server";
import { leadsFollowInvites } from "../leads/system.server";
import { dailyStep, noteCleanup } from "../side-save.server";
import { hashOf, isToken, newToken } from "../token.server";
import { forgetMerchants, isOpenFor, makeInviteToken, markInviteSent, withoutAddresses, worksHere } from "./invites.server";
import { INVITE_DETAILS_DAYS, INVITE_EMAIL_TRIES, REMINDER_AFTER_DAYS, type InviteLocale, type InviteSender } from "./invites.lib";
import { inviterName } from "@workspace/plain-text";

export type InviteMail = {
  inviteId: string;
  kind: "invite" | "reminder";
  from: InviteSender["kind"];
  /** Empty: a partner's name that looks like Tallaby's own. */
  senderName: string;
  merchantName: string | null;
  locale: InviteLocale;
  expiresAt: string;
  /** This one included. More than INVITE_EMAIL_TRIES: nothing is sent, only whether the last try went out is looked up. */
  tries: number;
  /** `email_deliveries.reference_id` of this try. */
  reference: string;
  /** A try before had the same reference: nobody knows whether its email went out. */
  again: boolean;
};

/**
 * Resend remembers a key for 24 hours from the email that used it, and nobody knows which try
 * that was: so counted from the last one.
 */
const KEEPS_REFERENCE = sql`(i.email_ref IS NOT NULL AND i.email_ref_at > now() - interval '23 hours')`;
/** Before the next try: 15 minutes, 1 hour, 4 hours, then 16 each time: 10 tries take 4 days and 5 hours. */
const WAIT_MINUTES = sql`least(960, 15 * power(4, i.email_tries))::int`;

/**
 * Takes the emails that are due: invites that wait, then partners' reminders, the oldest first.
 * Each comes back only after its wait, so a worker that dies keeps none. Nothing for senders
 * whose switch is off: those wait.
 */
export async function takeInviteMail(limit: number, q: Queryable = db): Promise<InviteMail[]> {
  const [partnersOpen, teamOpen] = [await isSwitchOn("partners_open", q), await isSwitchOn("sales_team_open", q)];
  if (!partnersOpen && !teamOpen) return [];
  const taken = await withoutAddresses(() =>
    q.execute<Omit<InviteMail, "senderName"> & { name: string }>(sql`
      WITH due AS (
        SELECT i.id, i.state, i.email_ref
          FROM merchant_invites i
         WHERE i.channel = 'email' AND i.expires_at > now() AND (i.next_email_at IS NULL OR i.next_email_at <= now())
           AND (i.sender_kind = 'partner' AND ${partnersOpen} OR i.sender_kind = 'employee' AND ${teamOpen})
           AND i.email_tries <= ${INVITE_EMAIL_TRIES}
           AND (i.state = 'queued'
                OR i.sender_kind = 'partner' AND i.state IN ('sent', 'opened') AND i.reminded_at IS NULL
                   AND i.sent_at <= now() - make_interval(days => ${REMINDER_AFTER_DAYS}))
         ORDER BY i.state = 'queued' DESC, i.created_at, i.id
         LIMIT ${limit}
           FOR UPDATE SKIP LOCKED)
      UPDATE merchant_invites i
         SET email_tries = i.email_tries + 1, next_email_at = now() + make_interval(mins => ${WAIT_MINUTES}), updated_at = now(),
             email_ref = CASE WHEN ${KEEPS_REFERENCE} THEN i.email_ref ELSE gen_random_uuid() END,
             email_ref_at = now()
        FROM due
       WHERE i.id = due.id
      RETURNING i.id AS "inviteId", CASE WHEN due.state = 'queued' THEN 'invite' ELSE 'reminder' END AS kind, i.sender_kind AS "from",
                coalesce(CASE i.sender_kind WHEN 'partner' THEN (SELECT p.name FROM partners p WHERE p.id = i.sender_id) ELSE (SELECT m.name FROM sales_members m WHERE m.id = i.sender_id) END, '') AS name,
                i.merchant_name AS "merchantName", i.locale, i.expires_at AS "expiresAt", i.email_tries AS tries,
                i.email_ref AS reference, i.email_ref IS NOT DISTINCT FROM due.email_ref AS again`),
  );
  return [...taken].map(({ name, ...mail }) => ({ ...mail, senderName: inviterName(mail.from, name) ?? "" }));
}

const newest = (mail: InviteMail) => and(eq(merchantInvites.id, mail.inviteId), eq(merchantInvites.emailRef, mail.reference), eq(merchantInvites.emailTries, mail.tries));

/**
 * The address and the links of the email, right before it is sent. Null: send nothing. An
 * invite that may not go out any more has ended by then, and a reminder isn't tried again;
 * when only the switch went off, or a partner works here now, the try is given back. The second
 * is asked again a day later: what still waits goes out if they leave the team in time.
 */
export async function prepareInviteMail(mail: InviteMail, q: Queryable = db): Promise<{ to: string; token: string; stopToken: string } | null> {
  return withoutAddresses(() =>
    q.transaction(async (tx) => {
      const [invite] = await tx.select({ sender: merchantInvites.senderId, email: merchantInvites.email, emailHash: merchantInvites.emailHash }).from(merchantInvites).where(newest(mail)).for("update");
      if (!invite) return null;
      const made = await makeInviteToken(mail.inviteId, tx);
      if (!made) {
        const open = await isOpenFor({ kind: mail.from }, tx);
        const works = await worksHere({ kind: mail.from, id: invite.sender }, tx);
        await tx
          .update(merchantInvites)
          .set(open && !works ? { emailTries: INVITE_EMAIL_TRIES + 1 } : { emailTries: mail.tries - 1, nextEmailAt: works ? sql`now() + interval '1 day'` : null })
          .where(newest(mail));
        return null;
      }
      const stopToken = newToken();
      await tx.insert(merchantInviteStopLinks).values({ tokenHash: hashOf(stopToken), emailHash: invite.emailHash! });
      return { to: invite.email!, token: made.token, stopToken };
    }),
  );
}

/** The provider took it. A second call changes nothing. */
export async function finishInviteMail(mail: Pick<InviteMail, "inviteId" | "kind">, q: Queryable = db): Promise<void> {
  if (mail.kind === "invite") return markInviteSent(mail.inviteId, q);
  await withoutAddresses(() =>
    q
      .update(merchantInvites)
      .set({ remindedAt: sql`now()`, updatedAt: sql`now()` })
      .where(and(eq(merchantInvites.id, mail.inviteId), isNull(merchantInvites.remindedAt))),
  );
}

/**
 * The provider refused this try for certain: its `token` is in nobody's mailbox, so that link
 * goes. After the last try a reminder is left out, and an invite ends as not delivered, unless a
 * link of a try before is left: that one may have arrived.
 */
export async function failInviteMail(mail: InviteMail, token: string, q: Queryable = db): Promise<void> {
  const last = mail.tries >= INVITE_EMAIL_TRIES;
  await withoutAddresses(async () => {
    await q.delete(merchantInviteLinks).where(eq(merchantInviteLinks.tokenHash, hashOf(token)));
    const ends = last && mail.kind === "invite" && !(await q.select({ id: merchantInviteLinks.inviteId }).from(merchantInviteLinks).where(eq(merchantInviteLinks.inviteId, mail.inviteId)).limit(1)).length;
    await q
      .update(merchantInvites)
      .set({
        updatedAt: sql`now()`,
        // A try before may still have gone out under this reference: then it stays.
        ...(!mail.again && { emailRef: null, emailRefAt: null }),
        ...(last && mail.kind === "reminder" && { emailTries: INVITE_EMAIL_TRIES + 1 }),
        ...(ends && { state: "not_delivered", notDeliveredReason: "failed", endedAt: sql`now()` }),
      })
      // One that was opened, used or cancelled meanwhile stays as it is.
      .where(and(newest(mail), mail.kind === "invite" ? eq(merchantInvites.state, "queued") : sql`${merchantInvites.state} IN ('sent', 'opened')`));
    if (ends && mail.from === "employee") await leadsFollowInvites(q, [{ id: mail.inviteId }]);
  });
}

/**
 * What the provider said after it took the email. `bounced`: there is no such mailbox.
 * `complained`: the reader called it spam, so they get no invite from anybody again. `failed`:
 * it was never sent on, unless it was opened: then the email did arrive, and the invite stays.
 * A merchant who signed up keeps their invite.
 */
export async function endInviteByProvider(inviteId: string, what: "bounced" | "complained" | "failed", q: Queryable = db): Promise<void> {
  await withoutAddresses(() =>
    q.transaction(async (tx) => {
      const [invite] = await tx.select({ emailHash: merchantInvites.emailHash, kind: merchantInvites.senderKind }).from(merchantInvites).where(eq(merchantInvites.id, inviteId)).for("update");
      if (!invite?.emailHash) return;
      if (what === "complained") await tx.insert(merchantInviteOptOuts).values({ emailHash: invite.emailHash }).onConflictDoNothing();
      await tx
        .update(merchantInvites)
        .set({
          state: "not_delivered",
          notDeliveredReason: what === "failed" ? "failed" : "bounced",
          endedAt: sql`coalesce(${merchantInvites.endedAt}, now())`,
          updatedAt: sql`now()`,
        })
        .where(and(eq(merchantInvites.id, inviteId), what === "failed" ? sql`${merchantInvites.state} IN ('queued', 'sent')` : sql`${merchantInvites.state} <> 'registered'`));
      if (invite.kind === "employee") await leadsFollowInvites(tx, [{ id: inviteId }]);
    }),
  );
}

/**
 * "Don't email me again", with the token of any email of an invite: no more from anybody, also
 * later. Says only whether there is such a link. The invites they have keep working.
 */
export async function stopInvites(token: string, q: Queryable = db): Promise<boolean> {
  if (!isToken(token)) return false;
  return withoutAddresses(async () => {
    const [link] = await q.select({ emailHash: merchantInviteStopLinks.emailHash }).from(merchantInviteStopLinks).where(eq(merchantInviteStopLinks.tokenHash, hashOf(token)));
    if (!link) return false;
    await q.insert(merchantInviteOptOuts).values(link).onConflictDoNothing();
    return true;
  });
}

/** When an email invite ended, as its sender sees it. */
const ENDED = sql`coalesce(registered_at, CASE sender_kind WHEN 'partner' THEN cancelled_at ELSE ended_at END, expires_at)`;
const BATCH = 500;
/** A day's work at most: what is left waits for tomorrow. */
const BATCHES = 20;

/**
 * Every day: empties what is known of a person 90 days after their invite ended, or after a
 * partner's WhatsApp note was made, and what a deleted merchant's invites still say when that
 * failed on the day. A partner's email invite ends for them with the sign-up, their own cancel or
 * its end date: counted from a bounce, the emptied row would tell of it. Then the links of what
 * ended 90 days ago, and the address in the records of those emails. Hashes of addresses, times
 * and states stay, and so do the "Don't email me again" links. Returns how many invites it emptied.
 * Each part runs by itself: one that fails is logged, shows in Admin › To do, and waits for
 * tomorrow alone. So it takes no transaction: there one failure would undo them all.
 */
export async function emptyOldInvites(): Promise<number> {
  let emptied = 0;
  let allDone = true;
  const step = async (name: string, run: () => Promise<unknown>) => {
    if (!(await dailyStep(name, run))) allDone = false;
  };
  await step("old invites", async () => {
    for (let batch = 0; batch < BATCHES; batch++) {
      const done = await db.execute(sql`
        UPDATE merchant_invites SET merchant_name = NULL, business_name = NULL, email = NULL, phone = NULL, notes = NULL, industry = NULL, website = NULL, social_links = NULL, updated_at = now()
         WHERE id IN (
           SELECT id FROM merchant_invites
            WHERE num_nonnulls(merchant_name, business_name, email, phone, notes, industry, website, social_links) > 0
              AND CASE channel WHEN 'whatsapp' THEN created_at ELSE ${ENDED} END < now() - make_interval(days => ${INVITE_DETAILS_DAYS})
            LIMIT ${BATCH}
              FOR UPDATE SKIP LOCKED)
        RETURNING id`);
      emptied += done.length;
      if (done.length < BATCH) break;
    }
  });
  await step("invites of deleted merchants", () => forgetMerchants(db, sql`s.id IN (SELECT gone.seller_id FROM seller_account_deletions gone WHERE gone.status = 'pending')`));
  if (!(await endOldRequests(db))) allDone = false;
  await step("old links", () =>
    db.execute(sql`
      DELETE FROM merchant_invite_links link USING merchant_invites i
       WHERE i.id = link.invite_id AND ${ENDED} < now() - make_interval(days => ${INVITE_DETAILS_DAYS})`),
  );
  await step("addresses in email records", async () => {
    for (let batch = 0; batch < BATCHES; batch++) {
      const erased = await db.execute(sql`
        WITH old AS (
          UPDATE email_deliveries SET recipient = 'erased', error_message = NULL, updated_at = now()
           WHERE id IN (
             SELECT mail.id FROM email_deliveries mail
              WHERE mail.email_type IN ('merchant_invite', 'merchant_invite_reminder') AND mail.recipient <> 'erased'
                AND NOT EXISTS (SELECT 1 FROM merchant_invites i WHERE i.id::text = mail.metadata->>'inviteId' AND i.email IS NOT NULL)
              LIMIT ${BATCH})
          RETURNING id, resend_email_id),
        events AS (
          UPDATE email_events SET payload = NULL WHERE resend_email_id IN (SELECT resend_email_id FROM old))
        SELECT id FROM old`);
      if (erased.length < BATCH) break;
    }
  });
  // An email whose answer was lost has no record: its tag says whose it was.
  await step("addresses in email events", () =>
    db.execute(sql`
      UPDATE email_events e SET payload = NULL
       WHERE e.payload->'data'->'tags'->>'invite_id' IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM merchant_invites i WHERE i.id::text = e.payload->'data'->'tags'->>'invite_id' AND i.email IS NOT NULL)`),
  );
  await noteCleanup("invites", allDone);
  return emptied;
}
