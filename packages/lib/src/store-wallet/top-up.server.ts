import { and, db, eq, inArray, sellerWalletTopUps, sql, users } from "@workspace/db";
import { DuplicateStoreWalletEntryError, postStoreWalletEntry } from "@workspace/db/wallet";
import { createKashierSession, getKashierConfig } from "../kashier";
import {
  buildBillingData,
  buildPaymobCheckoutUrl,
  createPaymobIntention,
  getPaymobTopUpConfig,
  inquirePaymobTransaction,
  paymobMerchantOrderId,
} from "../paymob";
import { sendStoreWalletTopUpEmail } from "../orders/notify";
import { postReferralCommission } from "../referrals/referrals.server";
import { recordFirstPayment } from "../sales/first-payment.server";
import {
  STORE_TOP_UP_MIN_PIASTRES,
  TOP_UP_TEST_MIN_PIASTRES,
  buildStoreTopUpReference,
  isTopUpTestAccount,
  parseStoreTopUpAmount,
  paymobTopUpStatus,
  resolveTopUpProvider,
  topUpCommissionBase,
  topUpCredit,
  topUpPlan,
  type TopUpPlan,
  type TopUpProvider,
} from "./top-up.lib";
import { quotePlanCheckout, startPlanFromPayment, type PlanCheckoutQuote } from "../billing/plan-billing.server";
import type { PaidPlanId, PlanInterval } from "../billing/plan-prices.lib";
import { PLAN_NAMES } from "../plans";

/**
 * Store-wallet top-ups through Kashier or Paymob (PLAN.md §13.4, P6-09/P6-10;
 * Paymob beside Kashier, owner 2026-12-24). Server-only. The client can never
 * mark a top-up paid: only the provider's signed webhook
 * (applyStoreTopUpWebhook) credits the wallet.
 */

/** The provider new online top-ups use: `TOP_UP_PROVIDER` (`kashier` default | `paymob`). */
export function getActiveTopUpProvider(): TopUpProvider {
  return resolveTopUpProvider(process.env.TOP_UP_PROVIDER);
}

/** A Paymob checkout stays payable this long (a kiosk bill too). */
const PAYMOB_TOP_UP_EXPIRATION_SECONDS = 24 * 60 * 60;

export type StartTopUpError = "invalid" | "too_small" | "too_large" | "not_configured" | "provider_error";

/**
 * The row values for a top-up of this seller-entered EGP amount: EGP 300 to EGP 20,000, no
 * VAT, no USD credit (the wallet is EGP since 0217). Pure after parsing; it reads nothing.
 */
async function resolveTopUpValues(raw: unknown, minPiastres?: number): Promise<
  | { success: true; amount: string; values: { amount: string } }
  | { success: false; error: "invalid" | "too_small" | "too_large" | "not_configured" }
> {
  const parsed = parseStoreTopUpAmount(raw, minPiastres);
  return parsed.success ? { success: true, amount: parsed.amount, values: { amount: parsed.amount } } : parsed;
}

export { resolveTopUpValues };

/**
 * The smallest online top-up this seller may start, in piastres: EGP 1 for an account listed in
 * the server-only env `TOP_UP_TEST_ACCOUNTS` (owner, 2026-12-24, live payment tests), else the
 * normal minimum. Read from the seller's own account row (sellers.id = users.id), never the client.
 */
export async function getTopUpMinPiastres(sellerId: string): Promise<number> {
  const list = process.env.TOP_UP_TEST_ACCOUNTS;
  if (!list?.trim()) return STORE_TOP_UP_MIN_PIASTRES;
  const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, sellerId));
  return isTopUpTestAccount(user?.email, list) ? TOP_UP_TEST_MIN_PIASTRES : STORE_TOP_UP_MIN_PIASTRES;
}

export type StartTopUpResult =
  | { success: true; topUpId: string; sessionUrl: string }
  | { success: false; error: StartTopUpError };

type StartTopUpInput = {
  sellerId: string;
  actorId: string;
  amount: unknown;
  email?: string | null;
  /** Paymob's checkout needs a name and phone on the bill; placeholders are used when unknown. */
  fullName?: string | null;
  phone?: string | null;
  returnUrl: string;
  locale?: "ar" | "en";
};

/**
 * Creates a pending top-up row and its checkout with the active provider
 * (`TOP_UP_PROVIDER`). `returnUrl` gets `?topUp=<id>` appended; it only shows
 * the stored status.
 */
