import { Hono, type Context } from "hono";
import { z } from "zod";
import { ORDERS_FROM_ADDRESS, sendEmail } from "../lib/resend";
import {
  WelcomeEmail,
  OrderConfirmationEmail,
  getEmailMessages,
  interpolate,
  resolveEmailLocale,
} from "@workspace/emails";
import { decideEmail } from "@workspace/lib/emails/policy";
import { isTestOrder } from "@workspace/lib/orders/test-order";
import {
  buildOrderConfirmation,
  sendDigitalDelivery,
  sendAbandonedCart,
  sendOrderCancelled,
  sendOrderDelivered,
  sendOrderShipped,
  sendRefundIssued,
} from "../lib/emails/customer-emails";
import {
  sendSellerLowStock,
  sendSellerNewOrders,
  sendSellerOrderCancelled,
  sendSellerStoreCreated,
  sendSellerTallabyPayKycRejected,
  sendSellerTallabyPayPayout,
  sendSellerThemeRequestUpdate,
  sendSellerWalletTopUp,
} from "../lib/emails/seller-emails";
import { sendFeeTrialReminder } from "../lib/fee-trial-reminder";
import { sendSellerSetupReminder } from "../lib/emails/setup-reminder-email";
import { sendSellerAccountDeletionCode } from "../lib/emails/account-deletion-code-email";
import { sendStoreStaffAdded } from "../lib/emails/store-staff-email";
import { sendMediaBuyerReviewed } from "../lib/emails/media-buyer-email";
import { sendSellerInsightsEmails } from "../lib/emails/seller-insights-email";
import { sendBackInStock } from "../lib/emails/stock-alert-email";
import {
  renderStoreCampaignPreview,
  sendStoreCampaign,
  sendStoreCampaignTest,
  sendStoreWinback,
} from "../lib/emails/store-campaign-email";
import {
  claimEmailDelivery,
  EMAIL_TYPES,
  markEmailSent,
  releaseFailedEmailDelivery,
} from "../lib/email-delivery";

const app = new Hono();

const feeTrialReminderSchema = z.object({
  sellerId: z.string().uuid(),
  stage: z.enum(["t7", "t1"]),
});

const orderConfirmationSchema = z.object({
  orderId: z.string().uuid(),
  locale: z.string().optional(),
});

app.post("/welcome", async (c) => {
  try {
    const body = await c.req.json();
    const { email, name, preferredLanguage } = body;

    if (!email || typeof email !== "string") {
      return c.json({ error: "Invalid email address" }, 400);
    }

    if (!name || typeof name !== "string") {
      return c.json({ error: "Invalid name" }, 400);
    }

    const locale = resolveEmailLocale(
      typeof preferredLanguage === "string" ? preferredLanguage : null
    );
    const copy = getEmailMessages(locale).welcome;

    const decision = await decideEmail("welcome", null);
    if (decision.action === "skip") return c.json({ success: true, skipped: true, reason: decision.reason });

    await sendEmail({
      decision,
      to: email,
      subject: copy.subject,
      content: WelcomeEmail({
        customerName: name,
        discountCode: "WELCOME10",
        discountPercent: 10,
        locale,
      }),
    });

    return c.json({ success: true });
  } catch (error) {
    console.error("Error sending welcome email:", error);
    return c.json({ error: "Failed to send welcome email" }, 500);
  }
});

/**
 * The buyer's download links (F-108c). Only ids come in: the links, address,
 * language and store are read from the database, and the send is claimed
 * once per set of links.
 */
const digitalDeliverySchema = z.object({
  orderId: z.string().uuid(),
  digitalOrderIds: z.array(z.string().uuid()).min(1).max(100),
});

app.post("/digital-delivery", async (c) => {
  try {
    const parsed = digitalDeliverySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
    }
    const result = await sendDigitalDelivery(parsed.data.orderId, parsed.data.digitalOrderIds);
    return c.json({ success: true, ...result });
  } catch (error) {
    console.error("Error sending digital delivery email:", error);
    return c.json({ error: "Failed to send digital delivery email" }, 500);
  }
});

