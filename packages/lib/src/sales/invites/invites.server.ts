/**
 * Merchants invited by a partner or by an employee of the sales team (ROADMAP.md F-202d,
 * 0251). Server-only. Who gets a merchant from an invite is in ./claims.server.
 *
 * - The link is only ever in the email. No function here answers a token, except
 *   `makeInviteToken` for the backend that writes the email.
 * - A partner never learns who has an account. An address with a store, one that asked for no
 *   more emails, one that bounced and one another partner invited get the same answer and the
 *   same row: "not delivered". Why is saved, and never leaves this file.
 * - The sender always comes from the session, never from the browser.
 */
import { and, count, db, desc, eq, inArray, merchantInvites, partners, salesMembers, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { z } from "zod";
import { cairoToday } from "../../products/preorder.lib";
import { isSwitchOn } from "../../stores/platform-switches.server";
import { parseInput, SalesError, withoutValues, type Queryable, type Tx } from "../access.server";
import { employedOn } from "../employment.server";
import { can, type SalesRole } from "../roles.lib";
import { hashOf, isToken, newToken } from "../token.server";
import {
  ALL_PARTNERS_INVITES_A_DAY, DAYS_BETWEEN_PARTNER_INVITES, INVITE_DAYS, INVITES_A_DAY, INVITES_PAGE_SIZE, partnerInviteSchema, teamInviteSchema,
  type InviteErrorCode, type InviteLocale, type InviteResult, type InviteRow, type InviteSender, type InviteState, type OpenInvite, type PartnerInviteInput, type TeamInviteInput,
} from "./invites.lib";

type Reason = "account" | "opted_out" | "bounced" | "other_partner" | "team";
/** What an employee hears. `other_partner` is never found for them. */
const TEAM_ANSWER = { account: "already_on_tallaby", opted_out: "opted_out", bounced: "bounced", team: "team_invited", other_partner: "not_allowed" } as const satisfies Record<Reason, InviteErrorCode>;

const OPEN_STATES = ["queued", "sent", "opened"];
const isOpen = sql<boolean>`(${inArray(merchantInvites.state, OPEN_STATES)} AND (${merchantInvites.expiresAt} IS NULL OR ${merchantInvites.expiresAt} > now()))`;
/** Its email went out, or will: the token is made just before that. */
const isEmailed = sql<boolean>`(${merchantInvites.tokenHash} IS NOT NULL OR ${merchantInvites.state} NOT IN ('not_delivered', 'cancelled'))`;
const isToday = sql<boolean>`${merchantInvites.createdAt} >= date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo'`;
const isRecent = sql<boolean>`${merchantInvites.createdAt} > now() - make_interval(days => ${DAYS_BETWEEN_PARTNER_INVITES})`;
const hasStore = (email: SQL) => sql<boolean>`EXISTS (SELECT 1 FROM sellers s JOIN auth.users au ON au.id = s.id WHERE lower(au.email) = ${email})`;

const mine = (sender: InviteSender) => and(eq(merchantInvites.senderKind, sender.kind), eq(merchantInvites.senderId, sender.id));
const refused = <T>(error: InviteErrorCode): InviteResult<T> => ({ ok: false, error });

/** Always in this order: the sender, the address, all partners. Another order would let two invites block each other. */
const lock = (tx: Tx, what: `sender:${string}` | `address:${string}` | "partners") =>
  tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`merchant-invite:${what}`}, 0))`);

const isOpenFor = (sender: InviteSender, tx: Tx) => isSwitchOn(sender.kind === "partner" ? "partners_open" : "sales_team_open", tx);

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

/** Why the email mustn't go out. One query with every question, so each answer takes the same time. */
async function reasonNotToSend(tx: Tx, sender: InviteSender, email: string): Promise<Reason | null> {
  const invited = (which: SQL | undefined) => sql<boolean>`EXISTS (SELECT 1 FROM ${merchantInvites} WHERE ${and(eq(merchantInvites.emailNormalized, email), which)})`;
  const others = and(eq(merchantInvites.senderKind, sender.kind), sql`${merchantInvites.senderId} <> ${sender.id}`);
  const [found] = await tx.execute<Record<"account" | "opted_out" | "bounced" | "others", boolean>>(sql`
    SELECT ${hasStore(sql`${email}`)} AS account,
           EXISTS (SELECT 1 FROM merchant_invite_opt_outs o WHERE o.email_hash = ${hashOf(email)}) AS opted_out,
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

