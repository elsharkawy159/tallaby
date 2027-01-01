import { and, asc, chatAccounts, chatPayments, chatSites, db, desc, eq, inArray, isNotNull, sql, storeChatPeriods, users } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { buildBillingData, buildPaymobCheckoutUrl, createPaymobIntention, getPaymobTopUpConfig, inquirePaymobTransaction, paymobMerchantOrderId } from "@workspace/lib/paymob";
import type { PaymobTransactionObj } from "@workspace/lib/paymob";
import { paymobTopUpStatus } from "@workspace/lib/store-wallet";
import { CHAT_PACK_IDS, CHAT_PACKS, CHAT_PLAN_IDS, GRACE_DAYS, type ChatPackId, type ChatPlanId } from "../accounts/chat-plans.lib";
import { PACKS_PERIOD, planActive } from "../quota/allowances.lib";
import { quotePlan, settlePlan, type PaidState, type PlanQuote } from "./plan-payment.lib";

/**
 * Plans and packs of outside accounts, paid on Paymob's page (F-206f). The
 * amount is worked out here, and only Paymob's signed callback, or its own
 * answer to our question, makes a payment count. Separate from orders, wallets
 * and store top-ups, which share the webhook.
 */

export type ChatPaymentItem = ChatPlanId | ChatPackId;
export type ChatPaymentError = "smaller_plan" | "no_plan" | "not_configured" | "provider_error";
export type ChatPaymentOutcome = "paid" | "duplicate" | "failed" | "processing" | "ignored" | "mismatch";

const PAGE_SECONDS = 24 * 60 * 60;
const REFERENCE = /^chatpay_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export const chatPaymentReference = (id: string) => `chatpay_${id}`;
/** The payment a Paymob reference means, or null for orders and every top-up. */
export const parseChatPaymentReference = (reference: string | null | undefined): string | null => REFERENCE.exec(reference ?? "")?.[1]!.toLowerCase() ?? null;

export const isPlanItem = (item: string): item is ChatPlanId => (CHAT_PLAN_IDS as readonly string[]).includes(item);
export const isPaymentItem = (item: unknown): item is ChatPaymentItem => typeof item === "string" && (isPlanItem(item) || (CHAT_PACK_IDS as readonly string[]).includes(item));

const piastres = (egp: string) => Math.round(Number(egp) * 100);
const egp = (amount: number) => (amount / 100).toFixed(2);

type Row = typeof chatAccounts.$inferSelect;
const stateOf = ({ plan, paidFrom, paidUntil, credit }: Row): PaidState => ({ plan: plan as ChatPlanId | null, paidFrom, paidUntil: paidUntil ? new Date(paidUntil) : null, credit: piastres(credit) });

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Marks it paid and gives what it bought, together. The payment's row is locked by the caller. */
async function settle(tx: Tx, payment: typeof chatPayments.$inferSelect, transaction: string | null, now: Date): Promise<void> {
  const [account] = payment.accountId ? await tx.select().from(chatAccounts).where(eq(chatAccounts.id, payment.accountId)).for("no key update") : [];
  const { item } = payment;
  let paidUntil: string | null = null;
  if (account && isPlanItem(item)) {
    const agreed = { plan: item, price: piastres(payment.price), unused: piastres(payment.unused), fromPlan: payment.fromPlan as ChatPlanId | null, fromUntil: payment.fromUntil ? new Date(payment.fromUntil) : null };
    const { started, state } = settlePlan(stateOf(account), agreed, piastres(payment.amount), now);
    if (started) paidUntil = state.paidUntil!.toISOString();
    await tx.update(chatAccounts).set({ plan: state.plan, paidFrom: state.paidFrom, paidUntil: state.paidUntil?.toISOString() ?? null, credit: egp(state.credit) }).where(eq(chatAccounts.id, account.id));
  } else if (account) {
    await tx.update(chatAccounts).set({ boughtReplies: sql`${chatAccounts.boughtReplies} + ${CHAT_PACKS[item as ChatPackId].replies}` }).where(eq(chatAccounts.id, account.id));
  }
  await tx
    .update(chatPayments)
    .set({ state: "paid", paidAt: now.toISOString(), paymobTransaction: transaction, paidUntil, problem: account ? null : "no_account" })
    .where(eq(chatPayments.id, payment.id));
}

export type StartPaymentResult = { ok: true; paymentId: string; /** Null when credit paid for all of it. */ checkoutUrl: string | null } | { ok: false; error: ChatPaymentError };