/**
 * Sends the order-confirmation email for an already-committed order.
 *
 * Callers pass only an order id: the order is re-read here so the email
 * always reflects persisted state, and the send is guarded by an
 * `email_deliveries` claim so retried or duplicated calls are no-ops.
 */
app.post("/order-confirmation", async (c) => {
  let claimedDeliveryId: string | null = null;

  try {
    const parsed = orderConfirmationSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        400
      );
    }

    const { orderId } = parsed.data;
    // A test order (F-76): the buyer is the seller trying their store, so no customer mail.
    if (await isTestOrder(orderId)) return c.json({ success: true, skipped: true, reason: "test_order" });
    const built = await buildOrderConfirmation(orderId);

    if (!built.ok) {
      // A customer with no email on file is not an error worth retrying.
      const status = built.status === 422 ? 200 : built.status;
      return c.json({ success: false, skipped: true, reason: built.error }, status);
    }

    // Free for every store order unless the seller turned it off or stopped messages to this customer (F-127); an order with no store doesn't send.
    const storeId = built.ctx.order.storeId ?? null;
    const decision = await decideEmail(EMAIL_TYPES.orderConfirmation, storeId, orderId);
    if (decision.action === "skip") {
      return c.json({ success: true, skipped: true, reason: decision.reason });
    }

    const claim = await claimEmailDelivery({
      emailType: EMAIL_TYPES.orderConfirmation,
      referenceId: orderId,
      recipient: built.recipient,
      metadata: { orderNumber: built.ctx.order.orderNumber },
    });

    if (!claim.claimed) {
      return c.json({
        success: true,
        duplicate: true,
        emailId: claim.existing?.resendEmailId ?? null,
      });
    }

    claimedDeliveryId = claim.delivery.id;

    const { id } = await sendEmail({
      decision,
      to: built.recipient,
      subject: built.subject,
      content: built.content,
      // A storefront order is sent under the store's name (replies go to its support address).
      ...built.sender,
      // Second layer of protection: even if the claim row were lost, Resend
      // collapses repeated sends carrying the same key.
      idempotencyKey: `order-confirmation:${orderId}`,
    });

    await markEmailSent(claim.delivery.id, id);

    return c.json({ success: true, emailId: id });
  } catch (error) {
    if (claimedDeliveryId) {
      await releaseFailedEmailDelivery(
        claimedDeliveryId,
        error instanceof Error ? error.message : String(error)
      ).catch((releaseError) => {
        console.error(
          "Failed to release order confirmation email claim:",
          releaseError
        );
      });
    }
    console.error("Error sending order confirmation email:", error);
    return c.json({ error: "Failed to send order confirmation email" }, 500);
  }
});

/**
 * Seller fee trial reminder, 7 days and 1 day before the trial ends (PLAN.md
 * §13.5, P6-07). Called by the daily ecommerce cron. Each stage is sent once
 * per seller (email_deliveries claim) and only when it is actually due.
 */
app.post("/fee-trial-reminder", async (c) => {
  const parsed = feeTrialReminderSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }

  try {
    const result = await sendFeeTrialReminder(parsed.data.sellerId, parsed.data.stage);
    return c.json({ success: true, ...result });
  } catch (error) {
    console.error("Error sending fee trial reminder:", error);
    return c.json({ error: "Failed to send fee trial reminder" }, 500);
  }
});

/**
 * Seller store-offline and weekly insights emails (ROADMAP.md F-113), one
 * bounded batch per hourly ecommerce cron run. Replaces F-104's first-week
 * email: `/seller-first-week` is kept as an alias so a cron deployed before
 * this backend keeps working.
 */
async function sellerInsightsBatch(c: Context) {
  try {
    return c.json(await sendSellerInsightsEmails());
  } catch {
    console.error("[email] seller insights batch failed");
    return c.json({ error: "Failed to run seller insights batch" }, 500);
  }
}