/** Whether this sender, or all partners together, sent the day's last one. Read after the locks. */
async function dailyLimit(tx: Tx, sender: InviteSender): Promise<"daily_limit" | "busy_today" | null> {
  const [own] = await tx.select({ sent: count() }).from(merchantInvites).where(and(mine(sender), eq(merchantInvites.channel, "email"), isToday));
  if (own!.sent >= INVITES_A_DAY[sender.kind]) return "daily_limit";
  if (sender.kind !== "partner") return null;
  await lock(tx, "partners");
  const [all] = await tx
    .select({ sent: count() })
    .from(merchantInvites)
    .where(and(sql`${merchantInvites.senderKind} = 'partner' AND ${merchantInvites.channel} = 'email'`, isToday, isEmailed));
  return all!.sent >= ALL_PARTNERS_INVITES_A_DAY ? "busy_today" : null;
}

/**
 * Saves an invite. An email one waits as `queued` for the backend to send it, and a new one
 * ends the sender's older link to that address. What isn't sent is saved too, so every
 * address somebody checks is known and counts for the day.
 */
export async function createInvite(sender: InviteSender, input: PartnerInviteInput | TeamInviteInput, q: Queryable = db): Promise<InviteResult<{ inviteId: string }>> {
  try {
    const team = sender.kind === "employee" ? parseInput(teamInviteSchema, input) : null;
    const typed = team ? { ...team, channel: "email" as const, source: null } : parseInput(partnerInviteSchema, input);
    return await q.transaction(async (tx) => {
      if (!(await isOpenFor(sender, tx))) return refused("not_open");
      await lock(tx, `sender:${sender.id}`);
      const own = await senderEmails(tx, sender);
      if (!own) return refused("not_allowed");

      const base = { senderKind: sender.kind, senderId: sender.id, channel: typed.channel, merchantName: typed.merchantName, locale: typed.locale, source: typed.source };
      if (typed.channel === "whatsapp") {
        const [noted] = await tx.insert(merchantInvites).values({ ...base, state: "sent", sentAt: sql`now()` }).returning({ id: merchantInvites.id });
        return { ok: true, inviteId: noted!.id };
      }

      const email = typed.email.toLowerCase();
      if (own.includes(email)) return refused("own_address");
      await lock(tx, `address:${email}`);
      const limit = await dailyLimit(tx, sender);
      if (limit) return refused(limit);
      const toThem = and(mine(sender), eq(merchantInvites.emailNormalized, email));
      if (sender.kind === "partner") {
        const [recent] = await tx
          .select({ id: merchantInvites.id })
          .from(merchantInvites)
          .where(and(toThem, isRecent, sql`NOT (${merchantInvites.state} = 'cancelled' AND ${merchantInvites.tokenHash} IS NULL)`))
          .limit(1);
        if (recent) return refused("invited_recently");
      }

      const reason = await reasonNotToSend(tx, sender, email);
      // Also when there is a reason, and then without a row to change: the answer takes the same time.
      await tx
        .update(merchantInvites)
        .set({ state: "cancelled", endedAt: sql`now()`, updatedAt: sql`now()` })
        .where(and(toThem, inArray(merchantInvites.state, OPEN_STATES), sql`${reason === null}`));
      const [saved] = await tx
        .insert(merchantInvites)
        .values({
          ...base,
          ...(team && { businessName: team.businessName, phone: team.phone, notes: team.note }),
          email: typed.email,
          emailNormalized: email,
          expiresAt: sql`now() + make_interval(days => ${INVITE_DAYS[sender.kind]})`,
          state: reason ? "not_delivered" : "queued",
          notDeliveredReason: reason,
          endedAt: reason ? sql`now()` : null,
        })
        .returning({ id: merchantInvites.id });
      if (reason && sender.kind === "employee") return refused(TEAM_ANSWER[reason]);
      return { ok: true, inviteId: saved!.id };
    });
  } catch (error) {
    if (error instanceof SalesError && error.code === "invalid") return { ok: false, error: "invalid", fields: error.fields };
    throw withoutValues(error);
  }
}

/** Ends an open invite of this sender: its link stops working, and it gives them no merchant. */
export async function cancelInvite(sender: InviteSender, inviteId: string, q: Queryable = db): Promise<InviteResult> {
  if (!z.uuid().safeParse(inviteId).success) return refused("not_open_invite");
  return q.transaction(async (tx) => {
    if (!(await isOpenFor(sender, tx))) return refused("not_open");
    const done = await tx
      .update(merchantInvites)
      .set({ state: "cancelled", endedAt: sql`now()`, updatedAt: sql`now()` })
      .where(and(eq(merchantInvites.id, inviteId), mine(sender), isOpen))
      .returning({ id: merchantInvites.id });
    return done.length ? { ok: true } : refused("not_open_invite");
  });
}

