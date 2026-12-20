import { randomUUID } from "node:crypto";
import { aiCreditLedger, db, eq, sellerAiCredits, sellers, sql } from "@workspace/db";
import { postStoreWalletEntry, STORE_WALLET_REFERENCE_TYPES, StoreWalletLimitError } from "@workspace/db/wallet";
import { aiCreditAllowance, isOlderPeriod, nextWeeklyCredits } from "./ai-credits.lib";
import { cairoWeekKey, CREDIT_PACK_CREDITS, CREDIT_PACK_USD_CENTS, effectivePlanId, minorToAmount, nextWeekResetAt } from "./billing.lib";
import { getOrderLock, trialDaysOver } from "./order-lock.server";
import type { PlanId } from "../plans";

/**
 * AI credits (ROADMAP.md F-57). One balance per seller account, shared by
 * everyone on it. 1 credit = 1 action. Weekly credits (reset Saturday 00:00
 * Cairo, every plan; kept in the `monthly_*` columns and `monthly_grant` ledger
 * rows, whose names predate the weekly switch of 2026-12-19) are spent first and
 * don't carry over; bought credits never expire. Every change is one UPDATE
 * guarded by its own WHERE, so parallel calls can't overspend, and the ledger's
 * unique claim makes each entry happen once. Server-only.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export type AiCreditStatus = {
  /** Weekly credits left this week. The name predates the weekly switch (2026-12-19). */
  monthlyRemaining: number;
  /** This week's allowance (`PLANS[plan].aiCreditsWeekly`, or the not-activated 3). The name predates the weekly switch. */
  monthlyAllowance: number;
  purchasedRemaining: number;
  total: number;
  /** When the weekly credits next reset (ISO): the next Saturday 00:00 Cairo, for every plan. */
  resetsAt: string;
  plan: PlanId;
  /** A Free seller on the smaller allowance until activated (order lock, F-68). */
  notActivated: boolean;
  /** Not activated and the trial's days are over: no AI request until a top-up, bought credits included (F-84i). */
  stopped: boolean;
};

/**
 * The order lock's answer for AI: `locked` is activation, not the grace window
 * (new accounts keep the small allowance until a top-up, F-84); `trialOver` stops
 * AI once the trial's days end (F-84i). Read before the transaction.
 */
async function aiLockState(sellerId: string): Promise<{ locked: boolean; trialOver: boolean }> {
  const lock = await getOrderLock(sellerId);
  return { locked: !lock.activated, trialOver: trialDaysOver(lock) };
}

/**
 * Moves the seller to the period (Cairo week) that applies now, once (`nextWeeklyCredits`
 * has the rules). `state` comes from getOrderLock (`aiLockState`), read before the
 * transaction so it never needs a second connection while this one is held. `now` decides
 * the week, so the status and its `resetsAt` always describe the same week.
 */
async function ensureCurrentPeriod(tx: Tx, sellerId: string, state: { locked: boolean; trialOver: boolean }, now: Date = new Date()) {
  const [seller] = await tx
    .select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil })
    .from(sellers)
    .where(eq(sellers.id, sellerId));
  if (!seller) throw new Error("Seller not found");
  const { plan, allowance, period, notActivated, stopped } = aiCreditAllowance({
    plan: effectivePlanId(seller),
    planExpiresAt: seller.planExpiresAt,
    locked: state.locked,
    trialOver: state.trialOver,
    week: cairoWeekKey(now),
  });
  const result = { plan, allowance, notActivated, stopped };

  await tx.insert(sellerAiCredits).values({ sellerId }).onConflictDoNothing();
  const own = eq(sellerAiCredits.sellerId, sellerId);
  const [seen] = await tx.select({ period: sellerAiCredits.monthlyPeriod, remaining: sellerAiCredits.monthlyRemaining }).from(sellerAiCredits).where(own);
  // A locked period loaded under an older, larger allowance is brought down to this one.
  const settled = (current: string | null, remaining: number) => current === period && !(notActivated && remaining > allowance);
  if (seen && settled(seen.period, seen.remaining)) return result;

  // Only on a change: the row lock makes one caller do the move, and the rest see it done.
  const [row] = await tx.select().from(sellerAiCredits).where(own).for("update");
  // A `now` from before Saturday 00:00 that lost the lock to a request already in the new week: never move back.
  if (!row || settled(row.monthlyPeriod, row.monthlyRemaining) || isOlderPeriod(row.monthlyPeriod, period)) return result;

  const next = nextWeeklyCredits({
    previousPeriod: row.monthlyPeriod,
    remaining: row.monthlyRemaining,
    nextPeriod: period,
    allowance,
    usedSinceGrant: await usedSinceFirstGrant(tx, sellerId, period),
  });
  await tx.update(sellerAiCredits).set({ monthlyRemaining: next, monthlyPeriod: period, updatedAt: sql`now()` }).where(own);

  // One `monthly_grant` row per period key, `reference` = the key (e.g. "free:w2026-12-19").
  // A key can come back in one week (a lock check failed open, then recovered, a plan change, or the cap above). The row
  // lock already makes this move happen once, so a repeat only needs its own reference.
  const monthlyDelta = next - row.monthlyRemaining;
  const claimed = await tx
    .insert(aiCreditLedger)
    .values({ sellerId, kind: "monthly_grant", monthlyDelta, reference: period })
    .onConflictDoNothing()
    .returning({ id: aiCreditLedger.id });
  if (claimed.length === 0) {
    await tx.insert(aiCreditLedger).values({ sellerId, kind: "monthly_grant", monthlyDelta, reference: `${period}#${randomUUID()}` });
  }
  return result;
}