app.post("/seller-insights", sellerInsightsBatch);
app.post("/seller-first-week", sellerInsightsBatch);

const setupReminderSchema = z.object({
  sellerId: z.string().uuid(),
  kind: z.enum(["day1", "day7"]),
});

/**
 * Store setup reminder, 24 hours and 7 days after signup (ROADMAP.md F-94,
 * 0170). Called by the hourly ecommerce cron, one seller at a time. The seller
 * is re-read, the kind must be due, and the seller_setup_reminders claim makes
 * each kind go out once per seller.
 */
app.post("/seller-setup-reminder", async (c) => {
  const parsed = setupReminderSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    const result = await sendSellerSetupReminder(parsed.data.sellerId, parsed.data.kind);
    return c.json({ success: true, ...result });
  } catch (error) {
    console.error("Error sending setup reminder:", error instanceof Error ? error.message : String(error));
    return c.json({ error: "Failed to send setup reminder" }, 500);
  }
});

const accountDeletionCodeSchema = z.object({
  sellerId: z.string().uuid(),
  codeId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/),
  locale: z.string().max(10).optional(),
});

/** The code that confirms Settings › Delete account (0207). Never logs the code. */
app.post("/seller-account-deletion-code", async (c) => {
  const parsed = accountDeletionCodeSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request" }, 400);
  }
  try {
    const result = await sendSellerAccountDeletionCode(parsed.data);
    if (result.status === "skipped") return c.json({ error: "Code not found" }, 404);
    return c.json({ success: true, result });
  } catch (error) {
    console.error("Error sending account deletion code:", error instanceof Error ? error.message : String(error));
    return c.json({ error: "Failed to send account deletion code" }, 500);
  }
});

const storeStaffAddedSchema = z.object({
  staffId: z.string().uuid(),
  locale: z.string().max(10).optional(),
});

/** A store owner added an email to a store's staff (F-09c, 0212): the member's mail, once per row. */
app.post("/store-staff-added", async (c) => {
  const parsed = storeStaffAddedSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request" }, 400);
  }
  try {
    const result = await sendStoreStaffAdded(parsed.data);
    if (result.status === "skipped" && result.reason === "not_found") return c.json({ error: "Staff row not found" }, 404);
    return c.json({ success: true, result });
  } catch (error) {
    console.error("Error sending store staff email:", error instanceof Error ? error.message : String(error));
    return c.json({ error: "Failed to send store staff email" }, 500);
  }
});

const mediaBuyerReviewedSchema = z.object({ userId: z.string().uuid() });

/** A media buyer's profile was approved or rejected (F-151, 0215): the buyer's mail, once per decision. */
app.post("/media-buyer-reviewed", async (c) => {
  const parsed = mediaBuyerReviewedSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request" }, 400);
  }
  try {
    const result = await sendMediaBuyerReviewed(parsed.data);
    if (result.status === "skipped" && result.reason === "not_found") return c.json({ error: "Profile not found" }, 404);
    return c.json({ success: true, result });
  } catch (error) {
    console.error("Error sending media buyer email:", error instanceof Error ? error.message : String(error));
    return c.json({ error: "Failed to send media buyer email" }, 500);
  }
});

/*
 * Lifecycle mail (Claude Design email library). Callers post an id after
 * their transaction commits; everything is re-read here and each email goes
 * out once (email_deliveries claim + Resend idempotency key), so retries and
 * duplicate calls are harmless.
 */

const orderEventSchema = z.object({
  orderId: z.string().uuid(),
  event: z.enum(["placed", "shipped", "delivered", "cancelled"]),
  cancelledBy: z.enum(["customer", "seller", "system"]).optional(),
});

/**
 * One order lifecycle step. `placed` covers the seller "new order" and
 * low-stock mail; call it again when an online payment confirms the order
 * (orders still in `payment_processing` are skipped until then).
 */