/** The sender's own invites, newest first, 20 a page. */
export async function listInvites(sender: InviteSender, { page, state }: { page: number; state: InviteState | null }, q: Queryable = db): Promise<{ rows: InviteRow[]; total: number }> {
  const forTeam = sender.kind === "employee";
  const shown = sql<InviteState>`CASE
    WHEN ${merchantInvites.state} IN ('queued', 'sent', 'opened') AND ${merchantInvites.expiresAt} <= now() THEN 'expired'
    WHEN ${merchantInvites.state} = 'opened' AND ${!forTeam} THEN 'sent'
    ELSE ${merchantInvites.state} END`;
  const which = and(mine(sender), state ? sql`${shown} = ${state}` : undefined);
  const [all] = await q.select({ total: count() }).from(merchantInvites).where(which);
  const found = await q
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
    })
    .from(merchantInvites)
    .where(which)
    .orderBy(desc(merchantInvites.createdAt), desc(merchantInvites.id))
    .limit(INVITES_PAGE_SIZE)
    .offset((Math.max(1, Math.trunc(page) || 1) - 1) * INVITES_PAGE_SIZE);
  const rows = found.map(({ businessName, phone, note, ...row }): InviteRow => ({
    ...row,
    // The times would tell an email that bounced from one that was never sent.
    ...(row.state === "not_delivered" && { sentAt: null, remindedAt: null, expiresAt: null }),
    ...(forTeam && { team: { businessName, phone, note } }),
  }));
  return { rows, total: all!.total };
}

/* --------------------------------------------------------------- the link */

/**
 * A new token for the email of an open invite, which ends the one before; the end date stays.
 * Only the backend asks, right before it sends, and writes it only in that email. Null: the
 * invite isn't open any more, so nothing may be sent.
 */
export async function makeInviteToken(inviteId: string, q: Queryable = db): Promise<{ token: string } | null> {
  const token = newToken();
  const made = await q
    .update(merchantInvites)
    .set({ tokenHash: hashOf(token), updatedAt: sql`now()` })
    .where(and(eq(merchantInvites.id, inviteId), eq(merchantInvites.channel, "email"), isOpen))
    .returning({ id: merchantInvites.id });
  return made.length ? { token } : null;
}

/**
 * The invite of a link, for the page it opens. Never uses it up: only a sign-up does. One word
 * for every link that doesn't work. The first look is saved as `opened`.
 */
export async function readInvite(token: string, q: Queryable = db): Promise<OpenInvite | { state: "invalid" }> {
  if (!isToken(token)) return { state: "invalid" };
  const [found] = await q
    .select({
      id: merchantInvites.id,
      kind: sql<InviteSender["kind"]>`${merchantInvites.senderKind}`,
      partnerName: partners.name,
      memberName: salesMembers.name,
      email: merchantInvites.email,
      merchantName: merchantInvites.merchantName,
      businessName: merchantInvites.businessName,
      locale: sql<InviteLocale>`${merchantInvites.locale}`,
      openedAt: merchantInvites.openedAt,
    })
    .from(merchantInvites)
    .leftJoin(partners, and(eq(merchantInvites.senderKind, "partner"), eq(partners.id, merchantInvites.senderId), sql`${partners.status} <> 'closed'`))
    .leftJoin(salesMembers, and(eq(merchantInvites.senderKind, "employee"), eq(salesMembers.id, merchantInvites.senderId), employedOn(cairoToday())))
    .where(and(eq(merchantInvites.tokenHash, hashOf(token)), isOpen, sql`NOT ${hasStore(sql`${merchantInvites.emailNormalized}`)}`));
  const name = found?.kind === "partner" ? found.partnerName : found?.memberName;
  if (!found || !name) return { state: "invalid" };
  if (!found.openedAt) {
    await q
      .update(merchantInvites)
      .set({ state: "opened", openedAt: sql`now()`, updatedAt: sql`now()` })
      .where(and(eq(merchantInvites.id, found.id), inArray(merchantInvites.state, ["queued", "sent"])));
  }
  const { id: inviteId, kind, merchantName, businessName, locale } = found;
  return { state: "open", inviteId, from: { kind, name }, email: found.email!, merchantName, businessName, locale };
}
