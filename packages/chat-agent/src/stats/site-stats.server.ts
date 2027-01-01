import { chatDaily, db, sql } from "@workspace/db";
import { readChatAccount } from "../accounts/chat-account.server";
import type { ChatPlanId } from "../accounts/chat-plans.lib";
import { productTitles } from "../conversations/seller-conversations.server";
import { allowancesOf } from "../quota/allowances.lib";
import { createReplyQuota } from "../quota/reply-quota.server";
import type { ChatScope } from "../sites/chat-scope";

/** An outside website's numbers for its seller. There are no orders in them: those happen on the seller's own website. */

export const STATS_DAYS = 30;
const TOP = 5;

export type SiteStats = {
  opened: number;
  chats: number;
  questions: number;
  /** Also after the seller answered later: what shoppers got at the time. */
  answered: number;
  /** Times a product card was shown, and opened on the store. */
  shown: number;
  clicked: number;
  topics: { topic: string; count: number }[];
  products: { title: string; count: number }[];
};

const SINCE = sql.raw(`now() - interval '${STATS_DAYS} days'`);

export async function readSiteStats(scope: ChatScope, locale: string): Promise<SiteStats> {
  const { siteId, accountId } = scope;
  const own = sql`site_id = ${siteId} AND account_id = ${accountId}`;
  const answers = sql`SELECT * FROM public.store_chat_messages WHERE ${own} AND role = 'assistant' AND created_at >= ${SINCE}`;
  const [[all], topics, shown, [daily]] = await Promise.all([
    db.execute<{ chats: number; questions: number; answered: number }>(sql`SELECT count(DISTINCT conversation_id)::int AS chats, count(*)::int AS questions, (count(*) FILTER (WHERE kind <> 'failed' AND NOT needs_human AND topic IS DISTINCT FROM 'unknown'))::int AS answered FROM (${answers}) a`),
    db.execute<{ topic: string; count: number }>(sql`SELECT topic, count(*)::int AS count FROM (${answers}) a WHERE kind = 'ai' AND topic NOT IN ('unknown', 'off_topic') GROUP BY topic ORDER BY count DESC, topic LIMIT ${TOP}`),
    db.execute<{ id: string; count: number; total: number }>(sql`SELECT shown.id, count(*)::int AS count, (sum(count(*)) OVER ())::int AS total FROM (${answers}) a, unnest(a.product_ids) AS shown(id) GROUP BY shown.id ORDER BY count DESC, shown.id LIMIT ${TOP}`),
    db.execute<{ opened: number; clicked: number }>(sql`SELECT coalesce(sum(opened), 0)::int AS opened, coalesce(sum(clicked), 0)::int AS clicked FROM public.chat_daily WHERE ${own} AND day >= (${SINCE})::date`),
  ]);
  const titles = await productTitles(scope, shown.map(({ id }) => id), locale);
  return {
    ...{ chats: all?.chats ?? 0, questions: all?.questions ?? 0, answered: all?.answered ?? 0 },
    ...{ opened: daily?.opened ?? 0, clicked: daily?.clicked ?? 0, shown: shown[0]?.total ?? 0 },
    topics: [...topics],
    products: shown.flatMap(({ id, count }) => (titles.has(id) ? [{ title: titles.get(id)!, count }] : [])),
  };
}

/** One more today. Only a number: nothing about the shopper is kept. */
export async function countSiteEvent({ siteId, accountId }: ChatScope, event: "opened" | "clicked"): Promise<void> {
  await db
    .insert(chatDaily)
    .values({ siteId, accountId, day: sql`(now() AT TIME ZONE 'Africa/Cairo')::date`, [event]: 1 })
    .onConflictDoUpdate({ target: [chatDaily.siteId, chatDaily.day], set: { [event]: sql`${chatDaily[event]} + 1` } });
}

/** Where the account stands, for the line on every page. */
export type SiteStatus = { state: "waiting" | "trial" | "plan" | "ended"; plan: ChatPlanId | null; left: number; limit: number; until: string | null; daysLeft: number; /** Only some of the trial's replies work before our code is on the website. */ verified: boolean };

const DAY_MS = 86_400_000;

export async function readSiteStatus(scope: ChatScope, now = new Date()): Promise<SiteStatus> {
  const [account, replies] = await Promise.all([readChatAccount(scope, now), createReplyQuota({ ...scope, dailyCap: null, now: () => now }).status()]);
  if (account.kind !== "outside") throw new Error("store_chat: not an outside account");
  const until = account.plan ? account.paidUntil : account.trialEndsAt;
  const open = allowancesOf(account, now).length > 0;
  return {
    state: open ? (account.plan ? "plan" : "trial") : until ? "ended" : "waiting",
    plan: account.plan,
    left: replies.left,
    limit: replies.limit,
    until: until?.toISOString() ?? null,
    daysLeft: until ? Math.max(0, Math.ceil((until.getTime() - now.getTime()) / DAY_MS)) : 0,
    verified: account.siteVerified,
  };
}
