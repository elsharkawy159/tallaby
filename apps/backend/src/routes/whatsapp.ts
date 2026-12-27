import { createHash, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { WHATSAPP_EVENTS, verifyMetaSignature } from "@workspace/lib/whatsapp";
import {
  anyWhatsAppProviderConfigured,
  dispatchWhatsAppMessages,
  getTwilioConfig,
  getTwilioSenderStatus,
  getWhatsAppConfig,
  getWhatsAppPhoneInfo,
  handleWhatsAppWebhook,
  runSellerStoreOfflineWhatsApp,
  submitWhatsAppTemplates,
  syncWhatsAppTemplates,
  whatsAppEnvPresence,
  type TwilioConfig,
} from "@workspace/lib/whatsapp/server";
import { sendOrderCancelled } from "../lib/emails/customer-emails";
import { sendSellerOrderCancelled } from "../lib/emails/seller-emails";
import { queueOrderWhatsApp } from "../lib/whatsapp-order";

/**
 * WhatsApp order notifications (ROADMAP.md F-109, docs/whatsapp.md §4, §6).
 *
 * `internal` is mounted at /api/whatsapp behind the internal API secret (the
 * Next apps queue events and Admin asks for templates and the connection).
 * `webhook` is mounted at /api/webhooks/whatsapp, public, and trusts nothing
 * until Meta's signature over the raw body checks out.
 *
 * With the env missing, every route answers without touching the database:
 * internal routes report `not_configured`, the webhook answers 404 (GET) or
 * 503 (POST).
 */

export const internal = new Hono();

const orderEventSchema = z.object({
  orderId: z.string().uuid(),
  event: z.enum(WHATSAPP_EVENTS),
  byCustomerButton: z.boolean().optional(),
});

/** Queue one order event, then try to send it without making the caller wait for Meta. */
internal.post("/order-event", async (c) => {
  const parsed = orderEventSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Invalid request" }, 400);
  const { orderId, event, byCustomerButton } = parsed.data;
  const result = await queueOrderWhatsApp(orderId, event, { byCustomerButton });
  return c.json(result.queued ? { queued: true } : { queued: false, reason: result.reason });
});

const dispatchSchema = z.object({ limit: z.number().int().min(1).max(50).optional() }).nullish();

/** The cron fallback and Admin's retry nudge: one pass in the background. */
internal.post("/dispatch", async (c) => {
  const parsed = dispatchSchema.safeParse(await c.req.json().catch(() => null));
  const limit = parsed.success ? parsed.data?.limit : undefined;
  if (!anyWhatsAppProviderConfigured()) return c.json({ accepted: false, reason: "not_configured" });
  void dispatchWhatsAppMessages({ limit });
  return c.json({ accepted: true }, 202);
});

/**
 * The store-offline message to sellers (ROADMAP.md F-138): one bounded run,
 * called by the hourly ecommerce cron (or by hand for a test, with the same
 * secret). Queues at most 10 (40 a Cairo day, 10:00 to 21:00 Cairo), then
 * tries to send them without waiting. Answers and logs counts only.
 */
internal.post("/seller-store-offline", async (c) => {
  const result = await runSellerStoreOfflineWhatsApp();
  if (result.status !== "done") return c.json({ status: result.status }, result.status === "error" ? 500 : 200);
  const { ids, ...summary } = result;
  if (ids.length > 0) void dispatchWhatsAppMessages({ ids });
  console.info("[whatsapp] seller store-offline", JSON.stringify(summary));
  return c.json(summary);
});

internal.post("/templates/submit", async (c) => {
  const result = await submitWhatsAppTemplates();
  if (!result.ok) return c.json({ error: result.error }, result.error === "not_configured" ? 503 : 502);
  return c.json({ provider: result.provider, submitted: result.submitted, skipped: result.skipped, failed: result.failed });
});

internal.post("/templates/sync", async (c) => {
  const result = await syncWhatsAppTemplates();
  if (!result.ok) return c.json({ error: result.error }, result.error === "not_configured" ? 503 : 502);
  return c.json({ provider: result.provider, updated: result.updated, skipped: result.skipped, total: result.total });
});

/** Under Admin's 8 s timeout for the whole /connection call. */
const SENDER_STATUS_TIMEOUT_MS = 5_000;

/** Twilio's sender status, or null on any problem or after 5 s. */
async function twilioSenderStatus(config: TwilioConfig, number = config.from): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), SENDER_STATUS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([getTwilioSenderStatus(config, number), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Which env values are set (booleans, never values), whether each provider's
 * env is complete, the status of Twilio's senders and the number's state at Meta.
 */
internal.get("/connection", async (c) => {
  const env = whatsAppEnvPresence();
  const configured = {
    token: env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
    wabaId: env.WHATSAPP_WABA_ID,
    appSecret: env.WHATSAPP_APP_SECRET,
    verifyToken: env.WHATSAPP_VERIFY_TOKEN,
    payloadSecret: env.WHATSAPP_PAYLOAD_SECRET,
  };
  const config = getWhatsAppConfig();
  const twilioConfig = getTwilioConfig();
  const reminderFrom = twilioConfig?.reminderFrom ?? null;
  const [info, senderStatus, reminderStatus] = await Promise.all([
    config ? getWhatsAppPhoneInfo(config) : Promise.resolve(null),
    twilioConfig ? twilioSenderStatus(twilioConfig) : Promise.resolve(null),
    twilioConfig && reminderFrom ? twilioSenderStatus(twilioConfig, reminderFrom) : Promise.resolve(null),
  ]);
  const providers = {
    meta: { ready: config !== null },
    twilio: {
      ready: twilioConfig !== null,
      env: {
        accountSid: env.TWILIO_ACCOUNT_SID,
        authToken: env.TWILIO_AUTH_TOKEN,
        apiKey: env.TWILIO_API_KEY_SID && env.TWILIO_API_KEY_SECRET,
        from: env.TWILIO_WHATSAPP_FROM,
        messagingServiceSid: env.TWILIO_MESSAGING_SERVICE_SID,
        webhookBaseUrl: env.TWILIO_WEBHOOK_BASE_URL,
        payloadSecret: env.WHATSAPP_PAYLOAD_SECRET,
      },
      sender: twilioConfig ? { status: senderStatus } : null,
      // The cart reminders' own number (ROADMAP.md F-158); null until it is set up.
      reminderSender: reminderFrom ? { status: reminderStatus } : null,
    },
  };
  if (!info) return c.json({ configured, phone: null, error: "not_configured", providers });
  if (!info.ok) return c.json({ configured, phone: null, error: info.error.title?.slice(0, 200) ?? "graph_error", providers });
  const { displayName, qualityRating, messagingLimit, nameStatus } = info.data;
  return c.json({ configured, phone: { displayName, qualityRating, messagingLimit, nameStatus }, error: null, providers });
});

// ── Meta webhook ─────────────────────────────────────────────────────────

export const webhook = new Hono();

const MAX_BODY_BYTES = 1024 * 1024;

function sameSecret(given: string | undefined, expected: string): boolean {
  if (!given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Meta's subscription check: echo hub.challenge when the verify token matches. */
webhook.get("/", (c) => {
  const config = getWhatsAppConfig();
  if (!config) return c.body(null, 404);
  const mode = c.req.query("hub.mode");
  const challenge = c.req.query("hub.challenge");
  if (mode !== "subscribe" || !challenge || challenge.length > 200 || !sameSecret(c.req.query("hub.verify_token"), config.verifyToken)) {
    return c.body(null, 403);
  }
  return c.text(challenge, 200);
});

webhook.post(
  "/",
  bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json({ error: "Payload too large" }, 413) }),
  async (c) => {
    const config = getWhatsAppConfig();
    if (!config) return c.json({ error: "Not configured" }, 503);
    // The exact bytes Meta signed: checked before any parse.
    const raw = await c.req.text();
    if (!verifyMetaSignature(raw, c.req.header("x-hub-signature-256"), config.appSecret)) {
      return c.json({ error: "Invalid signature" }, 401);
    }
    let body: unknown = null;
    try {
      body = JSON.parse(raw);
    } catch {
      return c.json({ ok: true, ignored: true });
    }
    try {
      const summary = await handleWhatsAppWebhook(body, config, {
        sendCancelledEmail: async (orderId) => {
          await sendOrderCancelled(orderId, "customer");
          await sendSellerOrderCancelled(orderId, "customer");
        },
      });
      return c.json({ ok: true, ignored: summary.ignored });
    } catch (error) {
      // Never echo the body: it carries phones and message text.
      console.error("WhatsApp webhook: processing failed", (error as Error)?.name);
      // 500 so Meta retries (for up to 7 days): status updates replay safely
      // (they only move forward) and inbound messages are deduped by wamid.
      return c.json({ ok: false }, 500);
    }
  },
);
