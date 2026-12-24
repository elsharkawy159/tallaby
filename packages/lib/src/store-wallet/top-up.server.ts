import { and, db, eq, inArray, sellerWalletTopUps, sql } from "@workspace/db";
import { DuplicateStoreWalletEntryError, postStoreWalletEntry } from "@workspace/db/wallet";
import { createKashierSession, getKashierConfig } from "../kashier";
import { buildBillingData, buildPaymobCheckoutUrl, createPaymobIntention, getPaymobTopUpConfig } from "../paymob";
import { postReferralCommission } from "../referrals/referrals.server";
import {
  buildStoreTopUpReference,
  parseStoreTopUpAmount,
  resolveTopUpProvider,
  topUpCommissionBase,
  topUpCredit,
  type TopUpProvider,
} from "./top-up.lib";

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
 * The row values for a top-up of this seller-entered EGP amount: EGP 200 to EGP 20,000, no
 * VAT, no USD credit (the wallet is EGP since 0217). Pure after parsing; it reads nothing.
 */
async function resolveTopUpValues(raw: unknown): Promise<
  | { success: true; amount: string; values: { amount: string } }
  | { success: false; error: "invalid" | "too_small" | "too_large" | "not_configured" }
> {
  const parsed = parseStoreTopUpAmount(raw);
  return parsed.success ? { success: true, amount: parsed.amount, values: { amount: parsed.amount } } : parsed;
}

export { resolveTopUpValues };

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
  const amount = await resolveTopUpValues(input.amount);
  if (!amount.success) return amount;
  return getActiveTopUpProvider() === "paymob"
    ? startPaymobTopUp(input, amount.amount)
    : startKashierTopUp(input, amount.amount);
}

async function insertPendingTopUp(input: StartTopUpInput, amount: string, provider: TopUpProvider) {
  const [row] = await db
    .insert(sellerWalletTopUps)
    .values({ sellerId: input.sellerId, amount, provider, status: "pending", createdBy: input.actorId })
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
async function startPaymobTopUp(input: StartTopUpInput, amount: string): Promise<StartTopUpResult> {
  const config = getPaymobTopUpConfig();
  if (!config) return { success: false, error: "not_configured" };
  const { topUpId, reference, returnUrl } = await insertPendingTopUp(input, amount, "paymob");
  try {
    const cents = Math.round(Number(amount) * 100);
    const intention = await createPaymobIntention({
      secretKey: config.secretKey,
      amount: cents,
      currency: "EGP",
      paymentMethods: config.integrationIds,
      items: [{ name: "Tallaby wallet top-up", amount: cents, description: "Tallaby store wallet top-up", quantity: 1 }],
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
        metadata: { intentionId: intention.id, paymobOrderId: intention.intention_order_id ?? null },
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

async function startKashierTopUp(input: StartTopUpInput, amount: string): Promise<StartTopUpResult> {
  const config = getKashierConfig();
  if (!config) return { success: false, error: "not_configured" };
  const { topUpId, reference, returnUrl } = await insertPendingTopUp(input, amount, "kashier");

  try {
    const session = await createKashierSession(config, {
      orderReference: reference,
      amount,
      currency: "EGP",
      customerEmail: input.email ?? null,
      customerReference: input.sellerId,
      merchantRedirect: returnUrl,
      display: input.locale ?? "ar",
      description: "Tallaby store wallet top-up",
      metaData: { kind: "store_wallet_top_up", topUpId },
    });
    await db
      .update(sellerWalletTopUps)
      .set({ providerReference: reference, metadata: { sessionId: session.sessionId }, updatedAt: sql`now()` })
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
      // The referrer's reward (F-37: EGP 100 when the EGP 200 line is crossed), in this transaction: never missed, never doubled.
      await postReferralCommission(tx, { id: topUp.id, sellerId: topUp.sellerId, amount: topUpCommissionBase(topUp), credit });
      return "credited";
    } catch (error) {
      if (error instanceof DuplicateStoreWalletEntryError) return "duplicate";
      throw error;
    }
  });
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
    })
    .from(sellerWalletTopUps)
    .where(and(eq(sellerWalletTopUps.id, topUpId), eq(sellerWalletTopUps.sellerId, sellerId)));
  return row ?? null;
}