app.post("/order-event", async (c) => {
  const parsed = orderEventSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  const { orderId, event, cancelledBy = "system" } = parsed.data;
  try {
    // A test order (F-76) sends the buyer nothing; the seller's own mail still goes out.
    const testOrder = event === "placed" ? false : await isTestOrder(orderId);
    switch (event) {
      case "placed": {
        const sellers = await sendSellerNewOrders(orderId);
        const lowStock = await sendSellerLowStock(orderId);
        return c.json({ success: true, sellers, lowStock });
      }
      case "shipped":
        return c.json({ success: true, customer: testOrder ? null : await sendOrderShipped(orderId) });
      case "delivered":
        return c.json({ success: true, customer: testOrder ? null : await sendOrderDelivered(orderId) });
      case "cancelled": {
        const customer = testOrder ? null : await sendOrderCancelled(orderId, cancelledBy);
        const sellers = await sendSellerOrderCancelled(orderId, cancelledBy);
        return c.json({ success: true, customer, sellers });
      }
    }
  } catch (error) {
    console.error(`Error sending order ${event} email:`, error);
    return c.json({ error: `Failed to send order ${event} email` }, 500);
  }
});

const refundSchema = z.object({
  orderId: z.string().uuid(),
  method: z.enum(["wallet", "original", "manual"]),
  amount: z.union([z.string(), z.number()]).optional(),
});

app.post("/refund-issued", async (c) => {
  const parsed = refundSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    if (await isTestOrder(parsed.data.orderId)) return c.json({ success: true, skipped: true, reason: "test_order" });
    const result = await sendRefundIssued(parsed.data.orderId, {
      method: parsed.data.method,
      amount: parsed.data.amount ?? null,
    });
    return c.json({ success: true, result });
  } catch (error) {
    console.error("Error sending refund email:", error);
    return c.json({ error: "Failed to send refund email" }, 500);
  }
});

const topUpSchema = z.object({
  topUpId: z.string().uuid(),
  balanceAfter: z.union([z.string(), z.number()]).optional(),
});

app.post("/store-wallet-top-up", async (c) => {
  const parsed = topUpSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    const result = await sendSellerWalletTopUp(parsed.data.topUpId, parsed.data.balanceAfter ?? null);
    return c.json({ success: true, result });
  } catch (error) {
    console.error("Error sending wallet top-up email:", error);
    return c.json({ error: "Failed to send wallet top-up email" }, 500);
  }
});

const storeSchema = z.object({ storeId: z.string().uuid() });

const themeRequestSchema = z.object({ requestId: z.string().uuid() });

/** A theme request is ready or declined (F-77): the seller's mail, once per outcome. */
app.post("/theme-request-update", async (c) => {
  const parsed = themeRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    return c.json({ success: true, result: await sendSellerThemeRequestUpdate(parsed.data.requestId) });
  } catch (error) {
    console.error("Error sending theme request email:", error);
    return c.json({ error: "Failed to send theme request email" }, 500);
  }
});

const tallabyPayPayoutSchema = z.object({ payoutId: z.string().uuid() });
const tallabyPayKycSchema = z.object({ sellerId: z.string().uuid() });

/** A Tallaby Pay withdrawal was paid or rejected (F-100g): the seller's mail, once per outcome. */
app.post("/tallaby-pay-payout", async (c) => {
  const parsed = tallabyPayPayoutSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    return c.json({ success: true, result: await sendSellerTallabyPayPayout(parsed.data.payoutId) });
  } catch (error) {
    console.error("Error sending Tallaby Pay payout email:", error);
    return c.json({ error: "Failed to send Tallaby Pay payout email" }, 500);
  }
});

