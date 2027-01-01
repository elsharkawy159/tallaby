import type { AiQuota } from "@workspace/agent/core";
import { and, count, db, eq, gte, inArray, lt, ne, sql, storeChatClaims, storeChatPeriods } from "@workspace/db";
import { readChatAccount } from "../accounts/chat-account.server";
import { CHAT_TRIAL } from "../accounts/chat-plans.lib";
import type { ChatScope } from "../sites/chat-scope";
import { allowancesOf, dailyCapOf, TRIAL_PERIOD } from "./allowances.lib";
import { cairoDayStart, type ReplyAllowance } from "./period.lib";

/**
 * Tallaby Chat's replies as the core's quota. The account's sites share its
 * counts (a month, a trial, bought packs); each site also has a cap a day. A claim is one row per message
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

export function createReplyQuota(input: ChatScope & { dailyCap: number | null; now?: () => Date; allTrialsDaily?: number }): ReplyQuota {
  const { accountId, siteId, now = () => new Date(), allTrialsDaily = CHAT_TRIAL.allTrialsDaily } = input;
  const ownClaim = and(eq(storeChatClaims.siteId, siteId), eq(storeChatClaims.accountId, accountId));

  const usedToday = async (client: Pick<Tx, "select">, at: Date) => {
    const [row] = await client
      .select({ value: count() })
      .from(storeChatClaims)
      .where(and(ownClaim, ne(storeChatClaims.state, "returned"), gte(storeChatClaims.createdAt, cairoDayStart(at).toISOString())));
    return row?.value ?? 0;
  };

  /** Today's replies of every trial together: what the free trials may cost in a day. */
  const trialsToday = async (client: Pick<Tx, "select">, at: Date) => {
    const [row] = await client
      .select({ value: count() })
      .from(storeChatClaims)
      .where(and(eq(storeChatClaims.period, TRIAL_PERIOD), ne(storeChatClaims.state, "returned"), gte(storeChatClaims.createdAt, cairoDayStart(at).toISOString())));
    return row?.value ?? 0;
  };

  /** One reply from a period, unless they are all used. The row stays locked until the transaction ends. */
  const takeReply = async (tx: Tx, period: string, limit: number): Promise<boolean> => {
    await tx.insert(storeChatPeriods).values({ accountId, period }).onConflictDoNothing();
    const taken = await tx
      .update(storeChatPeriods)
      .set({ used: sql`${storeChatPeriods.used} + 1`, updatedAt: sql`now()` })
      .where(and(eq(storeChatPeriods.accountId, accountId), eq(storeChatPeriods.period, period), lt(storeChatPeriods.used, limit)))
      .returning({ used: storeChatPeriods.used });
    return taken.length > 0;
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
          // The account is locked until the end, so its claims are counted one at a time, whichever period they use.
          const allowances = allowancesOf(await readChatAccount(input, at, tx, { lock: true }), at);
          const [first] = allowances;
          if (!first) throw new NothingLeft();
          const claim = await takeClaim(tx, turnId, first.period, at);
          if (!claim.fresh) return { ok: true as const, claimId: claim.id };
          let from: string | null = null;
          for (const { period, limit } of allowances) {
            if (!(await takeReply(tx, period, limit))) continue;
            from = period;
            break;
          }
          // This claim is included in the day's count.
          if (!from || (await usedToday(tx, at)) > dailyCapOf(allowances, input.dailyCap)) throw new NothingLeft();
          // Given back later, it returns to the period it came from.
          if (from !== first.period) await tx.update(storeChatClaims).set({ period: from }).where(eq(storeChatClaims.id, claim.id));
          if (from === TRIAL_PERIOD) {
            await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('store_chat_trials', 0))`);
            if ((await trialsToday(tx, at)) > allTrialsDaily) throw new NothingLeft();
          }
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
      const allowances = allowancesOf(await readChatAccount(input, at), at);
      const periods = allowances.map(({ period }) => period);
      const [rows, today, trials] = await Promise.all([
        periods.length ? db.select({ period: storeChatPeriods.period, used: storeChatPeriods.used }).from(storeChatPeriods).where(and(eq(storeChatPeriods.accountId, accountId), inArray(storeChatPeriods.period, periods))) : [],
        usedToday(db, at),
        periods[0] === TRIAL_PERIOD ? trialsToday(db, at) : 0,
      ]);
      const usedOf = new Map(rows.map((row) => [row.period, row.used]));
      const sum = (value: (allowance: ReplyAllowance) => number) => allowances.reduce((total, allowance) => total + value(allowance), 0);
      const used = sum(({ period }) => usedOf.get(period) ?? 0);
      const left = sum(({ period, limit }) => Math.max(0, limit - (usedOf.get(period) ?? 0)));
      const dailyCap = dailyCapOf(allowances, input.dailyCap);
      const closed = left === 0 ? "no_replies" : today >= dailyCap || trials >= allTrialsDaily ? "daily_cap" : null;
      return { used, limit: sum(({ limit }) => limit), left, resetsAt: allowances[0]?.resetsAt ?? null, usedToday: today, dailyCap, closed };
    },
  };
}
