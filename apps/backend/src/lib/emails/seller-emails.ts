import { createHash } from "node:crypto";
import { createElement } from "react";
import {
  and,
  db,
  desc,
  eq,
  identityChecks,
  isNull,
  sellers,
  sellerWalletTopUps,
  stores,
  tallabyPayPayouts,
  tallabyPayWallets,
  themeRequests,
  users,
} from "@workspace/db";
import {
  getEmailMessages,
  interpolate,
  resolveEmailLocale,
  SellerLowStockEmail,
  SellerNewOrderEmail,
  SellerOrderCancelledEmail,
  SellerStoreCreatedEmail,
  SellerTallabyPayEmail,
  SellerThemeRequestEmail,
  SellerWalletTopUpEmail,
  type CancelledBy,
  type EmailLocale,
  type TopUpMethod,
} from "@workspace/emails";
import { TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { PLAN_NAMES } from "@workspace/lib/plans";
import { daysUntilOffline, getOrderLock } from "@workspace/lib/billing/order-lock";
import { storeHostname, storeUrl } from "@workspace/lib/storefront";
import { topUpCredit, topUpPlan } from "@workspace/lib/store-wallet";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { themeRequestsPath } from "@workspace/lib/theme-requests";
import { EMAIL_TYPES } from "../email-delivery";
import { addDays, DASHBOARD_URL, formatDate, formatDateTime, formatMoney, joinUrl, egpAmountText, SITE_URL } from "./format";
import { itemsBySeller, lineItem, loadOrderEmailContext, type OrderEmailContext } from "./order-context";
import { sendOnce, type SendOnceResult } from "./send-once";

/**
 * Low-stock line (PLAN.md has no per-product threshold yet): the same fixed
 * threshold the dashboard "needs attention" card uses.
 */
export const LOW_STOCK_THRESHOLD = 10;
/** Ship-by promise shown on a new order: 48 hours. */
const SHIP_WITHIN_DAYS = 2;
const ESTIMATED_DELIVERY_DAYS = 5;

const SETTINGS_URL = joinUrl(DASHBOARD_URL, "/settings");

interface SellerRecipient {
  email: string;
  locale: EmailLocale;
  storeName: string;
}

/** The seller's login email (sellers.id = users.id), else the support address. */
async function loadSeller(sellerId: string, storeId?: string | null): Promise<SellerRecipient | null> {
  const [row] = await db
    .select({
      email: users.email,
      preferredLanguage: users.preferredLanguage,
      supportEmail: sellers.supportEmail,
      displayName: sellers.displayName,
    })
    .from(sellers)
    .innerJoin(users, eq(users.id, sellers.id))
    .where(eq(sellers.id, sellerId))
    .limit(1);
  if (!row) return null;
  const email = row.email?.trim() || row.supportEmail?.trim();
  if (!email) return null;

  // The store the email is about: the order's store, else the seller's primary one.
  const [store] = await db
    .select({ name: stores.name })
    .from(stores)
    .where(
      storeId
        ? and(eq(stores.id, storeId), eq(stores.sellerId, sellerId))
        : and(eq(stores.sellerId, sellerId), eq(stores.isPrimary, true), isNull(stores.deletedAt)),
    )
    .limit(1);

  return {
    email,
    locale: resolveEmailLocale(row.preferredLanguage),
    storeName: store?.name ?? row.displayName ?? "Tallaby",
  };
}

/** The order on its store's Orders page (F-145d); no store = the old address, which redirects to the selected store. */
function orderLink(orderId: string, storeId: string | null | undefined): string {
  return joinUrl(DASHBOARD_URL, storeId ? `/stores/${storeId}/orders?order=${orderId}` : `/orders?order=${orderId}`);
}

type Sent = Record<string, SendOnceResult>;

/**
 * A seller who isn't activated sees no order at all (ROADMAP.md F-84; owner
 * 2026-11-16), so their order emails, which carry the customer, items and
 * amounts, are held: the bell and push already say a new order came, with no
 * details. Held mail is not sent later (sendOnce never ran for it). Read fresh;
 * if the check fails nothing is locked (getOrderLock).
 */
async function ordersLockedFor(sellerId: string): Promise<boolean> {
  return (await getOrderLock(sellerId)).ordersLocked;
}

/* ------------------------------------------------------------------------ */

/**
 * "New order" to every seller in the order, once per (order, seller). Orders
 * still waiting for an online payment are skipped: the payment webhook calls
 * this again once the order is confirmed.
 */
export async function sendSellerNewOrders(orderId: string): Promise<Sent> {
  const ctx = await loadOrderEmailContext(orderId);
  if (!ctx) return {};
  if (ctx.order.status === "payment_processing" || ctx.order.status === "cancelled") return {};

  const results: Sent = {};
  for (const [sellerId, items] of itemsBySeller(ctx)) {
    if (await ordersLockedFor(sellerId)) {
      results[sellerId] = { status: "skipped", reason: "orders_locked" };
      continue;
    }
    const seller = await loadSeller(sellerId, ctx.order.storeId);
    if (!seller) {
      results[sellerId] = { status: "skipped", reason: "no_email" };
      continue;
    }
    const money = (value: string | number | null | undefined) => formatMoney(value, seller.locale, ctx.currency);
    const subtotal = items.reduce((sum, item) => sum + Number(item.subtotal ?? 0), 0);
    const shipping = items.reduce((sum, item) => sum + Number(item.shippingCost ?? 0), 0);
    // A single-seller order carries the whole shipping charge on the order.
    const shippingTotal = itemsBySeller(ctx).size === 1 ? Number(ctx.order.shippingCost ?? 0) : shipping;
    const total = money(subtotal + shippingTotal);
    const copy = getEmailMessages(seller.locale).sellerNewOrder;
    const paymentLabel = sellerPaymentLabel(ctx, seller.locale);
    const pickup = ctx.order.deliveryMethod === "pickup";
    const nothingToShip = ctx.order.isDigitalOnly || pickup;

    results[sellerId] = await sendOnce({
      emailType: EMAIL_TYPES.sellerNewOrder,
      referenceId: items[0]!.id,
      recipient: seller.email,
      subject: interpolate(copy.subject, { orderNumber: ctx.order.orderNumber, total }),
      content: createElement(SellerNewOrderEmail, {
        locale: seller.locale,
        storeName: seller.storeName,
        settingsUrl: SETTINGS_URL,
        customerName: ctx.customerName || "—",
        orderNumber: ctx.order.orderNumber,
        placedAt: formatDateTime(ctx.order.createdAt, seller.locale),
        total,
        subtotal: money(subtotal),
        shipping: money(shippingTotal),
        paymentMethod: paymentLabel,
        isCashOnDelivery: ctx.isCashOnDelivery,
        shipBy: nothingToShip ? null : formatDate(addDays(ctx.order.createdAt, SHIP_WITHIN_DAYS), seller.locale),
        promisedBy: nothingToShip ? null : formatDate(addDays(ctx.order.createdAt, ESTIMATED_DELIVERY_DAYS), seller.locale),
        items: items.map((item) => ({ ...lineItem(ctx, item), price: money(item.subtotal) })),
        shippingAddress: ctx.address,
        pickup,
        links: { order: orderLink(orderId, ctx.order.storeId) },
      }),
      metadata: { orderId, sellerId },
    });
  }
  return results;
}

function sellerPaymentLabel(ctx: OrderEmailContext, locale: EmailLocale): string {
  const labels = getEmailMessages(locale).paymentMethods;
  const key = (ctx.order.paymentMethod ?? "").toLowerCase();
  return labels[key] ?? ctx.order.paymentMethod ?? "—";
}

/** "Order cancelled" to the sellers of a cancelled order. A seller who cancelled it themselves is not told. */
export async function sendSellerOrderCancelled(orderId: string, cancelledBy: CancelledBy): Promise<Sent> {
  if (cancelledBy === "seller") return {};
  const ctx = await loadOrderEmailContext(orderId);
  if (!ctx || ctx.order.status !== "cancelled") return {};

  const results: Sent = {};
  for (const [sellerId, items] of itemsBySeller(ctx)) {
    if (await ordersLockedFor(sellerId)) continue;
    const seller = await loadSeller(sellerId, ctx.order.storeId);
    if (!seller) continue;
    const money = (value: string | number | null | undefined) => formatMoney(value, seller.locale, ctx.currency);
    const value = items.reduce((sum, item) => sum + Number(item.subtotal ?? 0), 0);
    results[sellerId] = await sendOnce({
      emailType: EMAIL_TYPES.sellerOrderCancelled,
      referenceId: items[0]!.id,
      recipient: seller.email,
      subject: interpolate(getEmailMessages(seller.locale).sellerOrderCancelled.subject, { orderNumber: ctx.order.orderNumber }),
      content: createElement(SellerOrderCancelledEmail, {
        locale: seller.locale,
        storeName: seller.storeName,
        settingsUrl: SETTINGS_URL,
        orderNumber: ctx.order.orderNumber,
        cancelledAt: formatDateTime(ctx.order.cancelledAt ?? new Date().toISOString(), seller.locale),
        byCustomer: cancelledBy === "customer",
        reason: cancelledBy === "customer" ? ctx.order.notes?.trim() || null : null,
        value: money(value),
        // Every cancel path puts the stock back (ecommerce cancelOrder, shipment status, admin).
        stockRestored: true,
        items: items.map((item) => ({ ...lineItem(ctx, item), price: money(item.subtotal) })),
        links: { order: orderLink(orderId, ctx.order.storeId) },
      }),
      metadata: { orderId, sellerId, cancelledBy },
    });
  }
  return results;
}

/**
 * Low-stock alert after an order: lists the seller's items in this order whose
 * stock fell to the threshold or below BECAUSE of this order (it was above
 * before), so a product that stays low doesn't alert on every sale.
 */
export async function sendSellerLowStock(orderId: string): Promise<Sent> {
  const ctx = await loadOrderEmailContext(orderId);
  if (!ctx) return {};

  const results: Sent = {};
  for (const [sellerId, items] of itemsBySeller(ctx)) {
    const low = items
      .map((item) => {
        // Unlimited stock (0138, F-51): never low.
        if (item.product?.trackStock === false) return null;
        const tracked = item.variantId ? item.productVariant?.stock : item.product?.quantity;
        if (tracked === null || tracked === undefined) return null;
        const remaining = Number(tracked);
        if (!Number.isFinite(remaining)) return null;
        const crossed = remaining <= LOW_STOCK_THRESHOLD && remaining + item.quantity > LOW_STOCK_THRESHOLD;
        return crossed ? { item, remaining } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
    if (low.length === 0) continue;

    const seller = await loadSeller(sellerId, ctx.order.storeId);
    if (!seller) continue;
    const copy = getEmailMessages(seller.locale).sellerLowStock;
    results[sellerId] = await sendOnce({
      emailType: EMAIL_TYPES.sellerLowStock,
      referenceId: items[0]!.id,
      recipient: seller.email,
      subject: low.length === 1 ? copy.subjectOne : interpolate(copy.subject, { count: low.length }),
      content: createElement(SellerLowStockEmail, {
        locale: seller.locale,
        storeName: seller.storeName,
        settingsUrl: SETTINGS_URL,
        items: low.map(({ item, remaining }) => {
          const line = lineItem(ctx, item);
          return { name: line.name, variant: line.variant, sku: line.sku, imageUrl: line.imageUrl, remaining };
        }),
        // The order's store's Products pages (F-87c); a marketplace order (no store) keeps the old path, which redirects.
        links: { products: joinUrl(DASHBOARD_URL, ctx.order.storeId ? `/stores/${ctx.order.storeId}/products` : "/products") },
      }),
      metadata: { orderId, sellerId, products: low.map(({ item }) => item.productId) },
    });
  }
  return results;
}

/* ------------------------------------------------------------------------ */

const TOP_UP_METHODS: Record<string, TopUpMethod> = {
  // Card, Meeza, mobile wallet or Apple Pay: Kashier doesn't say which here.
  kashier: "kashier",
  paymob: "paymob",
  vodafone_cash: "wallet",
  e_cash: "wallet",
  orange_cash: "wallet",
  we_pay: "wallet",
  instapay: "instapay",
  bank_transfer: "bank_transfer",
  manual: "manual",
};

/** Store-wallet top-up credited (Kashier or Paymob, or an approved manual transfer made before 2026-11-16). */
export async function sendSellerWalletTopUp(topUpId: string, balanceAfter?: string | number | null): Promise<SendOnceResult> {
  const [topUp] = await db.select().from(sellerWalletTopUps).where(eq(sellerWalletTopUps.id, topUpId)).limit(1);
  if (!topUp) return { status: "skipped", reason: "not_found" };
  if (topUp.status !== "succeeded") return { status: "skipped", reason: "not_succeeded" };

  const seller = await loadSeller(topUp.sellerId);
  if (!seller) return { status: "skipped", reason: "no_email" };

  let balance = balanceAfter;
  if (balance === undefined || balance === null) {
    const [row] = await db.select({ balance: sellers.walletBalance }).from(sellers).where(eq(sellers.id, topUp.sellerId)).limit(1);
    balance = row?.balance ?? null;
  }
  // What the wallet got: the EGP paid (wallets are EGP since 0217; `topUpCredit` keeps the old USD credit out).
  const credit = topUpCredit(topUp);
  const money = (value: string | number | null | undefined) => formatMoney(value, seller.locale, credit.currency);
  const amount = money(credit.amount);
  const copy = getEmailMessages(seller.locale).sellerWalletTopUp;
  const balanceLabel = balance === null ? amount : money(balance);
  // A payment that started a plan (F-161) was spent on it at once, so "previous balance" would be wrong.
  const paidPlan = topUpPlan(topUp.metadata);
  const planName = paidPlan?.result === "started" ? PLAN_NAMES[paidPlan.plan] : null;
  const previous = balance === null || planName ? null : money(Number(balance) - Number(credit.amount));

  return sendOnce({
    emailType: EMAIL_TYPES.sellerWalletTopUp,
    referenceId: topUp.id,
    recipient: seller.email,
    subject: planName ? interpolate(copy.plan.subject, { plan: planName }) : interpolate(copy.subject, { amount }),
    content: createElement(SellerWalletTopUpEmail, {
      locale: seller.locale,
      storeName: seller.storeName,
      settingsUrl: SETTINGS_URL,
      amount,
      balance: balanceLabel,
      previousBalance: previous,
      planName,
      reference: (topUp.providerTransactionId ?? topUp.id.slice(0, 8)).toUpperCase(),
      method: TOP_UP_METHODS[topUp.provider] ?? "manual",
      date: formatDate(topUp.updatedAt, seller.locale),
      links: { wallet: joinUrl(DASHBOARD_URL, "/wallet"), topUp: joinUrl(DASHBOARD_URL, "/wallet/top-up") },
    }),
    metadata: { amount: topUp.amount, provider: topUp.provider },
  });
}

/** The store-ready email is always in Arabic, whatever the seller's language (owner, 2026-11-22). */
const STORE_CREATED_LOCALE: EmailLocale = "ar";

/** Onboarding email for a newly created store (signup's primary store or an extra one). */
export async function sendSellerStoreCreated(storeId: string): Promise<SendOnceResult> {
  const [store] = await db
    .select({ id: stores.id, sellerId: stores.sellerId, name: stores.name, subdomain: stores.subdomain })
    .from(stores)
    .where(and(eq(stores.id, storeId), isNull(stores.deletedAt)))
    .limit(1);
  if (!store) return { status: "skipped", reason: "not_found" };

  const seller = await loadSeller(store.sellerId, store.id);
  if (!seller) return { status: "skipped", reason: "no_email" };
  const [customDomain, lock] = await Promise.all([
    findActiveCustomDomainForSubdomain(store.subdomain).catch(() => null),
    getOrderLock(store.sellerId),
  ]);
  // Only a seller who isn't activated and still has free days is told about them.
  const daysLeft = lock.grace && !lock.storeOffline ? daysUntilOffline(lock.grace) : 0;

  return sendOnce({
    emailType: EMAIL_TYPES.sellerStoreCreated,
    referenceId: store.id,
    recipient: seller.email,
    subject: getEmailMessages(STORE_CREATED_LOCALE).sellerStoreCreated.subject,
    content: createElement(SellerStoreCreatedEmail, {
      locale: STORE_CREATED_LOCALE,
      storeName: store.name,
      settingsUrl: SETTINGS_URL,
      storeUrl: storeUrl(store.subdomain, customDomain),
      storeHost: storeHostname(store.subdomain, customDomain),
      trial: daysLeft > 0 ? { days: daysLeft, minTopUp: egpAmountText(TOP_UP_MIN_PIASTRES, STORE_CREATED_LOCALE) } : null,
      links: {
        addProduct: joinUrl(DASHBOARD_URL, `/stores/${store.id}/products/add`),
        design: joinUrl(DASHBOARD_URL, `/stores/${store.id}/website/design`),
        help: joinUrl(SITE_URL, "/faq"),
      },
    }),
  });
}

/**
 * "Request a theme" outcome (ROADMAP.md F-77, 0156). Reads the request's
 * CURRENT status: only ready or declined send, each once per request (the
 * email_deliveries claim on (type, request id)), so saving the same status
 * again, or a retry, sends nothing.
 */
export async function sendSellerThemeRequestUpdate(requestId: string): Promise<SendOnceResult> {
  const [request] = await db
    .select({
      id: themeRequests.id,
      sellerId: themeRequests.sellerId,
      storeId: themeRequests.storeId,
      status: themeRequests.status,
      adminReply: themeRequests.adminReply,
      description: themeRequests.description,
      referenceUrl: themeRequests.referenceUrl,
      createdAt: themeRequests.createdAt,
    })
    .from(themeRequests)
    .where(eq(themeRequests.id, requestId))
    .limit(1);
  if (!request) return { status: "skipped", reason: "not_found" };
  if (request.status !== "ready" && request.status !== "declined") return { status: "skipped", reason: "not_final" };

  const seller = await loadSeller(request.sellerId, request.storeId);
  if (!seller) return { status: "skipped", reason: "no_email" };

  const status = request.status;
  const copy = getEmailMessages(seller.locale).sellerThemeRequest[status];
  const rawSummary = (request.description ?? request.referenceUrl ?? "").replace(/s+/g, " ").trim();
  const summary = rawSummary.length > 140 ? `${rawSummary.slice(0, 139)}…` : rawSummary;

  return sendOnce({
    emailType: status === "ready" ? EMAIL_TYPES.themeRequestReady : EMAIL_TYPES.themeRequestDeclined,
    referenceId: request.id,
    recipient: seller.email,
    subject: copy.subject,
    content: createElement(SellerThemeRequestEmail, {
      locale: seller.locale,
      storeName: seller.storeName,
      settingsUrl: SETTINGS_URL,
      status,
      reply: request.adminReply,
      summary: summary || null,
      requestedAt: formatDate(request.createdAt, seller.locale),
      links: { templates: joinUrl(DASHBOARD_URL, themeRequestsPath(request.storeId)) },
    }),
    metadata: { status },
  });
}

/* ------------------------------------------------------------------------ */
/* Tallaby Pay (ROADMAP.md F-100g)                                           */
/* ------------------------------------------------------------------------ */

const tallabyPayEarningsUrl = (storeId: string | null) =>
  joinUrl(DASHBOARD_URL, storeId ? `/stores/${storeId}/earnings` : "/stores");

/**
 * A withdrawal was paid or rejected. Reads the payout's CURRENT status: only
 * `paid` and `rejected` send, each once per payout (the email_deliveries
 * claim), so a retry sends nothing.
 */
export async function sendSellerTallabyPayPayout(payoutId: string): Promise<SendOnceResult> {
  const [payout] = await db
    .select({
      id: tallabyPayPayouts.id,
      sellerId: tallabyPayPayouts.sellerId,
      storeId: tallabyPayPayouts.storeId,
      amount: tallabyPayPayouts.amount,
      status: tallabyPayPayouts.status,
      reference: tallabyPayPayouts.reference,
      rejectionReason: tallabyPayPayouts.rejectionReason,
      reviewedAt: tallabyPayPayouts.reviewedAt,
    })
    .from(tallabyPayPayouts)
    .where(eq(tallabyPayPayouts.id, payoutId))
    .limit(1);
  if (!payout) return { status: "skipped", reason: "not_found" };
  if (payout.status !== "paid" && payout.status !== "rejected") return { status: "skipped", reason: "not_final" };

  const seller = await loadSeller(payout.sellerId, payout.storeId);
  if (!seller) return { status: "skipped", reason: "no_email" };

  const kind = payout.status === "paid" ? "payoutPaid" : "payoutRejected";
  const amount = formatMoney(payout.amount, seller.locale, "EGP");
  const copy = getEmailMessages(seller.locale).sellerTallabyPay[kind];

  return sendOnce({
    emailType: kind === "payoutPaid" ? EMAIL_TYPES.tallabyPayPayoutPaid : EMAIL_TYPES.tallabyPayPayoutRejected,
    referenceId: payout.id,
    recipient: seller.email,
    subject: interpolate(copy.subject, { amount }),
    content: createElement(SellerTallabyPayEmail, {
      locale: seller.locale,
      storeName: seller.storeName,
      settingsUrl: SETTINGS_URL,
      kind,
      amount,
      reference: kind === "payoutPaid" ? payout.reference : null,
      reason: kind === "payoutRejected" ? payout.rejectionReason : null,
      date: formatDate(payout.reviewedAt, seller.locale),
      links: { earnings: tallabyPayEarningsUrl(payout.storeId) },
    }),
    metadata: { status: payout.status, storeId: payout.storeId },
  });
}

/** A stable uuid-shaped id for one event (sha-256 of the key), for the email claim. */
export function tallabyPayEventUuid(key: string): string {
  const h = createHash("sha256").update(key).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * The seller's identity was not verified. Reads the CURRENT status of the last
 * ID they sent from Tallaby Pay (0268):
 * only `rejected` sends, once per rejection (an identity sent again and
 * rejected again mails again).
 */
export async function sendSellerTallabyPayKycRejected(sellerId: string): Promise<SendOnceResult> {
  const [kyc] = await db
    .select({
      sellerId: identityChecks.userId,
      status: identityChecks.status,
      rejectionReason: identityChecks.rejectionReason,
      reviewedAt: identityChecks.reviewedAt,
    })
    .from(identityChecks)
    .where(and(eq(identityChecks.userId, sellerId), eq(identityChecks.source, "tallaby_pay")))
    .orderBy(desc(identityChecks.submittedAt))
    .limit(1);
  if (!kyc) return { status: "skipped", reason: "not_found" };
  if (kyc.status !== "rejected" || !kyc.reviewedAt) return { status: "skipped", reason: "not_rejected" };

  // KYC is per account: the link opens the earnings of the seller's oldest live store with a wallet.
  const [wallet] = await db
    .select({ storeId: tallabyPayWallets.storeId })
    .from(tallabyPayWallets)
    .innerJoin(stores, and(eq(stores.id, tallabyPayWallets.storeId), isNull(stores.deletedAt)))
    .where(eq(tallabyPayWallets.sellerId, kyc.sellerId))
    .orderBy(tallabyPayWallets.createdAt)
    .limit(1);
  const storeId = wallet?.storeId ?? null;

  const seller = await loadSeller(kyc.sellerId, storeId);
  if (!seller) return { status: "skipped", reason: "no_email" };
  const copy = getEmailMessages(seller.locale).sellerTallabyPay.kycRejected;

  return sendOnce({
    emailType: EMAIL_TYPES.tallabyPayKycRejected,
    referenceId: tallabyPayEventUuid(`tallaby_pay_kyc_rejected:${kyc.sellerId}:${kyc.reviewedAt}`),
    recipient: seller.email,
    subject: copy.subject,
    content: createElement(SellerTallabyPayEmail, {
      locale: seller.locale,
      storeName: seller.storeName,
      settingsUrl: SETTINGS_URL,
      kind: "kycRejected",
      reason: kyc.rejectionReason,
      date: formatDate(kyc.reviewedAt, seller.locale),
      links: { earnings: tallabyPayEarningsUrl(storeId) },
    }),
    metadata: { sellerId: kyc.sellerId },
  });
}