export async function startStoreTopUp(input: StartTopUpInput): Promise<StartTopUpResult> {
  const amount = await resolveTopUpValues(input.amount, await getTopUpMinPiastres(input.sellerId));
  if (!amount.success) return amount;
  return openCheckout(input, amount.amount);
}

export type StartPlanCheckoutError = StartTopUpError | Extract<PlanCheckoutQuote, { success: false }>["error"];

/**
 * Pays for Basic or Pro on the payment page (ROADMAP.md F-161). It is a top-up of
 * the plan's price that remembers the plan, so the signed payment event credits
 * the wallet and starts the plan in one transaction (`applyStoreTopUpWebhook`).
 * The amount is worked out here, never taken from the client.
 */
export async function startPlanCheckout(
  input: Omit<StartTopUpInput, "amount"> & { plan: PaidPlanId; interval: PlanInterval },
): Promise<{ success: true; topUpId: string; sessionUrl: string } | { success: false; error: StartPlanCheckoutError }> {
  const quote = await quotePlanCheckout(input.sellerId, input.plan, input.interval);
  if (!quote.success) return quote;
  const amount = await resolveTopUpValues((quote.amountPiastres / 100).toFixed(2));
  if (!amount.success) return amount;
  return openCheckout(input, amount.amount, { plan: input.plan, interval: input.interval });
}

type CheckoutInput = Omit<StartTopUpInput, "amount">;

function openCheckout(input: CheckoutInput, amount: string, plan?: TopUpPlan): Promise<StartTopUpResult> {
  return getActiveTopUpProvider() === "paymob" ? startPaymobTopUp(input, amount, plan) : startKashierTopUp(input, amount, plan);
}

/** The line the seller reads on the payment page. */
const checkoutLabel = (plan?: TopUpPlan) => (plan ? `Tallaby ${PLAN_NAMES[plan.plan]} plan` : "Tallaby store wallet top-up");

async function insertPendingTopUp(input: CheckoutInput, amount: string, provider: TopUpProvider, plan?: TopUpPlan) {
  const [row] = await db
    .insert(sellerWalletTopUps)
    .values({ sellerId: input.sellerId, amount, provider, status: "pending", createdBy: input.actorId, ...(plan && { metadata: { plan } }) })
    .returning({ id: sellerWalletTopUps.id });
  const topUpId = row!.id;
  const url = new URL(input.returnUrl);
  url.searchParams.set("topUp", topUpId);
  return { topUpId, reference: buildStoreTopUpReference(topUpId), returnUrl: url.toString() };
}

async function markSessionFailed(topUpId: string) {
  await db
    .update(sellerWalletTopUps)
    .set({ status: "failed", failureReason: "session_failed", updatedAt: sql`now()` })
    .where(eq(sellerWalletTopUps.id, topUpId));
}

/** Paymob Unified Checkout (Intention API, redirection). The reference comes back as `merchant_order_id`. */
async function startPaymobTopUp(input: CheckoutInput, amount: string, plan?: TopUpPlan): Promise<StartTopUpResult> {
  const config = getPaymobTopUpConfig();
  if (!config) return { success: false, error: "not_configured" };
  const { topUpId, reference, returnUrl } = await insertPendingTopUp(input, amount, "paymob", plan);
  try {
    const cents = Math.round(Number(amount) * 100);
    const intention = await createPaymobIntention({
      secretKey: config.secretKey,
      amount: cents,
      currency: "EGP",
      paymentMethods: config.integrationIds,
      items: [{ name: plan ? checkoutLabel(plan) : "Tallaby wallet top-up", amount: cents, description: checkoutLabel(plan), quantity: 1 }],
      billingData: buildBillingData({
        fullName: input.fullName?.trim() || "Tallaby Seller",
        phone: input.phone?.trim() || "",
        email: input.email?.trim() || "",
        addressLine1: "NA",
        city: "Cairo",
        state: "Cairo",
        country: "EG",
      }),
      specialReference: reference,
      notificationUrl: config.webhookUrl,
      redirectionUrl: returnUrl,
      expirationSeconds: PAYMOB_TOP_UP_EXPIRATION_SECONDS,
    });
    await db
      .update(sellerWalletTopUps)
      .set({
        providerReference: reference,
        // `live`: only a transaction of the same mode may credit it (Paymob's HMAC is the same for test and live).
        metadata: { intentionId: intention.id, paymobOrderId: intention.intention_order_id ?? null, live: config.live, ...(plan && { plan }) },
        updatedAt: sql`now()`,
      })
      .where(eq(sellerWalletTopUps.id, topUpId));
    return { success: true, topUpId, sessionUrl: buildPaymobCheckoutUrl(config.publicKey, intention.client_secret) };
  } catch (error) {
    console.error("[store-top-up] Paymob intention failed", (error as Error)?.message);
    await markSessionFailed(topUpId);
    return { success: false, error: "provider_error" };
  }
}

