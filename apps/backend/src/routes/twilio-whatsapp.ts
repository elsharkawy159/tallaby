import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import {
  TWILIO_FORM_MAX_BYTES,
  checkTwilioWebhook,
  parseTwilioForm,
  parseTwilioStatus,
  type TwilioWebhookKind,
} from "@workspace/lib/whatsapp";
import {
  TWILIO_EMPTY_TWIML,
  getTwilioConfig,
  handleTwilioInbound,
  handleTwilioStatusCallback,
  twilioWebhookUrl,
} from "@workspace/lib/whatsapp/server";
import { sendOrderCancelled } from "../lib/emails/customer-emails";
import { sendSellerOrderCancelled } from "../lib/emails/seller-emails";

/**
 * Twilio WhatsApp webhooks (ROADMAP.md F-109f, docs/whatsapp.md §4). Mounted
 * at /api/webhooks/twilio/whatsapp, public, and trusts nothing until Twilio's
 * signature checks out:
 *
 * - POST /        inbound messages and quick-reply taps → 200 empty TwiML
 * - POST /status  message status callbacks (`?m=<whatsapp_messages.id>&a=<attempt>`) → 204
 *
 * Both: 413 over 64 KB, 503 while the Twilio env is missing, 403 on a missing
 * or wrong X-Twilio-Signature (checked on our configured public URL, never
 * the Host header, before any database work), and the success answer with no
 * work for another account or another number. Never logs the body: it
 * carries phones and message text.
 */
export const twilioWhatsAppWebhook = new Hono();

const limit = bodyLimit({
  maxSize: TWILIO_FORM_MAX_BYTES,
  onError: (c) => c.json({ error: "Payload too large" }, 413),
});

const sendCancelledEmail = async (orderId: string) => {
  await sendOrderCancelled(orderId, "customer");
  await sendSellerOrderCancelled(orderId, "customer");
};

function done(c: Context, kind: TwilioWebhookKind): Response {
  return kind === "inbound" ? c.body(TWILIO_EMPTY_TWIML, 200, { "Content-Type": "text/xml" }) : c.body(null, 204);
}

async function handle(c: Context, kind: TwilioWebhookKind): Promise<Response> {
  const config = getTwilioConfig();
  if (!config) return c.json({ error: "Not configured" }, 503);
  const raw = await c.req.text();
  const check = checkTwilioWebhook({
    kind,
    url: twilioWebhookUrl(config, kind, c.req.url),
    params: parseTwilioForm(raw),
    signature: c.req.header("x-twilio-signature"),
    config,
  });
  if (!check.ok) return check.status === 403 ? c.json({ error: "Invalid signature" }, 403) : done(c, kind);

  try {
    if (kind === "inbound") {
      await handleTwilioInbound(check.fields, config, { sendCancelledEmail });
    } else {
      const update = parseTwilioStatus(check.fields);
      if (update) await handleTwilioStatusCallback(update, c.req.query("m") ?? null, c.req.query("a") ?? null);
    }
    return done(c, kind);
  } catch (error) {
    console.error("Twilio WhatsApp webhook: processing failed", kind, (error as Error)?.name);
    return c.json({ ok: false }, 500);
  }
}

twilioWhatsAppWebhook.post("/", limit, (c) => handle(c, "inbound"));
twilioWhatsAppWebhook.post("/status", limit, (c) => handle(c, "status"));
