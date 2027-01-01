import { chatAccounts, db, eq, platformSwitches, sql } from "@workspace/db";
import { AdminActorError, assertAdminActor, writeAdminAudit, type AdminAuditEntry } from "@workspace/lib/admin/server";
import { GRACE_DAYS, type ChatPlanId } from "../accounts/chat-plans.lib";
import type { ChatPaymentItem } from "../billing/chat-payments.server";

/** Admin › Tallaby Chat: the accounts of chat.tallaby.com (F-206f). Callers check the admin's page permission; every change checks the admin again and is logged with it. */

export const ADMIN_PAGE = 30;
const SWITCH = "tallaby_chat_external";

/** `new` until the first products were read: the trial starts then. */
const STATE = sql`CASE
  WHEN a.plan IS NOT NULL AND now() < a.paid_until + make_interval(days => ${GRACE_DAYS}) THEN 'paying'
  WHEN a.trial_ends_at IS NULL AND a.plan IS NULL THEN 'new'
  WHEN a.plan IS NULL AND now() < a.trial_ends_at THEN 'trial'
  ELSE 'ended' END`;

export type OutsideState = "new" | "trial" | "paying" | "ended";
export type AdminSite = { id: string; host: string; verified: boolean; products: number; read: "waiting" | "reading" | "done" | "stopped" | null; reason: string | null };
export type AdminAccount = { id: string; email: string | null; name: string | null; state: OutsideState; plan: ChatPlanId | null; until: string | null; credit: number; paid: number; replies: number; aiUsd: number; createdAt: string; sites: AdminSite[] };

const SITES = sql`(
  SELECT coalesce(json_agg(json_build_object('id', s.id, 'host', s.host, 'verified', s.verified_at IS NOT NULL, 'products', coalesce(r.products, 0), 'read', r.state, 'reason', r.reason) ORDER BY s.host), '[]'::json)
  FROM public.chat_sites s LEFT JOIN public.chat_site_reads r ON r.site_id = s.id WHERE s.account_id = a.id)`;

const like = (text: string) => `%${text.trim().slice(0, 100).replace(/[\\%_]/g, "\\$&")}%`;
const skip = (page: number) => (Math.max(1, Math.trunc(page)) - 1) * ADMIN_PAGE;

export async function listOutsideAccounts({ q = "", page = 1 }: { q?: string; page?: number } = {}): Promise<{ rows: AdminAccount[]; total: number }> {
  const match = q.trim() ? sql`AND (u.email ILIKE ${like(q)} OR u.full_name ILIKE ${like(q)} OR EXISTS (SELECT 1 FROM public.chat_sites s WHERE s.account_id = a.id AND s.host ILIKE ${like(q)}))` : sql``;
  const from = sql`FROM public.chat_accounts a JOIN public.users u ON u.id = a.user_id WHERE true ${match}`;
  const [rows, [count]] = await Promise.all([
    db.execute<AdminAccount>(sql`
      SELECT a.id, u.email, u.full_name AS name, ${STATE} AS state, a.plan, coalesce(a.paid_until, a.trial_ends_at) AS until, a.credit::float8 AS credit, a.created_at AS "createdAt", ${SITES} AS sites,
        (SELECT coalesce(sum(p.amount), 0)::float8 FROM public.chat_payments p WHERE p.account_id = a.id AND p.state = 'paid') AS paid,
        (SELECT coalesce(sum(c.used), 0)::int FROM public.store_chat_periods c WHERE c.account_id = a.id) AS replies,
        (SELECT coalesce(sum(l.cost_micro_usd), 0)::float8 / 1000000 FROM public.ai_usage_logs l WHERE l.owner_ref = a.id AND l.created_at > now() - interval '30 days') AS "aiUsd"
      ${from} ORDER BY a.created_at DESC, a.id LIMIT ${ADMIN_PAGE} OFFSET ${skip(page)}`),
    db.execute<{ total: number }>(sql`SELECT count(*)::int AS total ${from}`),
  ]);
  return { rows: [...rows], total: count?.total ?? 0 };
}