async function startKashierTopUp(input: CheckoutInput, amount: string, plan?: TopUpPlan): Promise<StartTopUpResult> {
  const config = getKashierConfig();
  if (!config) return { success: false, error: "not_configured" };
  const { topUpId, reference, returnUrl } = await insertPendingTopUp(input, amount, "kashier", plan);

  try {
    const session = await createKashierSession(config, {
      orderReference: reference,
      amount,
      currency: "EGP",
      customerEmail: input.email ?? null,
      customerReference: input.sellerId,
      merchantRedirect: returnUrl,
      display: input.locale ?? "ar",
      description: checkoutLabel(plan),
      metaData: { kind: "store_wallet_top_up", topUpId },
    });
    await db
      .update(sellerWalletTopUps)
      .set({ providerReference: reference, metadata: { sessionId: session.sessionId, ...(plan && { plan }) }, updatedAt: sql`now()` })
      .where(eq(sellerWalletTopUps.id, topUpId));
    return { success: true, topUpId, sessionUrl: session.sessionUrl };
  } catch (error) {
    console.error("[store-top-up] Kashier session failed", (error as Error)?.message);
    await markSessionFailed(topUpId);
    return { success: false, error: "provider_error" };
  }
}

export type TopUpWebhookOutcome = "credited" | "failed" | "processing" | "duplicate" | "ignored";

/**
 * Applies one signed provider payment event to a top-up (P6-10): a Kashier
 * `pay` event or a Paymob transaction callback. Idempotent: the row is locked
 * and only moves out of pending/processing once; the wallet entry is claimed
 * by `top_up:<id>`. A paid amount different from the requested one fails the
 * top-up and credits nothing. A row of the other provider is never touched.
 *
 * Paymob's hosted page lets the seller try again after a declined card on the
 * same checkout, so a Paymob row that failed only as `payment_failed` can still
 * be credited by a later SUCCESS of that checkout (never after an amount mismatch).
 */
