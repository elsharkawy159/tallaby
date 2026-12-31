/**
 * Credits follow somebody's working days (ROADMAP.md F-202d, ruling S13). An admin who
 * changes a joining day or a last day changes which registrations and payments count, so
 * the credits change in the same transaction. Server-only; called after the new day is
 * saved, under the team's lock.
 */
import { and, desc, eq, merchantAcquisitionEvents, merchantAcquisitions, merchantFirstPayments, ne, salesCredits, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { SalesError, type Tx } from "./access.server";
import { closedMonths } from "./closed-months.server";
import { firstState } from "./credits.server";
import { creditOwner, notCreditable, ownerAt } from "./first-payment.server";
import { addCredit, claimLostSignUps } from "./origin.server";

/** On every credit this file removes, gives back or adds. `outside_days` marks a removed one, not these words. */
const REASON = "Working days changed";

/** The one unbroken range of Cairo days a change turns on or off, both ends included; `to` null: for good. */
export type ChangedDays = { from: string; to: string | null; counts: boolean };
export type CreditChange = { removed: number; added: number };

/** What the audit row of the change says: how many, never how much. */
export const creditCounts = ({ removed, added }: CreditChange) => ({ creditsRemoved: removed, creditsAdded: added });

/**
 * Days that stopped counting: the person's live credits of those days are rejected. Days
 * that count now: the credits removed that way come back, and those that were never made,
 * because the day was wrong, are made for the merchants the person had at that moment, or
 * would have had by their link or invite. A credit an admin rejected stays rejected, and somebody
 * else's live one stays theirs.
 * Throws `month_closed` when a day or a credit is in a final month.
 */
export async function creditChangedDays(tx: Tx, actorId: string, memberId: string, days: ChangedDays): Promise<CreditChange> {
  const closed = await closedMonths(tx, memberId);
  const assertOpen = (month: string) => {
    if (closed.has(month)) throw new SalesError("month_closed");
  };
  const [first, last] = [days.from.slice(0, 7), days.to?.slice(0, 7)];
  for (const month of closed) if (month >= first && (last === undefined || month <= last)) assertOpen(month);

  const within = (at: SQL | typeof salesCredits.eventAt) =>
    sql<boolean>`(${at} AT TIME ZONE 'Africa/Cairo')::date BETWEEN ${days.from}::date AND coalesce(${days.to}::date, 'infinity')`;
  if (!days.counts) {
    const removed = await tx
      .update(salesCredits)
      .set({ state: "rejected", outsideDays: true, reason: REASON, decidedBy: actorId, decidedAt: sql`now()`, approvedAt: null, updatedAt: sql`now()` })
      .where(and(eq(salesCredits.memberId, memberId), ne(salesCredits.state, "rejected"), within(salesCredits.eventAt)))
      .returning({ month: salesCredits.month });
    for (const { month } of removed) assertOpen(month);
    return { removed: removed.length, added: 0 };
  }
  return { removed: 0, added: (await giveBack(tx, actorId, memberId, within, assertOpen)) + (await addMissing(tx, actorId, memberId, within)) };
}

type Within = (at: SQL | typeof salesCredits.eventAt) => SQL<boolean>;

async function giveBack(tx: Tx, actorId: string, memberId: string, within: Within, assertOpen: (month: string) => void): Promise<number> {
  const out = await tx
    // The newest, should a merchant have two.
    .selectDistinctOn([salesCredits.merchantAccountId, salesCredits.kind])
    .from(salesCredits)
    .where(
      and(
        eq(salesCredits.memberId, memberId),
        eq(salesCredits.outsideDays, true),
        within(salesCredits.eventAt),
        sql`NOT EXISTS (SELECT 1 FROM sales_credits live WHERE live.merchant_account_id = ${salesCredits.merchantAccountId} AND live.kind = ${salesCredits.kind} AND live.state <> 'rejected')`,
      ),
    )
    .orderBy(salesCredits.merchantAccountId, salesCredits.kind, desc(salesCredits.createdAt));
  for (const credit of out) {
    assertOpen(credit.month);
    // One that waited for an admin when it was removed still does.
    const start = credit.flag
      ? { state: "pending", flag: credit.flag }
      : credit.kind === "registered"
        ? { state: "approved", flag: null }
        : await firstState(tx, credit.merchantAccountId, credit.eventAt);
    const approved = start.state === "approved";
    await tx
      .update(salesCredits)
      .set({
        ...start,
        outsideDays: false,
        approvedAt: approved ? sql`now()` : null,
        decidedBy: approved ? actorId : null,
        decidedAt: approved ? sql`now()` : null,
        updatedAt: sql`now()`,
      })
      .where(eq(salesCredits.id, credit.id));
  }
  return out.length;
}

/** The same questions as when the merchant registered or paid, for merchants who have been this person's. */
async function addMissing(tx: Tx, actorId: string, memberId: string, within: Within): Promise<number> {
  const by = { actorId, reason: REASON };
  const theirs = (merchantId: SQL) => sql`(
    EXISTS (SELECT 1 FROM ${merchantAcquisitions} a WHERE a.merchant_account_id = ${merchantId} AND a.owner_member_id = ${memberId})
    OR EXISTS (SELECT 1 FROM ${merchantAcquisitionEvents} e WHERE e.merchant_account_id = ${merchantId} AND ${memberId} IN (e.from_member_id, e.to_member_id)))`;
  // Somebody's live credit, or an admin's rejection: both are decided.
  const undecided = (merchantId: SQL, kind: "registered" | "paying") =>
    sql`NOT EXISTS (SELECT 1 FROM ${salesCredits} c WHERE c.merchant_account_id = ${merchantId} AND c.kind = ${kind} AND NOT c.outside_days)`;
  let added = 0;

  const claimed = await claimLostSignUps(tx, memberId, within(sql`${merchantAcquisitions.registeredAt}`));
  const registered = await tx.execute<{ id: string; at: string }>(sql`
    SELECT m.merchant_account_id AS id, m.registered_at::text AS at FROM ${merchantAcquisitions} m
     WHERE ${within(sql`m.registered_at`)} AND ${theirs(sql`m.merchant_account_id`)} AND ${undecided(sql`m.merchant_account_id`, "registered")}
     ORDER BY m.registered_at`);
  for (const { id, at } of registered) {
    if ((await ownerAt(tx, { merchantAccountId: id, at }))?.memberId !== memberId || (await notCreditable(tx, memberId, id))) continue;
    if (await addCredit(tx, { memberId, merchantId: id, kind: "registered", at, state: "approved", by })) added++;
  }

  // Nobody owned these when they paid, so a payment on any day the person worked is missing too.
  const lost = claimed.length ? sql`p.merchant_account_id IN (${sql.join(claimed.map((id) => sql`${id}`), sql`, `)})` : sql`false`;
  const paid = await tx.execute<{ id: string; top_up_id: string; at: string }>(sql`
    SELECT p.merchant_account_id AS id, p.top_up_id, p.credited_at::text AS at FROM ${merchantFirstPayments} p
     WHERE p.rewardable AND (${within(sql`p.credited_at`)} OR ${lost}) AND ${theirs(sql`p.merchant_account_id`)} AND ${undecided(sql`p.merchant_account_id`, "paying")}
     ORDER BY p.credited_at`);
  for (const { id, top_up_id: topUpId, at } of paid) {
    if (await creditOwner(tx, { merchantAccountId: id, topUpId, creditedAt: at }, { memberId, by })) added++;
  }
  return added;
}
