/**
 * Twilio WhatsApp webhook processing (F-109f, docs/whatsapp.md §4). Backend
 * only; the route (apps/backend/src/routes/twilio-whatsapp.ts) checks the
 * X-Twilio-Signature on the public URL and the form (checkTwilioWebhook)
 * before calling these.
 *
 * - Status callback: one transaction, the row locked FOR UPDATE. Matched by
 *   Twilio's message SID (stored in `wamid`), or by our row id and send
 *   attempt from the callback URL's `?m=…&a=…` while the send response has
 *   not stored the SID yet (Twilio may call back first). planTwilioStatus
 *   decides; every write is forward only. A re-queue clears the SID, so a
 *   late callback for an earlier attempt matches nothing. The dispatcher's
 *   later success write keeps what the callback set (dispatch.server.ts).
 * - Inbound: the shared handleWhatsAppInbound (inbound.server.ts) with the
 *   Twilio provider, then the reply is dispatched at once.
 *
 * Logs ids only, never phones, bodies or secrets.
 */
import { chargeDeliveredWhatsAppStatus } from "./charge.server";
import { db, sql } from "@workspace/db";
import { TWILIO_WEBHOOK_PATHS, type TwilioConfig } from "./config.server";
import { dispatchWhatsAppMessages } from "./dispatch.server";
import type { WhatsAppMessageStatus } from "./events.lib";
import { handleWhatsAppInbound, type WebhookHooks } from "./inbound.server";
import { DEFAULT_TWILIO_FEE_MICROS, type WhatsAppGlobalSettings } from "./order-message.lib";
import { getWhatsAppSettings } from "./settings.server";
import { getWhatsAppTemplate } from "./templates.lib";
import { isTwilioReminderInbound, parseTwilioInbound, planTwilioStatus, type TwilioStatusUpdate, type TwilioWebhookKind } from "./twilio-inbound.lib";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const rowsOf = <T,>(result: unknown): T[] => [...(result as Iterable<T>)];

/** The empty TwiML answer to an inbound message (the reply goes out through the API, not TwiML). */
export const TWILIO_EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response/>';

/**
 * The exact URL Twilio signed: our configured public base, the route's path
 * and the request's raw query. Never built from the Host header, which a
 * proxy (or an attacker) controls.
 */
export function twilioWebhookUrl(config: Pick<TwilioConfig, "webhookBaseUrl">, kind: TwilioWebhookKind, requestUrl: string): string {
  let search = "";
  try {
    search = new URL(requestUrl).search;
  } catch {
    search = "";
  }
  return `${config.webhookBaseUrl}${TWILIO_WEBHOOK_PATHS[kind]}${search}`;
}

/** The `?m=` row id of a status callback, only when it is a uuid. */
export function twilioMessageIdHint(value: string | null | undefined): string | null {
  return typeof value === "string" && UUID_RE.test(value) ? value.toLowerCase() : null;
}

/** The `?a=` send attempt of a status callback, only when it is an integer 1–99. */
export function twilioAttemptHint(value: string | null | undefined): number | null {
  if (typeof value !== "string" || !/^[1-9][0-9]?$/.test(value)) return null;
  return Number(value);
}

/**
 * What a Twilio row costs, set on its first priced status: Meta's rate for the
 * template's category (a free-form reply inside the 24 h window is free at
 * Meta) and Twilio's own per-message fee. Null while the settings can't be
 * read, so a later callback prices it instead of writing a wrong zero.
 */
export function twilioStatusCost(
  kind: string,
  settings: Pick<WhatsAppGlobalSettings, "metaRateMicros" | "twilioFeeMicros"> | null,
  templateName: string | null = null
): { metaCostMicros: number; providerFeeMicros: number } | null {
  if (!settings) return null;
  const category = (templateName && getWhatsAppTemplate(templateName)?.category) || "UTILITY";
  const rate = settings.metaRateMicros[category.toLowerCase()] ?? 0;
  const fee = settings.twilioFeeMicros;
  return {
    metaCostMicros: kind === "template" && Number.isInteger(rate) && rate >= 0 ? rate : 0,
    providerFeeMicros: Number.isInteger(fee) && fee >= 0 ? fee : DEFAULT_TWILIO_FEE_MICROS,
  };
}

export type TwilioStatusResult = "applied" | "requeued" | "failed" | "none" | "unmatched";

/**
 * Applies one verified status callback. The `m`/`a` hint is used only when
 * both are valid. Throws on a database error (the route answers 500, Twilio
 * may retry).
 */