export async function applyStoreTopUpWebhook(input: {
  topUpId: string;
  status: "SUCCESS" | "FAILURE" | "PENDING" | string;
  amount: string | number;
  currency: string | null | undefined;
  transactionId: string;
  /** Who signed the event; defaults to Kashier (the first provider). */
  provider?: TopUpProvider;
  /** Paymob `is_live` of the transaction: a test payment never credits a live top-up, nor the reverse. */
  live?: boolean | null;
}): Promise<TopUpWebhookOutcome> {
  const provider = input.provider ?? "kashier";
  return db.transaction(async (tx) => {
    const [topUp] = await tx
      .select()
      .from(sellerWalletTopUps)
      .where(eq(sellerWalletTopUps.id, input.topUpId))
      .for("update");
    if (!topUp) return "ignored";
    if (topUp.provider !== provider) {
      console.error("[store-top-up] webhook from another provider", { topUpId: topUp.id, row: topUp.provider, event: provider });
      return "ignored";
    }
    const rowLive = (topUp.metadata as { live?: unknown } | null)?.live;
    if (typeof rowLive === "boolean" && typeof input.live === "boolean" && rowLive !== input.live) {
      console.error("[store-top-up] transaction mode does not match the top-up", { topUpId: topUp.id, rowLive, eventLive: input.live });
      return "ignored";
    }
    const retriedAfterDecline =
      provider === "paymob" &&
      input.status === "SUCCESS" &&
      topUp.status === "failed" &&
      topUp.failureReason === "payment_failed";
    if (topUp.status !== "pending" && topUp.status !== "processing" && !retriedAfterDecline) return "duplicate";

    const pending = and(
      eq(sellerWalletTopUps.id, topUp.id),
      inArray(sellerWalletTopUps.status, retriedAfterDecline ? ["failed"] : ["pending", "processing"]),
    );
    const transactionId = String(input.transactionId);

    if (input.status === "PENDING") {
      await tx
        .update(sellerWalletTopUps)
        .set({ status: "processing", providerTransactionId: transactionId, updatedAt: sql`now()` })
        .where(pending);
      return "processing";
    }

    if (input.status !== "SUCCESS") {
      await tx
        .update(sellerWalletTopUps)
        .set({ status: "failed", providerTransactionId: transactionId, failureReason: "payment_failed", updatedAt: sql`now()` })
        .where(pending);
      return "failed";
    }

    const paid = Number(input.amount);
    const paidPiastres = Number.isFinite(paid) ? Math.round(paid * 100) : NaN;
    if (paidPiastres !== Math.round(Number(topUp.amount) * 100) || (input.currency ?? "EGP") !== "EGP") {
      console.error("[store-top-up] amount/currency mismatch", { topUpId: topUp.id, expected: topUp.amount, paid: input.amount });
      await tx
        .update(sellerWalletTopUps)
        .set({
          status: "failed",
          providerTransactionId: transactionId,
          failureReason: `amount_mismatch: expected ${topUp.amount} EGP, received ${input.amount} ${input.currency ?? ""}`.trim(),
          updatedAt: sql`now()`,
        })
        .where(pending);
      return "failed";
    }

    try {
      const credit = topUpCredit(topUp);
      const entry = await postStoreWalletEntry(tx, {
        sellerId: topUp.sellerId,
        type: "top_up",
        amount: credit.amount,
        currency: credit.currency,
        referenceType: "top_up",
        referenceId: topUp.id,
        description: provider === "paymob" ? "Wallet top-up (Paymob)" : "Wallet top-up (Kashier)",
        metadata: { provider, transactionId },
        createdBy: topUp.createdBy,
      });
      await tx
        .update(sellerWalletTopUps)
        .set({
          status: "succeeded",
          providerTransactionId: transactionId,
          transactionId: entry.entryId,
          // A Paymob checkout retried after a decline clears its old reason.
          ...(retriedAfterDecline && { failureReason: null }),
          updatedAt: sql`now()`,
        })
        .where(pending);
      // The referrer's 20 % (F-37), in this transaction: never missed, never doubled. A plan bought from the wallet later earns nothing more.
      await postReferralCommission(tx, { id: topUp.id, sellerId: topUp.sellerId, amount: topUpCommissionBase(topUp), credit });
      // Bonus credits (F-202d): in its own savepoint, never throws.
      await recordFirstPayment(tx, topUp.sellerId);
      const plan = topUpPlan(topUp.metadata);
      if (plan) {
        const result = await startPaidForPlan(tx, topUp, plan, paidPiastres);
        await tx
          .update(sellerWalletTopUps)
          .set({ metadata: { ...(topUp.metadata as Record<string, unknown>), plan: { ...plan, result } } })
          .where(eq(sellerWalletTopUps.id, topUp.id));
      }
      return "credited";
    } catch (error) {
      if (error instanceof DuplicateStoreWalletEntryError) return "duplicate";
      throw error;
    }
  });
}

/**
 * Starts the plan this payment was for, in a savepoint: whatever goes wrong with
 * the plan, the credit stays. Returns "started" or the reason, for the result page.
 */
async function startPaidForPlan(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  topUp: { id: string; sellerId: string; createdBy: string | null },
  { plan, interval }: TopUpPlan,
  paidPiastres: number,
): Promise<string> {
  try {
    const started = await tx.transaction((sp) =>
      startPlanFromPayment(sp, { sellerId: topUp.sellerId, actorId: topUp.createdBy, plan, interval, paidPiastres }),
    );
    if (started.success) return "started";
    console.error("[store-top-up] paid plan not started", { topUpId: topUp.id, reason: started.error });
    return started.error;
  } catch (error) {
    console.error("[store-top-up] paid plan failed", { topUpId: topUp.id, error: (error as Error)?.message });
    return "failed";
  }
}

export type PaymobReconcileOutcome =
  | TopUpWebhookOutcome
  | "not_paid"
  | "expired"
  | "skipped"
  | "not_configured"
  | "error";

/** A Paymob checkout is payable for 24 h; an unpaid top-up is closed a little after that. */
const PAYMOB_TOP_UP_EXPIRE_AFTER_MS = (PAYMOB_TOP_UP_EXPIRATION_SECONDS + 60 * 60) * 1000;

/**
 * Asks Paymob directly whether this Paymob top-up was paid, and settles it through the same
 * idempotent `applyStoreTopUpWebhook` a callback uses (owner, 2026-12-24: a callback was lost).
 * Paymob's authenticated inquiry API is the source, never the browser. A credit sends the
 * top-up email (sent once per top-up by the backend). An unpaid top-up past the checkout's
 * expiry is closed as `cancelled` / `expired`. Never throws.
 */