/** A seller's Tallaby Pay identity was not verified (F-100g): once per rejection. */
app.post("/tallaby-pay-kyc-rejected", async (c) => {
  const parsed = tallabyPayKycSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    return c.json({ success: true, result: await sendSellerTallabyPayKycRejected(parsed.data.sellerId) });
  } catch (error) {
    console.error("Error sending Tallaby Pay KYC email:", error);
    return c.json({ error: "Failed to send Tallaby Pay KYC email" }, 500);
  }
});

app.post("/store-created", async (c) => {
  const parsed = storeSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    return c.json({ success: true, result: await sendSellerStoreCreated(parsed.data.storeId) });
  } catch (error) {
    console.error("Error sending store created email:", error);
    return c.json({ error: "Failed to send store created email" }, 500);
  }
});

const cartSchema = z.object({ cartId: z.string().uuid() });

app.post("/abandoned-cart", async (c) => {
  const parsed = cartSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    return c.json({ success: true, result: await sendAbandonedCart(parsed.data.cartId) });
  } catch (error) {
    console.error("Error sending abandoned cart email:", error);
    return c.json({ error: "Failed to send abandoned cart email" }, 500);
  }
});

const stockAlertSchema = z.object({ subscriptionId: z.string().uuid() });

app.post("/back-in-stock", async (c) => {
  const parsed = stockAlertSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", details: parsed.error.flatten() }, 400);
  }
  try {
    return c.json({ success: true, result: await sendBackInStock(parsed.data.subscriptionId) });
  } catch (error) {
    console.error("Error sending back-in-stock email:", error instanceof Error ? error.message : error);
    return c.json({ error: "Failed to send back-in-stock email" }, 500);
  }
});

// Store email campaigns + win-back (F-16a, F-16e; 0129). Errors log no address.
const campaignRecipientSchema = z.object({ recipientId: z.string().uuid() });

app.post("/store-campaign", async (c) => {
  const parsed = campaignRecipientSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Invalid request" }, 400);
  try {
    return c.json({ success: true, result: await sendStoreCampaign(parsed.data.recipientId) });
  } catch (error) {
    console.error("Error sending store campaign email:", error instanceof Error ? error.message : "unknown");
    return c.json({ error: "Failed to send store campaign email" }, 500);
  }
});

const winbackSendSchema = z.object({ sendId: z.string().uuid() });

app.post("/store-winback", async (c) => {
  const parsed = winbackSendSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Invalid request" }, 400);
  try {
    return c.json({ success: true, result: await sendStoreWinback(parsed.data.sendId) });
  } catch (error) {
    console.error("Error sending win-back email:", error instanceof Error ? error.message : "unknown");
    return c.json({ error: "Failed to send win-back email" }, 500);
  }
});

const campaignDraftSchema = z.object({
  sellerId: z.string().uuid(),
  storeId: z.string().uuid(),
  kind: z.enum(["campaign", "winback"]),
  draft: z.object({
    subject: z.string().max(400),
    body: z.string().max(12_000),
    ctaLabel: z.string().max(200).nullable(),
    productIds: z.array(z.string().uuid()).max(10),
    locale: z.enum(["ar", "en"]),
  }),
});

app.post("/store-campaign-preview", async (c) => {
  const parsed = campaignDraftSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Invalid request" }, 400);
  try {
    const result = await renderStoreCampaignPreview(parsed.data);
    if (!result.ok) return c.json({ error: result.error }, 422);
    return c.json({ subject: result.subject, html: result.html });
  } catch (error) {
    console.error("Error rendering campaign preview:", error instanceof Error ? error.message : "unknown");
    return c.json({ error: "Failed to render preview" }, 500);
  }
});

app.post("/store-campaign-test", async (c) => {
  const parsed = campaignDraftSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Invalid request" }, 400);
  try {
    const result = await sendStoreCampaignTest(parsed.data);
    return c.json(result.ok ? { success: true } : { success: false, error: result.error });
  } catch (error) {
    console.error("Error sending campaign test email:", error instanceof Error ? error.message : "unknown");
    return c.json({ error: "Failed to send test email" }, 500);
  }
});

export default app;
