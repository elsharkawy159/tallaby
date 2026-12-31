import { Hono } from "hono";
import { Resend } from "resend";
import { db, emailEvents, eq } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { applyDeliveryStatus } from "../lib/email-delivery";
import { inviteOfEvent, noteInviteEvent } from "../lib/emails/merchant-invites";
import { withoutAddresses } from "../lib/resend";

const app = new Hono();

/** Resend event -> the delivery status we persist for it. */
const EVENT_STATUS: Record<string, string> = {
  "email.sent": "sent",
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.failed": "failed",
  "email.complained": "complained",
};

interface ResendWebhookEvent {
  type: string;
  created_at?: string;
  data?: {
    email_id?: string;
    to?: string[];
    subject?: string;
    bounce?: { message?: string; type?: string; subType?: string };
    failed?: { reason?: string };
    tags?: Record<string, string>;
  };
}

function extractErrorMessage(event: ResendWebhookEvent): string | null {
  return event.data?.bounce?.message ?? event.data?.failed?.reason ?? null;
}

/**
 * The secret of each Resend account that may call us. Invites of merchants have their own
 * account (F-202d); without a secret of their own they are in the main one, on purpose. The main
 * secret speaks for them too: some may have gone out before they got their own account.
 */
function webhookSecrets() {
  const main = process.env.RESEND_WEBHOOK_SECRET;
  const invites = process.env.INVITE_RESEND_WEBHOOK_SECRET;
  return [...(main ? [{ of: "main", secret: main }] : []), ...(invites && invites !== main ? [{ of: "invites", secret: invites }] : [])];
}

/**
 * Resend delivery-event receiver.
 *
 * Signature verification runs against the raw request body via the official
 * `resend.webhooks.verify` helper (Svix under the hood) — the parsed JSON is
 * never trusted on its own. Events are stored by their Svix message id, which
 * is unique, so Resend's retries are absorbed idempotently.
 */
app.post("/resend", async (c) => {
  const secrets = webhookSecrets();
  if (!secrets.length) {
    console.error("Resend webhook: RESEND_WEBHOOK_SECRET is not configured");
    return c.json({ error: "Webhook secret not configured" }, 500);
  }

  const svixId = c.req.header("svix-id");
  const svixTimestamp = c.req.header("svix-timestamp");
  const svixSignature = c.req.header("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return c.json({ error: "Missing webhook signature headers" }, 400);
  }

  // Must be the exact bytes Resend signed — do not re-serialize.
  const rawBody = await c.req.text();

  // The key isn't used to check a signature, but the client wants one.
  const resend = new Resend(process.env.RESEND_API_KEY || "unused");
  let verified: { event: ResendWebhookEvent; of: string } | null = null;
  let refusal: unknown;
  for (const { of, secret } of secrets) {
    try {
      const event = resend.webhooks.verify({
        payload: rawBody,
        headers: { id: svixId, timestamp: svixTimestamp, signature: svixSignature },
        webhookSecret: secret,
      }) as unknown as ResendWebhookEvent;
      verified = { event, of };
      break;
    } catch (error) {
      refusal = error;
    }
  }
  if (!verified) {
    console.error("Resend webhook: signature verification failed", refusal);
    return c.json({ error: "Invalid webhook signature" }, 401);
  }
  const { event, of } = verified;

  try {
    const resendEmailId = event.data?.email_id ?? null;
    const occurredAt = event.created_at
      ? new Date(event.created_at).toISOString()
      : new Date().toISOString();

    const invite = await inviteOfEvent({ resendEmailId, tags: event.data?.tags });
    // The invites' account speaks only of invites.
    if (of === "invites" && !invite) return c.json({ received: true, ignored: true });
    // Before the event is stored: if this fails, Resend sends it again.
    if (invite) await noteInviteEvent(invite, { type: event.type, bounceType: event.data?.bounce?.type });

    const [stored] = await db
      .insert(emailEvents)
      .values({
        eventId: svixId,
        resendEmailId,
        type: event.type,
        payload: event as unknown as Record<string, unknown>,
        occurredAt,
      })
      .onConflictDoNothing({ target: emailEvents.eventId })
      .returning();

    if (!stored) {
      // Resend retried a message we already processed.
      return c.json({ received: true, duplicate: true });
    }

    const status = EVENT_STATUS[event.type];
    if (status && resendEmailId) {
      const delivery = await applyDeliveryStatus({
        resendEmailId,
        status,
        occurredAt,
        errorMessage: extractErrorMessage(event),
      });

      if (delivery) {
        await db
          .update(emailEvents)
          .set({ emailDeliveryId: delivery.id })
          .where(eq(emailEvents.id, stored.id));
      }

      if (status === "bounced" || status === "failed" || status === "complained") {
        console.error(
          `Resend webhook: ${event.type} for email ${resendEmailId}`,
          withoutAddresses(extractErrorMessage(event) ?? "")
        );
      }
    }

    return c.json({ received: true });
  } catch (error) {
    logServerError("email", "Resend webhook: processing failed", {}, error);
    return c.json({ error: "Webhook processing failed" }, 500);
  }
});

export default app;