/** Opens a payment page. `returnUrl` gets `?payment=<id>` and only shows the state. */
export async function startChatPayment(input: { accountId: string; item: ChatPaymentItem; returnUrl: string; now?: Date }): Promise<StartPaymentResult> {
  const { accountId, item, now = new Date() } = input;
  const config = getPaymobTopUpConfig();
  const made = await db.transaction(async (tx) => {
    const [account] = await tx.select().from(chatAccounts).where(and(eq(chatAccounts.id, accountId), isNotNull(chatAccounts.userId))).for("no key update");
    if (!account) throw new Error("store_chat: no such outside account");
    const state = stateOf(account);
    let values: { price: number; unused: number; amount: number };
    if (isPlanItem(item)) {
      const quote = quotePlan(state, item, now);
      if (!quote.ok) return quote;
      values = quote;
    } else {
      if (!planActive(state, now)) return { ok: false as const, error: "no_plan" as const };
      const price = CHAT_PACKS[item].pricePiastres;
      values = { price, unused: 0, amount: price };
    }
    if (values.amount > 0 && !config) return { ok: false as const, error: "not_configured" as const };
    const [payment] = await tx
      .insert(chatPayments)
      .values({ accountId, item, price: egp(values.price), unused: egp(values.unused), amount: egp(values.amount), fromPlan: account.plan, fromUntil: account.paidUntil, live: values.amount > 0 ? config!.live : null })
      .returning();
    if (values.amount === 0) await settle(tx, payment!, null, now);
    return { ok: true as const, payment: payment!, amount: values.amount, userId: account.userId! };
  });
  if (!made.ok) return made;
  const { payment, amount, userId } = made;
  if (amount === 0 || !config) return { ok: true, paymentId: payment.id, checkoutUrl: null };

  try {
    const [user] = await db.select({ email: users.email, fullName: users.fullName, phone: users.phone }).from(users).where(eq(users.id, userId));
    const back = new URL(input.returnUrl);
    back.searchParams.set("payment", payment.id);
    const name = isPlanItem(item) ? "Tallaby Chat, one month" : `Tallaby Chat, ${CHAT_PACKS[item].replies} replies`;
    const intention = await createPaymobIntention({
      secretKey: config.secretKey,
      amount,
      currency: "EGP",
      paymentMethods: config.integrationIds,
      items: [{ name, amount, description: name, quantity: 1 }],
      billingData: buildBillingData({ fullName: user?.fullName?.trim() || "Tallaby Customer", phone: user?.phone?.trim() || "", email: user?.email?.trim() || "", addressLine1: "NA", city: "Cairo", state: "Cairo", country: "EG" }),
      specialReference: chatPaymentReference(payment.id),
      notificationUrl: config.webhookUrl,
      redirectionUrl: back.toString(),
      expirationSeconds: PAGE_SECONDS,
    });
    // Without it a callback couldn't be tied to this payment, so no page is opened.
    if (!intention.intention_order_id) throw new Error("Paymob gave no order number");
    await db.update(chatPayments).set({ paymobOrder: String(intention.intention_order_id) }).where(eq(chatPayments.id, payment.id));
    return { ok: true, paymentId: payment.id, checkoutUrl: buildPaymobCheckoutUrl(config.publicKey, intention.client_secret) };
  } catch (error) {
    logServerError("store-chat", "payment page not opened", { paymentId: payment.id }, error);
    await db.update(chatPayments).set({ state: "expired" }).where(and(eq(chatPayments.id, payment.id), eq(chatPayments.state, "pending")));
    return { ok: false, error: "provider_error" };
  }
}

/**
 * One payment event from Paymob, already proven to be Paymob's. Its row is
 * locked and becomes paid once, in the transaction that gives the month or the
 * replies, so a repeated callback changes nothing.
 */
