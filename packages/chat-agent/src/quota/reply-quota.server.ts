import type { AiQuota } from "@workspace/agent/core";
import { and, count, db, eq, gte, lt, ne, sql, storeChatClaims, storeChatPeriods } from "@workspace/db";
import { readSellerPlan } from "../settings/settings.server";
import type { ChatScope } from "../sites/chat-scope";
import { cairoDayStart, dailyCapFor, replyAllowance } from "./period.lib";

/**
 * Tallaby Chat's replies as the core's quota. The account's stores share one
 * count a month; each store also has a cap a day. A claim is one row per message
 * (`turnId`), so sending it again takes nothing, and the count changes only in
 * the transaction that changes the claim. AI credits are never touched.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type ReplyStatus = {
  used: number;
  limit: number;
  left: number;
  resetsAt: Date | null;
  usedToday: number;
  dailyCap: number;
  /** Why no AI reply can start now, or null. */
  closed: "no_replies" | "daily_cap" | null;
};

export type ReplyQuota = AiQuota & {
  /** The shopper has the answer: the reply is used. */
  settle(turnId: string): Promise<void>;
  /** The answer turned out to be free ("ask on WhatsApp"), or wasn't saved. */
  giveBack(turnId: string): Promise<void>;
  status(): Promise<ReplyStatus>;
};

class NothingLeft extends Error {}

export function createReplyQuota(input: ChatScope & { dailyCap: number | null; now?: () => Date }): ReplyQuota {
  const { accountId, siteId, now = () => new Date() } = input;
  const ownClaim = and(eq(storeChatClaims.siteId, siteId), eq(storeChatClaims.accountId, accountId));

  const usedToday = async (client: Pick<Tx, "select">, at: Date) => {
    const [row] = await client
      .select({ value: count() })
      .from(storeChatClaims)
      .where(and(ownClaim, ne(storeChatClaims.state, "returned"), gte(storeChatClaims.createdAt, cairoDayStart(at).toISOString())));
    return row?.value ?? 0;
  };

  /** Takes the claim's row for this turn. False when the turn already holds a reply. */
  const takeClaim = async (tx: Tx, turnId: string, period: string, at: Date): Promise<{ id: string; fresh: boolean }> => {
    const createdAt = at.toISOString();
    const [made] = await tx.insert(storeChatClaims).values({ accountId, siteId, turnId, period, createdAt }).onConflictDoNothing().returning({ id: storeChatClaims.id });
    if (made) return { id: made.id, fresh: true };
    const thisTurn = and(ownClaim, eq(storeChatClaims.turnId, turnId));
    // Sent again after a failure: the claim given back is taken again.
    const [again] = await tx.update(storeChatClaims).set({ state: "open", period, createdAt }).where(and(thisTurn, eq(storeChatClaims.state, "returned"))).returning({ id: storeChatClaims.id });
    if (again) return { id: again.id, fresh: true };
    const [held] = await tx.select({ id: storeChatClaims.id }).from(storeChatClaims).where(thisTurn);
    if (!held) throw new Error("store_chat: the turn belongs to another account");
    return { id: held.id, fresh: false };
  };

  const finish = (which: ReturnType<typeof and>, state: "spent" | "returned") =>
    db.transaction(async (tx) => {
      const [claim] = await tx.update(storeChatClaims).set({ state }).where(and(ownClaim, which, eq(storeChatClaims.state, "open"))).returning({ period: storeChatClaims.period });
      if (!claim || state === "spent") return;
      await tx
        .update(storeChatPeriods)
        .set({ used: sql`greatest(${storeChatPeriods.used} - 1, 0)`, updatedAt: sql`now()` })
        .where(and(eq(storeChatPeriods.accountId, accountId), eq(storeChatPeriods.period, claim.period)));
    });

  return {
    async claim(turnId) {
      const at = now();
      try {
        return await db.transaction(async (tx) => {
          const { period, limit } = replyAllowance(await readSellerPlan(accountId, at, tx), at);
          const claim = await takeClaim(tx, turnId, period, at);
          if (!claim.fresh) return { ok: true as const, claimId: claim.id };
          await tx.insert(storeChatPeriods).values({ accountId, period }).onConflictDoNothing();
          const [taken] = await tx
            .update(storeChatPeriods)
            .set({ used: sql`${storeChatPeriods.used} + 1`, updatedAt: sql`now()` })
            .where(and(eq(storeChatPeriods.accountId, accountId), eq(storeChatPeriods.period, period), lt(storeChatPeriods.used, limit)))
            .returning({ used: storeChatPeriods.used });
          // The row above is locked until the end, so the seller's claims are counted one at a time. This one is included.
          if (!taken || (await usedToday(tx, at)) > dailyCapFor(limit, input.dailyCap)) throw new NothingLeft();
          return { ok: true as const, claimId: claim.id };
        });
      } catch (error) {
        if (error instanceof NothingLeft) return { ok: false };
        throw error;
      }
    },
    refund: (claimId) => finish(eq(storeChatClaims.id, claimId), "returned"),
    settle: (turnId) => finish(eq(storeChatClaims.turnId, turnId), "spent"),
    giveBack: (turnId) => finish(eq(storeChatClaims.turnId, turnId), "returned"),
    async balance() {
      return (await this.status()).left;
    },
    async status() {
      const at = now();
      const { period, limit, resetsAt } = replyAllowance(await readSellerPlan(accountId, at), at);
      const [[row], today] = await Promise.all([
        db.select({ used: storeChatPeriods.used }).from(storeChatPeriods).where(and(eq(storeChatPeriods.accountId, accountId), eq(storeChatPeriods.period, period))),
        usedToday(db, at),
      ]);
      const used = row?.used ?? 0;
      const left = Math.max(0, limit - used);
      const dailyCap = dailyCapFor(limit, input.dailyCap);
      return { used, limit, left, resetsAt, usedToday: today, dailyCap, closed: left === 0 ? "no_replies" : today >= dailyCap ? "daily_cap" : null };
    },
  };
}