/** Weekly credits used since this period key first loaded; null if it never has. */
async function usedSinceFirstGrant(tx: Tx, sellerId: string, period: string): Promise<number | null> {
  const [grant] = await tx
    .select({ at: aiCreditLedger.createdAt })
    .from(aiCreditLedger)
    .where(sql`${aiCreditLedger.sellerId} = ${sellerId} AND ${aiCreditLedger.kind} = 'monthly_grant' AND ${aiCreditLedger.reference} = ${period}`);
  if (!grant) return null;
  const [usage] = await tx
    .select({ used: sql<number>`coalesce(sum(-${aiCreditLedger.monthlyDelta}), 0)::int` })
    .from(aiCreditLedger)
    .where(sql`${aiCreditLedger.sellerId} = ${sellerId} AND ${aiCreditLedger.kind} IN ('use', 'refund') AND ${aiCreditLedger.createdAt} >= ${grant.at}`);
  return usage?.used ?? 0;
}

export async function getAiCreditStatus(sellerId: string): Promise<AiCreditStatus> {
  const state = await aiLockState(sellerId);
  const now = new Date();
  return db.transaction(async (tx) => {
    const { plan, allowance, notActivated, stopped } = await ensureCurrentPeriod(tx, sellerId, state, now);
    const [row] = await tx.select().from(sellerAiCredits).where(eq(sellerAiCredits.sellerId, sellerId));
    const monthly = row?.monthlyRemaining ?? 0;
    const purchased = row?.purchasedRemaining ?? 0;
    return {
      monthlyRemaining: monthly,
      monthlyAllowance: allowance,
      purchasedRemaining: purchased,
      // What the seller can use now: nothing while AI is stopped.
      total: stopped ? 0 : monthly + purchased,
      resetsAt: nextWeekResetAt(now).toISOString(),
      plan,
      notActivated,
      stopped,
    };
  });
}

export type AiCreditClaim = { ok: true; reference: string; credits: number } | { ok: false; error: "no_credits" };

/** The most one claim may take; a larger count is a bug in the caller. */
const MAX_CREDITS_PER_CLAIM = 100;

/** Takes 1 credit before an AI call. Give it back with refundAiCredit if the call doesn't complete. */
export async function claimAiCredit(sellerId: string, feature: string): Promise<AiCreditClaim> {
  return claimAiCredits(sellerId, feature, 1);
}

/**
 * Takes `count` credits at once (F-136), weekly first, then bought: all or nothing.
 * One ledger row holds both parts, so refundAiCredit gives back exactly what was taken.
 */
