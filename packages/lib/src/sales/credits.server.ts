/**
 * The waiting time and the decisions of bonus credits (ROADMAP.md F-202d, 0249).
 * Server-only.
 *
 * A `paying` credit waits `sales_settings.validation_days` from the payment. The daily run
 * approves it then, unless it is flagged: a flagged credit waits for an admin.
 */
import { and, asc, db, eq, isNull, ne, or, salesCredits, salesMembers, salesSettings, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import { parseInput, salesChange, SalesError, withoutValues, type Queryable, type Result, type Tx } from "./access.server";
import { closedMonths } from "./closed-months.server";
import { worked } from "./employment.server";
import { reasonText } from "./input.lib";
import { approveCreditTakenBack } from "./origin.server";
import { assertNotOwn } from "./plans.server";
import { sideSave } from "./side-save.server";

/** Whether the merchant deleted the account, or asked to. */
const leaving = (merchantId: SQL) => sql<boolean>`(
  NOT EXISTS (SELECT 1 FROM sellers s WHERE s.id = ${merchantId})
  OR EXISTS (SELECT 1 FROM seller_account_deletions x WHERE x.seller_id = ${merchantId} AND x.status <> 'cancelled'))`;

/** Whether the waiting time from `paidAt` is over at `now`. A day is 24 hours. Needs `sales_settings` in the query. */
const waited = (paidAt: SQL, now: SQL) => sql<boolean>`(${paidAt} + ${salesSettings.validationDays} * interval '24 hours' <= ${now})`;

/** How a credit for a payment starts when an admin's change gives it: by the same rule as the daily run. */
export async function firstState(tx: Tx, merchantId: string, paidAt: string): Promise<{ state: "pending" | "approved"; flag: "account_deletion" | null }> {
  const [row] = await tx
    .select({ leaving: leaving(sql`${merchantId}::uuid`), waited: waited(sql`${paidAt}::timestamptz`, sql`now()`) })
    .from(salesSettings);
  if (!row) throw new Error("sales_settings has no row");
  if (row.leaving) return { state: "pending", flag: "account_deletion" };
  return { state: row.waited ? "approved" : "pending", flag: null };
}

/**
 * Approves the credits whose waiting time is over, and flags those of merchants who are
 * leaving. A credit an admin has open is left for the next run. Returns how many it approved.
 */
export async function approveDueCredits(now: Date = new Date()): Promise<number> {
  const due = waited(sql`${salesCredits.eventAt}`, sql`${now.toISOString()}::timestamptz`);
  const gone = leaving(sql`${salesCredits.merchantAccountId}`);
  const undecided = and(eq(salesCredits.state, "pending"), isNull(salesCredits.flag));
  const waiting = await db
    .select({ id: salesCredits.id })
    .from(salesCredits)
    .innerJoin(salesSettings, eq(salesSettings.id, true))
    .where(and(undecided, or(due, gone)))
    .orderBy(asc(salesCredits.eventAt));
  let approved = 0;
  for (const { id } of waiting) {
    try {
      const done = await sideSave(db, async (tx) => {
        // Read again under the lock: an admin may have decided it since.
        const [credit] = await tx
          .select({ memberId: salesCredits.memberId, month: salesCredits.month, gone, due })
          .from(salesCredits)
          .innerJoin(salesSettings, eq(salesSettings.id, true))
          .where(and(eq(salesCredits.id, id), undecided))
          .for("update", { of: salesCredits, skipLocked: true });
        if (!credit || (!credit.gone && !credit.due)) return false;
        if ((await closedMonths(tx, credit.memberId)).has(credit.month)) return false;
        await tx
          .update(salesCredits)
          .set({ ...(credit.gone ? { flag: "account_deletion" } : { state: "approved", approvedAt: sql`now()` }), updatedAt: sql`now()` })
          .where(eq(salesCredits.id, id));
        return !credit.gone;
      });
      if (done) approved++;
    } catch (error) {
      // The next run tries this one again; the others don't wait for it.
      logServerError("sales", "credit approval failed", { creditId: id }, withoutValues(error));
    }
  }
  return approved;
}

const decideSchema = z.strictObject({
  creditId: z.uuid(),
  decision: z.enum(["approve", "reject", "reopen"]),
  /** Needed to reject and to reopen. */
  reason: z.string().trim().max(500).optional(),
  /** Why an employee gets a rejected credit back although a partner is rewarded for this merchant. */
  doubleReward: z.strictObject({ reason: reasonText }).optional(),
});
export type DecideCreditInput = z.input<typeof decideSchema>;

const DECIDED = { approve: "approved", reject: "rejected", reopen: "pending" } as const;

/**
 * An admin's decision on one credit. A reopened credit is only ever decided by an admin again.
 * Taking a rejection back while a partner is rewarded too is refused with `partner_earns`,
 * unless they approve both, as in `moveMerchant`.
 */
export async function decideCredit(actorId: string, input: DecideCreditInput, q: Queryable = db): Promise<Result<{ state: (typeof DECIDED)[keyof typeof DECIDED] }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { creditId, decision, reason, doubleReward } = parseInput(decideSchema, input);
    const [credit] = await tx.select().from(salesCredits).where(eq(salesCredits.id, creditId)).for("update");
    if (!credit) throw new SalesError("not_found");
    const [member] = await tx.select().from(salesMembers).where(eq(salesMembers.id, credit.memberId));
    if (member) await assertNotOwn(tx, actorId, member);
    const state = DECIDED[decision];
    if (credit.state === state) throw new SalesError("no_change");
    if (decision === "approve" && credit.state === "rejected") throw new SalesError("credit_rejected");
    if (decision !== "approve" && !reason) throw new SalesError("reason_missing");
    if ((await closedMonths(tx, credit.memberId)).has(credit.month)) throw new SalesError("month_closed");
    let approvesNow = false;
    if (decision === "reopen" && credit.state === "rejected") {
      if (!(await worked(tx, credit.memberId, new Date(credit.eventAt)))) throw new SalesError("not_employed");
      const live = and(eq(salesCredits.merchantAccountId, credit.merchantAccountId), eq(salesCredits.kind, credit.kind), ne(salesCredits.state, "rejected"));
      if ((await tx.$count(salesCredits, live)) > 0) throw new SalesError("credit_exists");
      approvesNow = member !== undefined && (await approveCreditTakenBack(tx, { actorId, merchantId: credit.merchantAccountId, member, doubleReward }));
    }

    const flag = decision === "reopen" ? "reopened" : null;
    await tx
      .update(salesCredits)
      .set({
        state,
        flag,
        reason: reason || credit.reason,
        outsideDays: false,
        approvedAt: decision === "approve" ? sql`now()` : null,
        ...(decision === "reopen" ? { decidedBy: null, decidedAt: null } : { decidedBy: actorId, decidedAt: sql`now()` }),
        updatedAt: sql`now()`,
      })
      .where(eq(salesCredits.id, creditId));
    await writeAdminAudit(tx, {
      actorId,
      sellerId: null,
      targetType: "sales_credit",
      targetId: creditId,
      action: "sales_credit_decided",
      before: { state: credit.state, flag: credit.flag },
      after: { state, flag, memberId: credit.memberId, merchantAccountId: credit.merchantAccountId, kind: credit.kind, month: credit.month, ...(approvesNow && { alsoRewardsPartner: true, doubleRewardReason: doubleReward?.reason }) },
      reason: reason || "Approved",
    });
    return { state };
  });
}
