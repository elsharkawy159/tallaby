/**
 * Merchants invited by a partner or by an employee of the sales team (ROADMAP.md F-202d,
 * 0251). Server-only. Who gets a merchant from an invite is in ./claims.server.
 *
 * - The link is only ever in the email. No function here answers a token, except
 *   `makeInviteToken` for the backend that writes the email.
 * - A partner never learns who has an account. An address with a store, one that asked for no
 *   more emails, one that bounced, one another partner invited and one the provider refused get
 *   the same answer and the same row as any other: "invited", until the merchant signs up, the
 *   partner cancels it or its 60 days are over. What became of the email is saved, and never
 *   leaves this file for a partner: no state, time, count, limit or button depends on it.
 * - The sender always comes from the session, never from the browser.
 * - Addresses are compared by their hash, which stays when the address itself is emptied.
 */
import { and, count, db, desc, eq, inArray, isNotNull, merchantInviteLinks, merchantInvites, partners, salesLeads, salesMembers, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import { z } from "zod";
import { pgCode } from "../../partners/partners.server";
import { cairoToday } from "../../products/preorder.lib";
import { isSwitchOn } from "../../stores/platform-switches.server";
import { parseInput, SalesError, withoutValues, type Queryable, type Tx } from "../access.server";
import { employedOn, worksHereToday } from "../employment.server";
import { forgetMerchantRequests } from "../forget-requests.server";
import { forgetMerchantLeads, leadsFollowInvites } from "../leads/system.server";
import { can, type SalesRole } from "../roles.lib";
import { sideSave } from "../side-save.server";
import { hashOf, isToken, newToken } from "../token.server";
import { signupEmailHash } from "./claims.server";
import {
  ALL_PARTNERS_INVITES_A_DAY, DAYS_BETWEEN_PARTNER_INVITES, INVITE_DAYS, INVITE_EMAIL_TRIES, INVITES_A_DAY, INVITES_PAGE_SIZE, partnerInviteSchema, teamInviteSchema, WHATSAPP_NOTES_A_DAY,
  WAITING_STATES,
  type InviteErrorCode, type InviteGroup, type InviteIndustry, type InviteLocale, type InviteResult, type InviteRow, type InviteSender, type InviteState, type OpenInvite, type PartnerInviteInput, type TeamInviteInput,
} from "./invites.lib";
import { inviterName } from "@workspace/plain-text";

type Reason = "account" | "opted_out" | "bounced" | "other_partner" | "team";
/** What an employee hears. `other_partner` is never found for them. */
const TEAM_ANSWER = { account: "already_on_tallaby", opted_out: "opted_out", bounced: "bounced", team: "team_invited", other_partner: "not_allowed" } as const satisfies Record<Reason, InviteErrorCode>;

/** How long an invite waits for each of its locks. */
const LOCK_WAIT = "3s";
/** Postgres stopped waiting for a lock. */
const LOCK_NOT_AVAILABLE = "55P03";

const OPEN_STATES = ["queued", "sent", "opened"];
const isOpen = sql<boolean>`(${inArray(merchantInvites.state, OPEN_STATES)} AND (${merchantInvites.expiresAt} IS NULL OR ${merchantInvites.expiresAt} > now()))`;
/** An email with its link was tried, and the provider didn't refuse it for certain. */
const hasLink = sql<boolean>`EXISTS (SELECT 1 FROM merchant_invite_links link WHERE link.invite_id = ${merchantInvites.id})`;
/** Its email went out, or may have, or will. One that bounced did; one that ended for another reason didn't. */
const isEmailed = sql<boolean>`(${merchantInvites.state} NOT IN ('not_delivered', 'cancelled') OR (${merchantInvites.state} = 'cancelled' OR ${merchantInvites.notDeliveredReason} = 'bounced') AND ${hasLink})`;
const isToday = sql<boolean>`${merchantInvites.createdAt} >= date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo'`;
const isRecent = sql<boolean>`${merchantInvites.createdAt} > now() - make_interval(days => ${DAYS_BETWEEN_PARTNER_INVITES})`;
/**
 * Whether the address, in lower case, has a store. Supabase Auth saves addresses in lower case,
 * and its unique index on them (`users_email_partial_key`) covers logins without SSO, which we
 * don't use: written like this the index is used. `lower(au.email)` would read the whole table,
 * and stop sooner for an account. The store is looked up also when nobody has the address.
 */
export const hasStore = (email: SQL) =>
  sql<boolean>`EXISTS (SELECT 1 FROM sellers s WHERE s.id = coalesce((SELECT au.id FROM auth.users au WHERE au.email = ${email} AND au.is_sso_user = false), '00000000-0000-0000-0000-000000000000'::uuid))`;

/** Also when a store signed up with the address and changed it since: it is still that merchant's. Looked up by `sellers_signup_email_idx`. */
export const hasOrHadStore = (email: string) =>
  sql<boolean>`(${hasStore(sql`${email}`)} OR EXISTS (SELECT 1 FROM sellers s WHERE s.signup_origin->>'emailHash' = ${hashOf(email)}))`;

const optedOut = (emailHash: SQL) => sql<boolean>`EXISTS (SELECT 1 FROM merchant_invite_opt_outs o WHERE o.email_hash = ${emailHash})`;

/** A failed query's message has its values, so also the address: only the code goes on. */
export async function withoutAddresses<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw withoutValues(error);
  }
}