export type FailedReading = { siteId: string; host: string; email: string | null; reason: string | null; /** The chat still answers from an older reading. */ answering: boolean; endedAt: string | null };

/** Readings that stopped, newest first. */
export async function listFailedReadings(page = 1): Promise<{ rows: FailedReading[]; total: number }> {
  const from = sql`FROM public.chat_site_reads r JOIN public.chat_sites s ON s.id = r.site_id JOIN public.chat_accounts a ON a.id = s.account_id LEFT JOIN public.users u ON u.id = a.user_id WHERE r.state = 'stopped'`;
  const [rows, [count]] = await Promise.all([
    db.execute<FailedReading>(sql`SELECT s.id AS "siteId", s.host, u.email, r.reason, r.live_run IS NOT NULL AS answering, r.ended_at AS "endedAt" ${from} ORDER BY r.ended_at DESC NULLS LAST, s.id LIMIT ${ADMIN_PAGE} OFFSET ${skip(page)}`),
    db.execute<{ total: number }>(sql`SELECT count(*)::int AS total ${from}`),
  ]);
  return { rows: [...rows], total: count?.total ?? 0 };
}

export type AdminPayment = { id: string; email: string | null; item: ChatPaymentItem; amount: number; state: string; problem: string | null; live: boolean | null; order: string | null; transaction: string | null; createdAt: string; paidAt: string | null };

/** Payments that were paid or need a person, newest first. Pages that were only opened are left out. */
export async function listOutsidePayments({ problems = false, page = 1 }: { problems?: boolean; page?: number } = {}): Promise<{ rows: AdminPayment[]; total: number }> {
  const from = sql`FROM public.chat_payments p LEFT JOIN public.chat_accounts a ON a.id = p.account_id LEFT JOIN public.users u ON u.id = a.user_id WHERE ${problems ? sql`p.problem IS NOT NULL` : sql`(p.state = 'paid' OR p.problem IS NOT NULL)`}`;
  const [rows, [count]] = await Promise.all([
    db.execute<AdminPayment>(sql`
      SELECT p.id, u.email, p.item, p.amount::float8 AS amount, p.state, p.problem, p.live, p.paymob_order AS "order", p.paymob_transaction AS transaction, p.created_at AS "createdAt", p.paid_at AS "paidAt"
      ${from} ORDER BY p.created_at DESC, p.id LIMIT ${ADMIN_PAGE} OFFSET ${skip(page)}`),
    db.execute<{ total: number }>(sql`SELECT count(*)::int AS total ${from}`),
  ]);
  return { rows: [...rows], total: count?.total ?? 0 };
}

export type OutsideOverview = { on: boolean; accounts: number; trials: number; paying: number; paid: number; replies: number; aiUsd: number; failedReadings: number; problems: number };

/** Numbers of the last 30 days; the accounts are those of now. */
export async function readOutsideOverview(): Promise<OutsideOverview> {
  const [row] = await db.execute<OutsideOverview>(sql`
    SELECT
      coalesce((SELECT enabled FROM public.platform_switches WHERE key = ${SWITCH}), false) AS "on",
      (SELECT count(*)::int FROM public.chat_accounts a WHERE a.user_id IS NOT NULL) AS accounts,
      (SELECT count(*)::int FROM public.chat_accounts a WHERE a.user_id IS NOT NULL AND ${STATE} = 'trial') AS trials,
      (SELECT count(*)::int FROM public.chat_accounts a WHERE a.user_id IS NOT NULL AND ${STATE} = 'paying') AS paying,
      (SELECT coalesce(sum(amount), 0)::float8 FROM public.chat_payments WHERE state = 'paid' AND live AND paid_at > now() - interval '30 days') AS paid,
      (SELECT count(*)::int FROM public.store_chat_claims c JOIN public.chat_accounts a ON a.id = c.account_id WHERE a.user_id IS NOT NULL AND c.state = 'spent' AND c.created_at > now() - interval '30 days') AS replies,
      (SELECT coalesce(sum(cost_micro_usd), 0)::float8 / 1000000 FROM public.ai_usage_logs WHERE owner_ref IS NOT NULL AND created_at > now() - interval '30 days') AS "aiUsd",
      (SELECT count(*)::int FROM public.chat_site_reads WHERE state = 'stopped') AS "failedReadings",
      (SELECT count(*)::int FROM public.chat_payments WHERE problem IS NOT NULL) AS problems`);
  return row!;
}