export async function reconcilePaymobTopUp(topUpId: string): Promise<PaymobReconcileOutcome> {
  try {
    const [row] = await db
      .select({
        id: sellerWalletTopUps.id,
        provider: sellerWalletTopUps.provider,
        status: sellerWalletTopUps.status,
        failureReason: sellerWalletTopUps.failureReason,
        reference: sellerWalletTopUps.providerReference,
        createdAt: sellerWalletTopUps.createdAt,
      })
      .from(sellerWalletTopUps)
      .where(eq(sellerWalletTopUps.id, topUpId));
    if (!row || row.provider !== "paymob" || !row.reference) return "skipped";
    const open =
      row.status === "pending" || row.status === "processing" || (row.status === "failed" && row.failureReason === "payment_failed");
    if (!open) return "skipped";

    const apiKey = getPaymobTopUpConfig()?.apiKey;
    if (!apiKey) return "not_configured";

    const transaction = await inquirePaymobTransaction(apiKey, row.reference);
    const status = transaction && paymobMerchantOrderId(transaction) === row.reference ? paymobTopUpStatus(transaction) : null;
    if (!transaction || !status) {
      if (row.status === "pending" && Date.now() - new Date(row.createdAt).getTime() > PAYMOB_TOP_UP_EXPIRE_AFTER_MS) {
        await db
          .update(sellerWalletTopUps)
          .set({ status: "cancelled", failureReason: "expired", updatedAt: sql`now()` })
          .where(and(eq(sellerWalletTopUps.id, row.id), eq(sellerWalletTopUps.status, "pending")));
        return "expired";
      }
      return "not_paid";
    }

    const outcome = await applyStoreTopUpWebhook({
      topUpId: row.id,
      status,
      amount: transaction.amount_cents / 100,
      currency: transaction.currency,
      transactionId: String(transaction.id),
      provider: "paymob",
      live: typeof transaction.is_live === "boolean" ? transaction.is_live : null,
    });
    if (outcome === "credited") {
      await sendStoreWalletTopUpEmail({ topUpId: row.id }).catch((error) =>
        console.error("[store-top-up] top-up email after reconcile failed", (error as Error)?.message),
      );
    }
    return outcome;
  } catch (error) {
    console.error("[store-top-up] Paymob reconcile failed", { topUpId, error: (error as Error)?.message });
    return "error";
  }
}

/**
 * The safety net for lost Paymob callbacks: every open Paymob top-up between 2 minutes and
 * 3 days old, oldest first, at most `limit` a run (each is one Paymob request). Safe to run
 * often and in parallel: settling is idempotent. Returns counts only.
 */
export async function reconcileOpenPaymobTopUps(limit = 40): Promise<Record<PaymobReconcileOutcome, number>> {
  const rows = await db
    .select({ id: sellerWalletTopUps.id })
    .from(sellerWalletTopUps)
    .where(
      and(
        eq(sellerWalletTopUps.provider, "paymob"),
        inArray(sellerWalletTopUps.status, ["pending", "processing"]),
        sql`${sellerWalletTopUps.createdAt} < now() - interval '2 minutes'`,
        sql`${sellerWalletTopUps.createdAt} > now() - interval '3 days'`,
      ),
    )
    .orderBy(sellerWalletTopUps.createdAt)
    .limit(limit);
  const counts = { credited: 0, failed: 0, processing: 0, duplicate: 0, ignored: 0, not_paid: 0, expired: 0, skipped: 0, not_configured: 0, error: 0 };
  for (const { id } of rows) counts[await reconcilePaymobTopUp(id)] += 1;
  return counts;
}

/** One top-up of this seller, for the return page. Never another seller's. */
export async function getStoreTopUp(sellerId: string, topUpId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(topUpId)) return null;
  const [row] = await db
    .select({
      id: sellerWalletTopUps.id,
      amount: sellerWalletTopUps.amount,
      status: sellerWalletTopUps.status,
      provider: sellerWalletTopUps.provider,
      creditAmount: sellerWalletTopUps.creditAmount,
      creditCurrency: sellerWalletTopUps.creditCurrency,
      createdAt: sellerWalletTopUps.createdAt,
      metadata: sellerWalletTopUps.metadata,
    })
    .from(sellerWalletTopUps)
    .where(and(eq(sellerWalletTopUps.id, topUpId), eq(sellerWalletTopUps.sellerId, sellerId)));
  if (!row) return null;
  const { metadata, ...topUp } = row;
  return { ...topUp, plan: topUpPlan(metadata) };
}