const mine = (sender: InviteSender) => and(eq(merchantInvites.senderKind, sender.kind), eq(merchantInvites.senderId, sender.id));
const refused = <T>(error: InviteErrorCode): InviteResult<T> => ({ ok: false, error });

/** Always in this order: the sender, the address, all partners. Another order would let two invites block each other. */
const lock = (tx: Tx, what: `sender:${string}` | `address:${string}` | "partners") =>
  tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`merchant-invite:${what}`}, 0))`);

export const isOpenFor = (sender: Pick<InviteSender, "kind">, tx: Tx) => isSwitchOn(sender.kind === "partner" ? "partners_open" : "sales_team_open", tx);

/** A partner who works at Tallaby, by the rule that decides who gets a merchant: no invite of theirs could count for them. */
export const worksHere = async (sender: Pick<InviteSender, "kind" | "id">, tx: Tx): Promise<boolean> => sender.kind === "partner" && (await worksHereToday(sender.id, tx));

/** The sender's own addresses, or null when they can't invite today. */
async function senderEmails(tx: Tx, { kind, id }: InviteSender): Promise<string[] | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const login = (userId: SQL) => sql<string | null>`(SELECT au.email FROM auth.users au WHERE au.id = ${userId})`;
  if (kind === "partner") {
    const [row] = await tx
      .select({ status: partners.status, joinedAt: partners.termsAcceptedAt, login: login(sql`${partners.id}`) })
      .from(partners)
      .where(eq(partners.id, id));
    return row?.status === "active" && row.joinedAt ? lower(row.login) : null;
  }
  const [row] = await tx
    .select({ role: salesMembers.role, email: salesMembers.email, login: login(sql`${salesMembers.userId}`) })
    .from(salesMembers)
    .where(and(eq(salesMembers.id, id), eq(salesMembers.status, "active"), employedOn(cairoToday())));
  return row && can(row.role as SalesRole, "invites.send") ? lower(row.email, row.login) : null;
}
const lower = (...emails: (string | null)[]) => emails.flatMap((email) => (email ? [email.trim().toLowerCase()] : []));

/** Why the email mustn't go out. One query asks every question, also after a yes, and none reads a whole table: what is found changes the time by less than an answer varies by itself. */
async function reasonNotToSend(tx: Tx, sender: InviteSender, email: string): Promise<Reason | null> {
  const emailHash = hashOf(email);
  const invited = (which: SQL | undefined) => sql<boolean>`EXISTS (SELECT 1 FROM ${merchantInvites} WHERE ${and(eq(merchantInvites.emailHash, emailHash), which)})`;
  const others = and(eq(merchantInvites.senderKind, sender.kind), sql`${merchantInvites.senderId} <> ${sender.id}`);
  const [found] = await tx.execute<Record<"account" | "opted_out" | "bounced" | "others", boolean>>(sql`
    SELECT ${hasOrHadStore(email)} AS account,
           ${optedOut(sql`${emailHash}`)} AS opted_out,
           ${invited(eq(merchantInvites.notDeliveredReason, "bounced"))} AS bounced,
           ${
             sender.kind === "partner"
               ? invited(and(others, isEmailed, isRecent))
               : invited(and(others, isOpen, sql`EXISTS (SELECT 1 FROM ${salesMembers} WHERE ${salesMembers.id} = ${merchantInvites.senderId} AND ${employedOn(cairoToday())})`))
           } AS others`);
  if (found!.account) return "account";
  if (found!.opted_out) return "opted_out";
  if (found!.bounced) return "bounced";
  return found!.others ? (sender.kind === "partner" ? "other_partner" : "team") : null;
}

/** Whether this sender made the day's last one. Read under their lock. */
async function ownDayIsFull(tx: Tx, sender: InviteSender, channel: InviteRow["channel"]): Promise<boolean> {
  const [own] = await tx.select({ sent: count() }).from(merchantInvites).where(and(mine(sender), eq(merchantInvites.channel, channel), isToday));
  return own!.sent >= (channel === "whatsapp" ? WHATSAPP_NOTES_A_DAY : INVITES_A_DAY[sender.kind]);
}

/** Whether all partners together made the day's last one, emailed or not: a free place would tell that one wasn't. Their lock is held until the invite is saved, so ask this last. */
async function partnersDayIsFull(tx: Tx): Promise<boolean> {
  await lock(tx, "partners");
  const [all] = await tx
    .select({ sent: count() })
    .from(merchantInvites)
    .where(and(sql`${merchantInvites.senderKind} = 'partner' AND ${merchantInvites.channel} = 'email'`, isToday));
  return all!.sent >= ALL_PARTNERS_INVITES_A_DAY;
}

/**
 * Saves an invite. An email one waits as `queued` for the backend to send it; the sender's
 * older link to that address works until then, and one without an email yet ends now. What isn't sent is saved too, so every
 * address somebody checks is known and counts for the day.
 */
export async function createInvite(sender: InviteSender, input: PartnerInviteInput | TeamInviteInput, q: Queryable = db): Promise<InviteResult<{ inviteId: string }>> {
  try {
    const team = sender.kind === "employee" ? parseInput(teamInviteSchema, input) : null;
    const typed = team ? { ...team, channel: "email" as const, source: null } : parseInput(partnerInviteSchema, input);
    return await q.transaction(async (tx) => {
      if (!(await isOpenFor(sender, tx))) return refused("not_open");
      await tx.execute(sql`SELECT set_config('lock_timeout', ${LOCK_WAIT}, true)`);
      await lock(tx, `sender:${sender.id}`);
      const own = await senderEmails(tx, sender);
      if (!own) return refused("not_allowed");
      if (await worksHere(sender, tx)) return refused("works_here");

      const base = { senderKind: sender.kind, senderId: sender.id, channel: typed.channel, merchantName: typed.merchantName, locale: typed.locale, source: typed.source };
      if (typed.channel === "whatsapp") {
        // The answer to the first try was lost: it is saved already.
        const [before] = await tx.select({ id: merchantInvites.id }).from(merchantInvites).where(and(mine(sender), eq(merchantInvites.noteKey, typed.noteKey)));
        if (before) return { ok: true, inviteId: before.id };
        if (await ownDayIsFull(tx, sender, "whatsapp")) return refused("daily_limit");
        const [noted] = await tx.insert(merchantInvites).values({ ...base, state: "sent", sentAt: sql`now()`, noteKey: typed.noteKey }).returning({ id: merchantInvites.id });
        return { ok: true, inviteId: noted!.id };
      }

      const email = typed.email.toLowerCase();
      if (own.includes(email)) return refused("own_address");
      if (team?.leadId) {
        const [lead] = await tx.select({ emailKey: salesLeads.emailKey }).from(salesLeads).where(and(eq(salesLeads.id, team.leadId), eq(salesLeads.ownerMemberId, sender.id)));
        // Somebody else's is never told apart from none.
        if (!lead) return { ok: false, error: "invalid", fields: ["leadId"] };
        if (lead.emailKey !== email) return { ok: false, error: "invalid", fields: ["email"] };
      }
      if (await ownDayIsFull(tx, sender, "email")) return refused("daily_limit");
      await lock(tx, `address:${email}`);
      if (sender.kind === "partner") {
        const [recent] = await tx
          .select({ id: merchantInvites.id })
          .from(merchantInvites)
          // Also one that was cancelled or never sent: an exception would tell which it was.
          .where(and(mine(sender), eq(merchantInvites.emailHash, hashOf(email)), isRecent))
          .limit(1);
        if (recent) return refused("invited_recently");
      }

      const reason = await reasonNotToSend(tx, sender, email);
      // Also when there is a reason: the answer is the same, after the same questions.
      if (sender.kind === "partner" && (await partnersDayIsFull(tx))) return refused("busy_today");
      // Pressed twice: the one before has no email yet, so this one takes its place.
      const replaced = await tx
        .update(merchantInvites)
        .set({ state: "cancelled", endedAt: sql`now()`, updatedAt: sql`now()` })
        .where(and(mine(sender), eq(merchantInvites.emailHash, hashOf(email)), eq(merchantInvites.state, "queued"), sql`NOT ${hasLink}`, sql`${reason === null}`))
        .returning({ id: merchantInvites.id });
      const [saved] = await tx
        .insert(merchantInvites)
        .values({
          ...base,
          ...(team && {
            businessName: team.businessName,
            phone: team.phone,
            notes: team.note,
            industry: team.industry,
            website: team.website,
            socialLinks: team.socialLinks.join("\n") || null,
          }),
          email: typed.email,
          emailHash: hashOf(email),
          expiresAt: sql`now() + make_interval(days => ${INVITE_DAYS[sender.kind]})`,
          state: reason ? "not_delivered" : "queued",
          notDeliveredReason: reason,
          endedAt: reason ? sql`now()` : null,
        })
        .returning({ id: merchantInvites.id });
      if (reason && sender.kind === "employee") return refused(TEAM_ANSWER[reason]);
      // Its status follows when the email went out. `updated_at` stays, so an open form of the lead can still be saved.
      // Sent again without the lead: the lead of the one it replaces goes with it.
      const itsLead = team?.leadId ? and(eq(salesLeads.id, team.leadId), eq(salesLeads.ownerMemberId, sender.id)) : inArray(salesLeads.inviteId, replaced.map(({ id }) => id));
      if (team?.leadId || (team && replaced.length)) await tx.update(salesLeads).set({ inviteId: saved!.id }).where(itsLead);
      return { ok: true, inviteId: saved!.id };
    });
  } catch (error) {
    if (error instanceof SalesError && error.code === "invalid") return { ok: false, error: "invalid", fields: error.fields };
    if (pgCode(error) === LOCK_NOT_AVAILABLE) return refused("try_again");
    throw withoutValues(error);
  }
}

/**
 * What the sender's list calls an invite. For a partner's email only the sign-up, their own
 * cancel and the end date count. One that a newer email replaced also stays `invited`: they
 * didn't cancel it, and it would tell that the newer one went out.
 */
export const shownTo = (sender: Pick<InviteSender, "kind">) =>
  sender.kind === "partner"
    ? sql<InviteState>`CASE
    WHEN ${merchantInvites.state} = 'registered' THEN 'registered'
    WHEN ${merchantInvites.cancelledAt} IS NOT NULL THEN 'cancelled'
    WHEN ${merchantInvites.channel} = 'whatsapp' AND ${merchantInvites.createdAt} <= now() - make_interval(days => ${INVITE_DAYS.partner}) THEN 'old_note'
    WHEN ${merchantInvites.channel} = 'whatsapp' THEN 'noted'
    WHEN ${merchantInvites.expiresAt} <= now() THEN 'expired'
    ELSE 'invited' END`
    : sql<InviteState>`CASE
    WHEN ${merchantInvites.state} IN ('queued', 'sent', 'opened') AND ${merchantInvites.expiresAt} <= now() THEN 'expired'
    WHEN ${merchantInvites.state} = 'queued' AND ${merchantInvites.emailTries} >= ${INVITE_EMAIL_TRIES} THEN 'unconfirmed'
    ELSE ${merchantInvites.state} END`;
const waitsFor = (sender: Pick<InviteSender, "kind">) => inArray(shownTo(sender), [...WAITING_STATES]);

/**
 * Ends an invite that still waits: its links stop working, and it gives its sender no merchant.
 * A partner's one that wasn't delivered keeps its state and reason, which decide about later
 * invites to that address, and gets the same answer.
 */
export async function cancelInvite(sender: InviteSender, inviteId: string, q: Queryable = db): Promise<InviteResult> {
  if (!z.uuid().safeParse(inviteId).success) return refused("not_open_invite");
  return withoutAddresses(() =>
    q.transaction(async (tx) => {
      if (!(await isOpenFor(sender, tx))) return refused("not_open");
      const done = await tx
        .update(merchantInvites)
        .set({
          state: sql`CASE WHEN ${merchantInvites.state} = 'not_delivered' THEN 'not_delivered' ELSE 'cancelled' END`,
          endedAt: sql`coalesce(${merchantInvites.endedAt}, now())`,
          ...(sender.kind === "partner" && { cancelledAt: sql`now()` }),
          updatedAt: sql`now()`,
        })
        .where(and(eq(merchantInvites.id, inviteId), mine(sender), waitsFor(sender)))
        .returning({ id: merchantInvites.id });
      if (sender.kind === "employee") await leadsFollowInvites(tx, done);
      return done.length ? { ok: true } : refused("not_open_invite");
    }),
  );
}

/** The sender's own invites, newest first, 20 a page; a page past the end is the last one. `counts` are of all of them. */
export async function listInvites(
  sender: InviteSender,
  { page, state }: { page: number; state: InviteState | InviteGroup | null },
  q: Queryable = db,
): Promise<{ rows: InviteRow[]; total: number; counts: Record<InviteGroup, number> }> {
  const forTeam = sender.kind === "employee";
  const shown = shownTo(sender);
  const isWaiting = waitsFor(sender);
  const wanted = state === "waiting" ? isWaiting : state === "ended" ? sql`NOT ${isWaiting}` : state ? sql`${shown} = ${state}` : sql`true`;
  const [all] = await withoutAddresses(() =>
    q
      .select({ all: count(), total: sql<number>`(count(*) FILTER (WHERE ${wanted}))::int`, waiting: sql<number>`(count(*) FILTER (WHERE ${isWaiting}))::int` })
      .from(merchantInvites)
      .where(mine(sender)),
  );
  const { total, waiting } = all!;
  const at = Math.min(Math.max(1, Math.trunc(page) || 1), Math.max(1, Math.ceil(total / INVITES_PAGE_SIZE)));
  const found = await withoutAddresses(() => q
    .select({
      id: merchantInvites.id,
      channel: sql<InviteRow["channel"]>`${merchantInvites.channel}`,
      merchantName: merchantInvites.merchantName,
      email: merchantInvites.email,
      locale: sql<InviteLocale>`${merchantInvites.locale}`,
      source: merchantInvites.source,
      state: shown,
      createdAt: merchantInvites.createdAt,
      sentAt: merchantInvites.sentAt,
      remindedAt: merchantInvites.remindedAt,
      registeredAt: merchantInvites.registeredAt,
      expiresAt: merchantInvites.expiresAt,
      businessName: merchantInvites.businessName,
      phone: merchantInvites.phone,
      note: merchantInvites.notes,
      industry: sql<InviteIndustry | null>`${merchantInvites.industry}`,
      website: merchantInvites.website,
      socialLinks: merchantInvites.socialLinks,
    })
    .from(merchantInvites)
    .where(and(mine(sender), wanted))
    .orderBy(desc(merchantInvites.createdAt), desc(merchantInvites.id))
    .limit(INVITES_PAGE_SIZE)
    .offset((at - 1) * INVITES_PAGE_SIZE));
  const rows = found.map(({ businessName, phone, note, industry, website, socialLinks, ...row }): InviteRow => ({
    ...row,
    // Whether and when an email went out is for the team only.
    ...(!forTeam && { sentAt: null, remindedAt: null }),
    ...(row.state === "not_delivered" && { sentAt: null, remindedAt: null, expiresAt: null }),
    ...(forTeam && { team: { businessName, phone, note, industry, website, socialLinks: socialLinks?.split("\n") ?? [] } }),
  }));
  return { rows, total, counts: { waiting, ended: all!.all - waiting } };
}

/* --------------------------------------------------------------- the link */

/** Why an invite that was saved may not be emailed any more. */
async function reasonToEnd(tx: Tx, address: string | null): Promise<"account" | "opted_out" | null> {
  // Only an account that was deleted empties the address of an open invite.
  if (!address) return "account";
  const email = address.toLowerCase();
  const [found] = await tx.execute<{ account: boolean; opted_out: boolean }>(sql`SELECT ${hasOrHadStore(email)} AS account, ${optedOut(sql`${hashOf(email)}`)} AS opted_out`);
  return found!.account ? "account" : found!.opted_out ? "opted_out" : null;
}

/**
 * A new token for an email of an open invite. The ones before keep working, because nobody can
 * know which email arrived; all of them end with the invite, and the end date stays.
 * Only the backend asks, right before it sends, and writes it only in that email. Null:
 * nothing may be sent now. When the sender may not invite any more, or the address has a store
 * by now or asked for no more emails, an invite that still waits for its email ends here as
 * not delivered, so it keeps nobody else waiting. While the switch is off, or a partner works
 * here, it only waits.
 */
export async function makeInviteToken(inviteId: string, q: Queryable = db): Promise<{ token: string } | null> {
  return withoutAddresses(() =>
    q.transaction(async (tx) => {
      const [invite] = await tx
        .select({ kind: sql<InviteSender["kind"]>`${merchantInvites.senderKind}`, id: merchantInvites.senderId, email: merchantInvites.email, state: merchantInvites.state })
        .from(merchantInvites)
        .where(and(eq(merchantInvites.id, inviteId), eq(merchantInvites.channel, "email"), isOpen))
        .for("update");
      if (!invite || !(await isOpenFor(invite, tx)) || (await worksHere(invite, tx))) return null;
      const reason = (await senderEmails(tx, invite)) ? await reasonToEnd(tx, invite.email) : "not_allowed";
      if (reason) {
        if (invite.state === "queued") {
          await tx
            .update(merchantInvites)
            .set({ state: "not_delivered", notDeliveredReason: reason, endedAt: sql`now()`, updatedAt: sql`now()` })
            .where(eq(merchantInvites.id, inviteId));
          if (invite.kind === "employee") await leadsFollowInvites(tx, [{ id: inviteId }]);
        }
        return null;
      }
      const token = newToken();
      await tx.insert(merchantInviteLinks).values({ tokenHash: hashOf(token), inviteId });
      return { token };
    }),
  );
}

/**
 * The email of an invite went out: from now on it counts, and the sender's older open links
 * to that address end. The backend calls it right after each send; a second call changes
 * nothing, and what was opened or used stays so.
 */
export async function markInviteSent(inviteId: string, q: Queryable = db): Promise<void> {
  await withoutAddresses(() =>
    q.transaction(async (tx) => {
      const [invite] = await tx
        .update(merchantInvites)
        .set({
          sentAt: sql`coalesce(${merchantInvites.sentAt}, now())`,
          state: sql`CASE WHEN ${merchantInvites.state} = 'queued' THEN 'sent' ELSE ${merchantInvites.state} END`,
          // Its tries are over; the reminder counts its own.
          emailTries: sql`CASE WHEN ${merchantInvites.state} = 'queued' THEN 0 ELSE ${merchantInvites.emailTries} END`,
          nextEmailAt: sql`CASE WHEN ${merchantInvites.state} <> 'queued' THEN ${merchantInvites.nextEmailAt} END`,
          emailRef: sql`CASE WHEN ${merchantInvites.state} <> 'queued' THEN ${merchantInvites.emailRef} END`,
          emailRefAt: sql`CASE WHEN ${merchantInvites.state} <> 'queued' THEN ${merchantInvites.emailRefAt} END`,
          updatedAt: sql`now()`,
        })
        .where(and(eq(merchantInvites.id, inviteId), eq(merchantInvites.channel, "email")))
        .returning();
      // One that was cancelled meanwhile replaces nothing.
      if (!invite || !OPEN_STATES.includes(invite.state)) return;
      const older = await tx
        .update(merchantInvites)
        .set({ state: "cancelled", endedAt: sql`now()`, updatedAt: sql`now()` })
        .where(
          and(
            eq(merchantInvites.senderKind, invite.senderKind),
            eq(merchantInvites.senderId, invite.senderId),
            eq(merchantInvites.emailHash, invite.emailHash!),
            inArray(merchantInvites.state, OPEN_STATES),
            sql`(${merchantInvites.createdAt}, ${merchantInvites.id}) < (${invite.createdAt}::timestamptz, ${invite.id}::uuid)`,
          ),
        )
        .returning({ id: merchantInvites.id });
      if (invite.senderKind === "employee") await leadsFollowInvites(tx, [invite, ...older]);
    }),
  );
}

/**
 * The invite of a link, for the page it opens. Never uses it up: only a sign-up does. One word
 * for every link that doesn't work. The first look is saved as `opened`; it also proves that
 * the email went out, if that wasn't saved.
 */
export async function readInvite(token: string, q: Queryable = db): Promise<OpenInvite | { state: "invalid" }> {
  if (!isToken(token)) return { state: "invalid" };
  const [found] = await withoutAddresses(() => q
    .select({
      id: merchantInvites.id,
      kind: sql<InviteSender["kind"]>`${merchantInvites.senderKind}`,
      partnerName: partners.name,
      memberName: salesMembers.name,
      email: merchantInvites.email,
      merchantName: merchantInvites.merchantName,
      businessName: merchantInvites.businessName,
      locale: sql<InviteLocale>`${merchantInvites.locale}`,
      sentAt: merchantInvites.sentAt,
      openedAt: merchantInvites.openedAt,
    })
    .from(merchantInviteLinks)
    .innerJoin(merchantInvites, eq(merchantInvites.id, merchantInviteLinks.inviteId))
    .leftJoin(partners, and(eq(merchantInvites.senderKind, "partner"), eq(partners.id, merchantInvites.senderId), sql`${partners.status} <> 'closed'`))
    .leftJoin(salesMembers, and(eq(merchantInvites.senderKind, "employee"), eq(salesMembers.id, merchantInvites.senderId), employedOn(cairoToday())))
    .where(and(eq(merchantInviteLinks.tokenHash, hashOf(token)), isOpen, isNotNull(merchantInvites.email), sql`NOT ${hasStore(sql`lower(${merchantInvites.email})`)}`)));
  const name = found?.kind === "partner" ? found.partnerName : found?.memberName;
  if (!found || !name) return { state: "invalid" };
  if (!found.sentAt) await markInviteSent(found.id, q);
  if (!found.openedAt) {
    await withoutAddresses(() =>
      q
        .update(merchantInvites)
        .set({ state: "opened", openedAt: sql`now()`, updatedAt: sql`now()` })
        .where(and(eq(merchantInvites.id, found.id), inArray(merchantInvites.state, ["queued", "sent"]))),
    );
  }
  const { id: inviteId, kind, merchantName, businessName, locale } = found;
  return { state: "open", inviteId, from: { kind, name: inviterName(kind, name) }, email: found.email!, merchantName, businessName, locale };
}

/* ------------------------------------------------------------ forgetting */

/**
 * Empties the names, address, phone, note and web addresses of the merchants `s` in every invite, whoever sent it.
 * The hash stays, so the limits and who a merchant counts for stay as they were. One that another merchant used is theirs, also with the same address.
 */
export const forgetMerchants = (q: Queryable, which: SQL) =>
  q.execute(sql`
    UPDATE merchant_invites i SET email = NULL, merchant_name = NULL, business_name = NULL, phone = NULL, notes = NULL, industry = NULL, website = NULL, social_links = NULL, updated_at = now()
      FROM sellers s
     WHERE ${which} AND i.channel = 'email' AND num_nonnulls(i.email, i.merchant_name, i.business_name, i.phone, i.notes, i.industry, i.website, i.social_links) > 0
       AND (i.merchant_account_id = s.id
            OR i.merchant_account_id IS NULL
               AND (i.email_hash = ${signupEmailHash({ id: sql`s.id`, origin: sql`s.signup_origin` })}
                    OR i.email_hash = (SELECT encode(sha256(convert_to(lower(au.email), 'UTF8')), 'hex') FROM auth.users au WHERE au.id = s.id)))`);

/**
 * A merchant deleted their account: their names, address, phone and note go from every invite,
 * whoever sent it, from every lead and from what employees typed to ask for them. Runs in the
 * transaction that records the deletion and never stops it; the daily `emptyOldInvites` and `repairLeads` repeat it.
 */
export async function forgetInvitedMerchant(tx: Tx, merchantId: string): Promise<void> {
  try {
    await sideSave(tx, (sp) => forgetMerchants(sp, sql`s.id = ${merchantId}`));
  } catch (error) {
    logServerError("sales", "a deleted merchant is still named in invites", { merchantId }, withoutValues(error));
  }
  // Apart, so a lead somebody is saving doesn't keep the invites.
  await forgetMerchantLeads(tx, merchantId);
  await forgetMerchantRequests(tx, merchantId);
}