export async function applyChatPayment(paymentId: string, transaction: PaymobTransactionObj, now = new Date()): Promise<ChatPaymentOutcome> {
  const status = paymobTopUpStatus(transaction);
  if (!status) return "ignored";
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(chatPayments).where(eq(chatPayments.id, paymentId)).for("update");
    if (!payment) return "ignored";
    const set = (values: Partial<typeof chatPayments.$inferInsert>) => tx.update(chatPayments).set(values).where(eq(chatPayments.id, payment.id));
    // A signed payment of something else, sent here with this payment's reference.
    if (!payment.paymobOrder || payment.paymobOrder !== String(transaction.order?.id ?? "")) {
      logServerError("store-chat", "payment event for another Paymob order", { paymentId }, null);
      return "ignored";
    }
    const id = String(transaction.id);
    if (payment.state === "paid") {
      if (status === "SUCCESS" && payment.paymobTransaction !== id) await set({ problem: "paid_again" });
      return "duplicate";
    }
    if (payment.problem === "wrong_amount") return "duplicate";
    if (typeof transaction.is_live === "boolean" && transaction.is_live !== payment.live) {
      await set({ problem: "wrong_mode" });
      return "mismatch";
    }
    if (status === "PENDING") {
      if (payment.state === "pending") await set({ state: "processing" });
      return "processing";
    }
    if (status === "FAILURE") {
      if (payment.state !== "expired") await set({ state: "failed" });
      return "failed";
    }
    if (transaction.amount_cents !== piastres(payment.amount) || transaction.currency !== "EGP") {
      await set({ state: "failed", problem: "wrong_amount", paymobTransaction: id });
      return "mismatch";
    }
    // Also after a declined try, or when it was paid at the last moment.
    await settle(tx, payment, id, now);
    return "paid";
  });
}

/** The safety net for a lost callback: asks Paymob about open payments, oldest first. One that nobody can pay any more is closed. */
export async function checkOpenChatPayments(limit = 40): Promise<{ checked: number; paid: number; failed: number }> {
  const result = { checked: 0, paid: 0, failed: 0 };
  const apiKey = getPaymobTopUpConfig()?.apiKey;
  if (!apiKey) return result;
  const open = await db
    .select({ id: chatPayments.id, old: sql<boolean>`${chatPayments.createdAt} < now() - interval '25 hours'` })
    .from(chatPayments)
    .where(and(inArray(chatPayments.state, ["pending", "processing", "failed"]), isNotNull(chatPayments.paymobOrder), sql`${chatPayments.problem} IS DISTINCT FROM 'wrong_amount'`, sql`${chatPayments.createdAt} BETWEEN now() - interval '3 days' AND now() - interval '2 minutes'`))
    // A page that was just left comes first once; a declined one is asked about until it closes.
    .orderBy(sql`${chatPayments.state} = 'failed'`, asc(chatPayments.createdAt))
    .limit(limit);
  for (const { id, old } of open) {
    result.checked++;
    try {
      const reference = chatPaymentReference(id);
      const transaction = await inquirePaymobTransaction(apiKey, reference);
      const outcome = transaction && paymobMerchantOrderId(transaction) === reference ? await applyChatPayment(id, transaction) : null;
      if (outcome === "paid") result.paid++;
      else if (old) await db.update(chatPayments).set({ state: "expired" }).where(and(eq(chatPayments.id, id), inArray(chatPayments.state, ["pending", "failed"])));
    } catch (error) {
      result.failed++;
      logServerError("store-chat", "payment check failed", { paymentId: id }, error);
    }
  }
  return result;
}

export type ChatBilling = {
  accountId: string;
  plan: ChatPlanId | null;
  /** The plan answers: also in the days of grace. */
  active: boolean;
  /** Its months are over, and the days of grace run. */
  late: boolean;
  paidUntil: Date | null;
  /** Piastres. */
  credit: number;
  packRepliesLeft: number;
  quotes: Record<ChatPlanId, PlanQuote>;
  payments: { id: string; item: ChatPaymentItem; amount: number; paidAt: string; paidUntil: string | null }[];
};

/** What the signed-in person's own account has paid, and what each plan would cost now. Null without an outside account. */
export async function readChatBilling(userId: string, now = new Date()): Promise<ChatBilling | null> {
  const [account] = await db.select().from(chatAccounts).where(eq(chatAccounts.userId, userId));
  if (!account) return null;
  const state = stateOf(account);
  const [payments, [packs]] = await Promise.all([
    db
      .select({ id: chatPayments.id, item: chatPayments.item, amount: chatPayments.amount, paidAt: chatPayments.paidAt, paidUntil: chatPayments.paidUntil })
      .from(chatPayments)
      .where(and(eq(chatPayments.accountId, account.id), eq(chatPayments.state, "paid")))
      .orderBy(desc(chatPayments.paidAt))
      .limit(24),
    db.select({ used: storeChatPeriods.used }).from(storeChatPeriods).where(and(eq(storeChatPeriods.accountId, account.id), eq(storeChatPeriods.period, PACKS_PERIOD))),
  ]);
  const active = planActive(state, now);
  return {
    accountId: account.id,
    plan: state.plan,
    active,
    late: active && now >= state.paidUntil!,
    paidUntil: state.paidUntil,
    credit: state.credit,
    packRepliesLeft: Math.max(0, account.boughtReplies - (packs?.used ?? 0)),
    quotes: Object.fromEntries(CHAT_PLAN_IDS.map((plan) => [plan, quotePlan(state, plan, now)])) as ChatBilling["quotes"],
    payments: payments.map((row) => ({ ...row, item: row.item as ChatPaymentItem, amount: piastres(row.amount), paidAt: row.paidAt! })),
  };
}