export async function claimAiCredits(sellerId: string, feature: string, count: number): Promise<AiCreditClaim> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_CREDITS_PER_CLAIM) {
    throw new RangeError(`claimAiCredits: count must be an integer 1..${MAX_CREDITS_PER_CLAIM}, got ${count}`);
  }
  const state = await aiLockState(sellerId);
  return db.transaction(async (tx) => {
    const { stopped } = await ensureCurrentPeriod(tx, sellerId, state);
    // The trial's days are over and the seller isn't activated: no AI request at all (F-84i).
    if (stopped) return { ok: false, error: "no_credits" } as const;
    const own = eq(sellerAiCredits.sellerId, sellerId);
    const [row] = await tx
      .select({ monthly: sellerAiCredits.monthlyRemaining, purchased: sellerAiCredits.purchasedRemaining })
      .from(sellerAiCredits)
      .where(own)
      .for("update");
    if (!row) return { ok: false, error: "no_credits" } as const;
    const fromMonthly = Math.min(Math.max(row.monthly, 0), count);
    const fromPurchased = count - fromMonthly;
    if (row.purchased < fromPurchased) return { ok: false, error: "no_credits" } as const;

    const taken = await tx
      .update(sellerAiCredits)
      .set({
        monthlyRemaining: sql`${sellerAiCredits.monthlyRemaining} - ${fromMonthly}`,
        purchasedRemaining: sql`${sellerAiCredits.purchasedRemaining} - ${fromPurchased}`,
        updatedAt: sql`now()`,
      })
      .where(
        // fromMonthly = 0 skips the monthly guard, so a negative monthly balance never blocks bought credits.
        sql`${sellerAiCredits.sellerId} = ${sellerId} AND (${fromMonthly} = 0 OR ${sellerAiCredits.monthlyRemaining} >= ${fromMonthly}) AND ${sellerAiCredits.purchasedRemaining} >= ${fromPurchased}`,
      )
      .returning({ id: sellerAiCredits.sellerId });
    if (taken.length === 0) return { ok: false, error: "no_credits" } as const;

    const reference = randomUUID();
    await tx.insert(aiCreditLedger).values({
      sellerId,
      kind: "use",
      monthlyDelta: 0 - fromMonthly,
      purchasedDelta: 0 - fromPurchased,
      feature,
      reference,
    });
    return { ok: true, reference, credits: count } as const;
  });
}

/** A failed or cached call costs nothing. Works once per claim (one or many credits); the credit is added back even when the claim was made in an earlier week (no reset check). */
export async function refundAiCredit(sellerId: string, reference: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [use] = await tx
      .select()
      .from(aiCreditLedger)
      .where(sql`${aiCreditLedger.sellerId} = ${sellerId} AND ${aiCreditLedger.kind} = 'use' AND ${aiCreditLedger.reference} = ${reference}`);
    if (!use) return;
    const claimed = await tx
      .insert(aiCreditLedger)
      .values({
        sellerId,
        kind: "refund",
        monthlyDelta: -use.monthlyDelta,
        purchasedDelta: -use.purchasedDelta,
        feature: use.feature,
        reference,
      })
      .onConflictDoNothing()
      .returning({ id: aiCreditLedger.id });
    if (claimed.length === 0) return;
    await tx
      .update(sellerAiCredits)
      .set({
        monthlyRemaining: sql`${sellerAiCredits.monthlyRemaining} + ${-use.monthlyDelta}`,
        purchasedRemaining: sql`${sellerAiCredits.purchasedRemaining} + ${-use.purchasedDelta}`,
        updatedAt: sql`now()`,
      })
      .where(eq(sellerAiCredits.sellerId, sellerId));
  });
}

export type BuyCreditsResult = { success: true; credits: number } | { success: false; error: "insufficient_balance" | "invalid" };

/** Buys packs from the wallet. The charge and the credits commit together; it can't take the wallet below zero. */
export async function buyAiCreditPacks(
  sellerId: string,
  actorId: string,
  packs: number,
  q: Queryable = db,
): Promise<BuyCreditsResult> {
  if (!Number.isInteger(packs) || packs < 1 || packs > 20) return { success: false, error: "invalid" };
  const credits = packs * CREDIT_PACK_CREDITS;
  const reference = randomUUID();
  try {
    await q.transaction(async (tx) => {
      await postStoreWalletEntry(tx as Tx, {
        sellerId,
        type: "service_charge",
        amount: `-${minorToAmount(packs * CREDIT_PACK_USD_CENTS)}`,
        currency: "USD",
        referenceType: STORE_WALLET_REFERENCE_TYPES.aiCredits,
        referenceId: reference,
        description: `AI credits: ${credits}`,
        metadata: { packs, credits },
        createdBy: actorId,
        enforceNegativeLimit: true,
      });
      await tx.insert(sellerAiCredits).values({ sellerId }).onConflictDoNothing();
      await tx
        .update(sellerAiCredits)
        .set({ purchasedRemaining: sql`${sellerAiCredits.purchasedRemaining} + ${credits}`, updatedAt: sql`now()` })
        .where(eq(sellerAiCredits.sellerId, sellerId));
      await tx.insert(aiCreditLedger).values({ sellerId, kind: "purchase", purchasedDelta: credits, reference, createdBy: actorId });
    });
    return { success: true, credits };
  } catch (error) {
    if (error instanceof StoreWalletLimitError) return { success: false, error: "insufficient_balance" };
    throw error;
  }
}