export async function handleTwilioStatusCallback(
  update: TwilioStatusUpdate,
  messageIdHint: string | null,
  attemptHint: string | null
): Promise<TwilioStatusResult> {
  const id = twilioMessageIdHint(messageIdHint);
  const attempt = twilioAttemptHint(attemptHint);
  const hint = id && attempt !== null ? { id, attempt } : null;
  const settings = await getWhatsAppSettings();
  let delivered: string | null = null;
  const result = await db.transaction(async (tx): Promise<TwilioStatusResult> => {
    // The SID match wins over the hint (an SID belongs to exactly one row).
    // The hint never matches a queued row: it has no live attempt, and a late
    // callback from the attempt a re-queue ended (its `attempts` is unchanged
    // until the next claim) must not mark it sent or failed.
    const [row] = rowsOf<{
      id: string;
      status: WhatsAppMessageStatus;
      attempts: number;
      meta_cost_micros: number | null;
      kind: string;
      template_name: string | null;
    }>(
      await tx.execute(sql`
        SELECT id, status, attempts, meta_cost_micros, kind, template_name
          FROM whatsapp_messages
         WHERE provider = 'twilio'
           AND (wamid = ${update.messageSid} ${hint ? sql`OR (wamid IS NULL AND id = ${hint.id}::uuid AND attempts = ${hint.attempt}::int AND status <> 'queued')` : sql``})
         ORDER BY (wamid IS NOT DISTINCT FROM ${update.messageSid}) DESC
         LIMIT 1
         FOR UPDATE
      `)
    );
    if (!row) return "unmatched";

    const plan = planTwilioStatus({ status: row.status, attempts: row.attempts, metaCostMicros: row.meta_cost_micros }, update);
    switch (plan.kind) {
      case "none":
        return "none";
      case "advance": {
        const to = plan.to;
        const cost = plan.priceNow ? twilioStatusCost(row.kind, settings, row.template_name) : null;
        await tx.execute(sql`
          UPDATE whatsapp_messages SET
            wamid = coalesce(wamid, ${update.messageSid}),
            status = ${to},
            sent_at = coalesce(sent_at, now()),
            delivered_at = CASE WHEN ${to === "delivered" || to === "read"} THEN coalesce(delivered_at, now()) ELSE delivered_at END,
            read_at = CASE WHEN ${to === "read"} THEN coalesce(read_at, now()) ELSE read_at END
            ${
              cost
                ? sql`, provider_fee_micros = CASE WHEN meta_cost_micros IS NULL THEN ${cost.providerFeeMicros}::int ELSE provider_fee_micros END,
                       meta_cost_micros = coalesce(meta_cost_micros, ${cost.metaCostMicros}::int)`
                : sql``
            }
          WHERE id = ${row.id}::uuid
        `);
        if (to === "delivered" || to === "read") delivered = row.id;
        return "applied";
      }
      case "requeue": {
        // Only from sending/sent: a row already re-queued (or moved on) is left alone.
        // The SID is cleared (kept in error_detail), so this attempt's later callbacks
        // match nothing: neither by SID nor by the hint, whose attempt is now stale.
        const code = update.errorCode;
        const requeued = rowsOf<{ id: string }>(
          await tx.execute(sql`
            UPDATE whatsapp_messages SET
              status = 'queued',
              claimed_at = NULL,
              next_attempt_at = now() + make_interval(secs => ${Math.ceil(plan.delayMs / 1000)}),
              error_code = ${code}::int,
              error_title = ${code === null ? null : `twilio_${code}`},
              error_detail = 'previous sid ' || coalesce(wamid, ${update.messageSid}),
              wamid = NULL
            WHERE id = ${row.id}::uuid AND status IN ('sending', 'sent')
            RETURNING id
          `)
        );
        return requeued.length > 0 ? "requeued" : "none";
      }
      case "fail":
        await tx.execute(sql`
          UPDATE whatsapp_messages SET
            wamid = coalesce(wamid, ${update.messageSid}),
            status = 'failed',
            failed_at = now(),
            error_code = ${plan.code}::int,
            error_title = ${plan.code === null ? "twilio_failed" : `twilio_${plan.code}`},
            error_detail = NULL
          WHERE id = ${row.id}::uuid
        `);
        return "failed";
    }
  });
  // After the commit: the status pack is charged once per order (F-127), a cart reminder per message (F-158), on delivery.
  if (delivered) await chargeDeliveredWhatsAppStatus(delivered);
  return result;
}

/**
 * Handles one verified inbound message (a typed reply or a quick-reply tap)
 * and sends the reply it queued. A body that is not a usable message is
 * `handled: false` (the route still answers 200).
 */
export async function handleTwilioInbound(
  fields: Record<string, string>,
  config: TwilioConfig,
  hooks: WebhookHooks
): Promise<{ handled: boolean; replyId: string | null }> {
  const inbound = parseTwilioInbound(fields);
  if (!inbound) return { handled: false, replyId: null };
  const outcome = await handleWhatsAppInbound(inbound, {
    provider: "twilio",
    payloadSecret: config.payloadSecret,
    pairs: new Map(),
    hooks,
    toReminderNumber: isTwilioReminderInbound(fields, config),
  });
  if (outcome.replyId) await dispatchWhatsAppMessages({ ids: [outcome.replyId] });
  return { handled: true, replyId: outcome.replyId };
}