/** One payment of this account, for the page Paymob sends them back to. */
export async function readChatPayment(accountId: string, paymentId: string): Promise<{ state: "waiting" | "paid" | "credit" | "failed"; item: ChatPaymentItem } | null> {
  if (!parseChatPaymentReference(chatPaymentReference(paymentId))) return null;
  const [payment] = await db.select({ state: chatPayments.state, item: chatPayments.item, paidUntil: chatPayments.paidUntil }).from(chatPayments).where(and(eq(chatPayments.id, paymentId), eq(chatPayments.accountId, accountId)));
  if (!payment) return null;
  const item = payment.item as ChatPaymentItem;
  const state = payment.state === "paid" ? (isPlanItem(item) && !payment.paidUntil ? "credit" : "paid") : payment.state === "failed" || payment.state === "expired" ? "failed" : "waiting";
  return { state, item };
}

export type AccountEmail = { /** The same for the same email, so it goes out once. */ key: string; email: string; locale: "ar" | "en"; kind: "plan_ends" | "stopped" | "data_deleted"; trial: boolean; /** The last day of the plan, or the day the data is deleted. */ day: Date };

const DAY_MS = 86_400_000;
const GRACE_MS = GRACE_DAYS * DAY_MS;
/** After the chat stops. Paying before then brings everything back. */
export const KEEP_DATA_DAYS = 30;

/** Emails due now: 7, 3 and 1 days before a plan ends, when the chat stopped, and a week before its data is deleted. */
export async function dueAccountEmails(now = new Date()): Promise<AccountEmail[]> {
  const rows = await db
    .select({ id: chatAccounts.id, locale: chatAccounts.locale, plan: chatAccounts.plan, paidUntil: chatAccounts.paidUntil, trialEndsAt: chatAccounts.trialEndsAt, email: users.email })
    .from(chatAccounts)
    .innerJoin(users, eq(users.id, chatAccounts.userId))
    .where(
      and(
        sql`coalesce(${chatAccounts.paidUntil}, ${chatAccounts.trialEndsAt}) BETWEEN ${new Date(now.getTime() - 40 * DAY_MS).toISOString()} AND ${new Date(now.getTime() + 7 * DAY_MS).toISOString()}`,
        sql`EXISTS (SELECT 1 FROM ${chatSites} WHERE ${chatSites.accountId} = ${chatAccounts.id})`,
      ),
    );
  return rows.flatMap((row): AccountEmail[] => {
    const trial = row.plan === null;
    const end = new Date((row.paidUntil ?? row.trialEndsAt)!);
    const mail = (kind: AccountEmail["kind"], step: number, day: Date): AccountEmail[] => (row.email?.trim() ? [{ key: `${row.id}:${kind}:${step}:${end.toISOString()}`, email: row.email.trim(), locale: row.locale === "en" ? "en" : "ar", kind, trial, day }] : []);
    const left = (end.getTime() - now.getTime()) / DAY_MS;
    if (left > 0) return trial ? [] : mail("plan_ends", left <= 1 ? 1 : left <= 3 ? 3 : 7, new Date(end.getTime() - 1));
    const stoppedAt = end.getTime() + (trial ? 0 : GRACE_MS);
    const since = (now.getTime() - stoppedAt) / DAY_MS;
    if (since < 0) return [];
    if (since < 7) return mail("stopped", 1, new Date(stoppedAt));
    const deletedAt = new Date(stoppedAt + KEEP_DATA_DAYS * DAY_MS);
    return since >= KEEP_DATA_DAYS - 8 && since < KEEP_DATA_DAYS ? mail("data_deleted", 1, deletedAt) : [];
  });
}
