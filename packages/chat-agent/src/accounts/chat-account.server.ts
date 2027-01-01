import { and, chatAccounts, chatSites, db, eq, isNull, sql } from "@workspace/db";
import type { PlanId } from "@workspace/lib/plans";
import type { ChatScope } from "../sites/chat-scope";
import { CHAT_TRIAL, type ChatPlanId } from "./chat-plans.lib";
import { readSellerPlan } from "./seller-plan.server";

/** Who pays for a site's replies. A Tallaby seller uses their Tallaby plan; an outside account its trial or its own plan. */
export type ChatAccount = { kind: "seller"; plan: PlanId } | OutsideAccount;

export type OutsideAccount = {
  kind: "outside";
  trialEndsAt: Date | null;
  plan: ChatPlanId | null;
  paidFrom: string | null;
  paidUntil: Date | null;
  boughtReplies: number;
  /** Our code was found on this site. */
  siteVerified: boolean;
};

type Client = Pick<typeof db, "select">;

const date = (value: string | null) => (value ? new Date(value) : null);

/** `lock`: the caller is in a transaction that counts or pays, and the account must not change under it. */
export async function readChatAccount({ accountId, siteId }: ChatScope, now: Date, client: Client = db, { lock = false } = {}): Promise<ChatAccount> {
  const query = client
    .select({ account: chatAccounts, site: { id: chatSites.id, verifiedAt: chatSites.verifiedAt } })
    .from(chatAccounts)
    .leftJoin(chatSites, and(eq(chatSites.id, siteId), eq(chatSites.accountId, chatAccounts.id)))
    .where(eq(chatAccounts.id, accountId))
    .limit(1);
  const [row] = lock ? await query.for("no key update", { of: chatAccounts }) : await query;
  // A store on Tallaby has its row from the first save on.
  if (!row || row.account.sellerId) return { kind: "seller", plan: await readSellerPlan(accountId, now, client) };
  if (!row.site) throw new Error("chat: the site belongs to another account");
  const { trialEndsAt, plan, paidFrom, paidUntil, boughtReplies } = row.account;
  return { kind: "outside", trialEndsAt: date(trialEndsAt), plan: plan as ChatPlanId | null, paidFrom, paidUntil: date(paidUntil), boughtReplies, siteVerified: row.site.verifiedAt !== null };
}

/** The outside account of a signed-in person, made the first time. Also for a Tallaby seller: it is a second account. */
export async function ensureOutsideAccount(userId: string, locale: "ar" | "en"): Promise<string> {
  await db.insert(chatAccounts).values({ userId, locale }).onConflictDoNothing();
  const [account] = await db.select({ id: chatAccounts.id }).from(chatAccounts).where(eq(chatAccounts.userId, userId));
  if (!account) throw new Error("chat: no such user");
  return account.id;
}

/** Everything of an outside account: its websites, chats, documents and plan. Which websites had a trial stays known, as a hash. The sign-in stays: the rest of Tallaby uses it. */
export async function deleteOutsideAccount(accountId: string): Promise<boolean> {
  const gone = await db.delete(chatAccounts).where(and(eq(chatAccounts.id, accountId), sql`${chatAccounts.userId} IS NOT NULL`)).returning({ id: chatAccounts.id });
  return gone.length > 0;
}

/** The trial's days start with the first products the chat can answer from. Once per account, and never after a payment. */
export async function startTrial(accountId: string, now = new Date(), client: Pick<typeof db, "update"> = db): Promise<boolean> {
  const started = await client
    .update(chatAccounts)
    .set({ trialStartedAt: now.toISOString(), trialEndsAt: new Date(now.getTime() + CHAT_TRIAL.days * 86_400_000).toISOString() })
    .where(and(eq(chatAccounts.id, accountId), sql`${chatAccounts.userId} IS NOT NULL`, isNull(chatAccounts.trialStartedAt), isNull(chatAccounts.plan)))
    .returning({ id: chatAccounts.id });
  return started.length > 0;
}