export type OutsideAdminResult = { success: true } | { success: false; error: "not_admin" | "not_found" | "no_plan" };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Change = Pick<AdminAuditEntry, "action" | "targetType" | "targetId" | "before" | "after">;

/** One change by an admin and its audit row, together. */
async function asAdmin(actorId: string, reason: string, change: (tx: Tx) => Promise<Change | "not_found" | "no_plan">): Promise<OutsideAdminResult> {
  try {
    return await db.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const done = await change(tx);
      if (typeof done === "string") return { success: false as const, error: done };
      await writeAdminAudit(tx, { actorId, sellerId: null, reason, ...done });
      return { success: true as const };
    });
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    throw error;
  }
}

/** The outside account, locked. Never a Tallaby seller's row. */
async function lockAccount(tx: Tx, accountId: string) {
  const [account] = await tx.select().from(chatAccounts).where(eq(chatAccounts.id, accountId)).for("update");
  return account?.userId ? account : undefined;
}

const planOf = ({ plan, paidUntil, credit, boughtReplies }: typeof chatAccounts.$inferSelect) => ({ plan, paidUntil, credit, boughtReplies });

/** Deletes the account with its websites, chats and documents. Its payments stay on record, and a used trial stays used. */
export const closeOutsideAccount = (actorId: string, { accountId, reason }: { accountId: string; reason: string }) =>
  asAdmin(actorId, reason, async (tx) => {
    const account = await lockAccount(tx, accountId);
    if (!account) return "not_found";
    const sites = await tx.execute<{ host: string }>(sql`SELECT host FROM public.chat_sites WHERE account_id = ${accountId} ORDER BY host`);
    await tx.delete(chatAccounts).where(eq(chatAccounts.id, accountId));
    return { action: "close_chat_account", targetType: "chat_account", targetId: accountId, before: { ...planOf(account), websites: [...sites].map(({ host }) => host) }, after: {} };
  });

/** The chat stops now, without the days of grace; the data stays 30 days. It sends no money back. */
export const endOutsidePlan = (actorId: string, { accountId, reason }: { accountId: string; reason: string }) =>
  asAdmin(actorId, reason, async (tx) => {
    const account = await lockAccount(tx, accountId);
    if (!account) return "not_found";
    const [ended] = await tx
      .update(chatAccounts)
      .set({ paidUntil: sql`now() - make_interval(days => ${GRACE_DAYS})` })
      .where(sql`${chatAccounts.id} = ${accountId} AND ${chatAccounts.plan} IS NOT NULL AND ${chatAccounts.paidUntil} + make_interval(days => ${GRACE_DAYS}) > now()`)
      .returning();
    return ended ? { action: "end_chat_plan", targetType: "chat_account", targetId: accountId, before: planOf(account), after: planOf(ended) } : "no_plan";
  });

/** Opens or closes chat.tallaby.com and the chat on every outside website. */
export const setOutsideChatSwitch = (actorId: string, on: boolean) =>
  asAdmin(actorId, on ? "Turned on in Admin" : "Turned off in Admin", async (tx) => {
    const [before] = await tx.select({ enabled: platformSwitches.enabled }).from(platformSwitches).where(eq(platformSwitches.key, SWITCH));
    const values = { enabled: on, changedAt: new Date().toISOString(), changedBy: actorId };
    await tx.insert(platformSwitches).values({ key: SWITCH, ...values }).onConflictDoUpdate({ target: platformSwitches.key, set: values });
    return { action: "set_outside_chat", targetType: "platform_switch", targetId: SWITCH, before: { enabled: before?.enabled ?? false }, after: { enabled: on } };
  });
