/**
 * The WhatsApp outbox dispatcher (docs/whatsapp.md §4). Backend only: the
 * 15 s worker, the cron fallback and the immediate send after an enqueue all
 * call `dispatchWhatsAppMessages`.
 *
 * 1. Rows stuck in `sending` for 10 minutes become `unknown`: the process died
 *    mid-send and Meta has no idempotency key, so they are never re-sent
 *    automatically (Admin may retry one by hand).
 * 2. Claim: `queued` rows due now → `sending` (attempts + 1), FOR UPDATE SKIP
 *    LOCKED, so two dispatchers never take the same row. A phone that got a
 *    message in the last 10 s, or has one in flight, waits.
 * 3. Each row goes through the provider stamped on it at enqueue (F-109f):
 *    a row whose provider has no env is `skipped` (`provider_not_configured`).
 *    The gates are checked again; an opted-out phone (or a store or event
 *    switched off since, a customer the seller muted, a wallet that can't pay
 *    for the status pack, or an order that moved on past "pending" before its
 *    confirm template went out) makes the row `skipped`. A Twilio template
 *    still in Meta's review goes back to `queued` (`template_pending`, no
 *    attempt used) for up to 24 hours; one that is missing or refused is
 *    `failed` (`template_not_approved`).
 * 4. Send with concurrency 10; the result is written with a `status =
 *    'sending'` guard, by sendErrorOutcome (errors.lib.ts) on failure, with
 *    the provider's own error classes.
 *
 * Nothing runs (no claim, no sweep) while no provider has its env or Admin's
 * switch is off.
 */
import { db, eq, orders, sql, whatsappContacts } from "@workspace/db";
import {
  getWhatsAppProviderConfigs,
  twilioStatusCallbackUrl,
  type TwilioConfig,
  type WhatsAppProviderConfigs,
} from "./config.server";
import { classifyGraphError, classifyTwilioError, sendErrorOutcome } from "./errors.lib";
import {
  CART_REMINDER_EVENT,
  isSellerWhatsAppEvent,
  isWhatsAppEvent,
  isWhatsAppLocale,
  isWhatsAppProvider,
  isWhatsAppStatusEvent,
} from "./events.lib";
import { sendWhatsAppMessage, type GraphError, type GraphMessageBody, type WhatsAppConfig } from "./graph.server";
import { signCartReminderToken } from "../cart-reminders/cart-link.server";
import { cartReminderMessageSkip } from "../cart-reminders/cart-reminders-send.server";
import { isOrderCustomerMuted } from "../order-messages/order-messages.server";
import { canPayWhatsAppStatus } from "./charge.server";
import { isStaleConfirmation, isWhatsAppOptedOut, type WhatsAppGlobalSettings } from "./order-message.lib";
import { signQuickReplyPayload } from "./payload.lib";
import { sellerOfflineSendTimeSkip } from "./seller-offline.server";
import { getStoreWhatsAppSettings, getWhatsAppSettings } from "./settings.server";
import {
  buildTemplateSendComponents,
  buildTwilioContentVariables,
  getWhatsAppTemplate,
  type TemplateParams,
  type WhatsAppTemplate,
} from "./templates.lib";
import { resolveTwilioContent } from "./templates-sync.server";
import { signWhatsAppTrackingToken } from "./tracking.server";
import { sendTwilioMessage } from "./twilio.server";

export const DISPATCH_CONCURRENCY = 10;
export const DISPATCH_MAX_BATCH = 50;
export const STALE_SENDING_MINUTES = 10;
export const RECIPIENT_SPACING_SECONDS = 10;
/** A message whose Twilio template is still in review: how often it is tried, and for how long. */
export const TEMPLATE_PENDING_RETRY_MINUTES = 10;
export const TEMPLATE_PENDING_MAX_HOURS = 24;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DispatchSummary {
  idle: boolean;
  staleToUnknown: number;
  claimed: number;
  sent: number;
  retried: number;
  failed: number;
  unknown: number;
  skipped: number;
}

export interface ClaimedMessage {
  id: string;
  seller_id: string | null;
  store_id: string | null;
  order_id: string | null;
  event: string;
  to_phone: string;
  locale: string;
  kind: string;
  template_name: string | null;
  template_language: string | null;
  payload: Record<string, unknown> | null;
  attempts: number;
  /** The provider stamped at enqueue: 'meta' | 'twilio' (0194). */
  provider: string;
}

const rowsOf = <T,>(result: unknown): T[] => [...(result as Iterable<T>)];

/** Rows left in `sending` by a crashed send → `unknown` (never re-sent automatically). */
export async function sweepStaleWhatsAppSends(): Promise<number> {
  const rows = rowsOf<{ id: string }>(
    await db.execute(sql`
      UPDATE whatsapp_messages
         SET status = 'unknown', error_title = coalesce(error_title, 'stale_sending')
       WHERE status = 'sending' AND claimed_at < now() - make_interval(mins => ${STALE_SENDING_MINUTES})
      RETURNING id
    `)
  );
  return rows.length;
}

/** Claims due queued rows (all, or only `ids`); one row per phone per batch. */
export async function claimWhatsAppMessages({ ids, limit }: { ids?: readonly string[]; limit: number }): Promise<ClaimedMessage[]> {
  const n = Math.max(1, Math.min(DISPATCH_MAX_BATCH, Math.floor(limit)));
  const only = ids?.filter((id) => UUID_RE.test(id)) ?? null;
  if (only && only.length === 0) return [];
  const onlyClause = only ? sql`AND x.id IN (${sql.join(only.map((id) => sql`${id}::uuid`), sql`, `)})` : sql``;
  const claimed = rowsOf<ClaimedMessage>(
    await db.execute(sql`
      UPDATE whatsapp_messages m
         SET status = 'sending', claimed_at = now(), attempts = m.attempts + 1
       WHERE m.id IN (
         SELECT x.id
           FROM whatsapp_messages x
          WHERE x.status = 'queued'
            AND x.next_attempt_at <= now()
            ${onlyClause}
            AND NOT EXISTS (
              SELECT 1 FROM whatsapp_messages p
               WHERE p.to_phone = x.to_phone AND p.id <> x.id
                 AND (p.status = 'sending' OR p.sent_at > now() - make_interval(secs => ${RECIPIENT_SPACING_SECONDS}))
            )
          ORDER BY x.next_attempt_at
          LIMIT ${n}
          FOR UPDATE OF x SKIP LOCKED
       )
      RETURNING m.id, m.seller_id, m.store_id, m.order_id, m.event, m.to_phone, m.locale, m.kind,
                m.template_name, m.template_language, m.payload, m.attempts, m.provider
    `)
  );
  // Two rows for one phone in the same batch: the later ones wait for the spacing.
  const seen = new Set<string>();
  const keep: ClaimedMessage[] = [];
  const release: string[] = [];
  for (const row of claimed) {
    if (seen.has(row.to_phone)) release.push(row.id);
    else {
      seen.add(row.to_phone);
      keep.push(row);
    }
  }
  if (release.length > 0) {
    await db.execute(sql`
      UPDATE whatsapp_messages
         SET status = 'queued', claimed_at = NULL, attempts = greatest(attempts - 1, 0),
             next_attempt_at = now() + make_interval(secs => ${RECIPIENT_SPACING_SECONDS})
       WHERE id IN (${sql.join(release.map((id) => sql`${id}::uuid`), sql`, `)}) AND status = 'sending'
    `);
  }
  return keep;
}

/** The signed token of a template's link button: the order it tracks, or the cart it reopens. */
function linkToken(template: WhatsAppTemplate, row: ClaimedMessage): string | undefined {
  if (template.buttons === "track" && row.order_id) return signWhatsAppTrackingToken(row.order_id);
  const sendId = row.payload?.sendId;
  return template.buttons === "cart" && typeof sendId === "string" ? signCartReminderToken(sendId) : undefined;
}

/** The Graph body of a claimed row; throws when it can't be built (the row then fails). */
export function buildWhatsAppSendBody(row: ClaimedMessage, config: WhatsAppConfig): GraphMessageBody {
  const payload = row.payload ?? {};
  // Reminders have their own number, which only the Twilio env can hold.
  if (row.event === CART_REMINDER_EVENT) throw new Error("whatsapp: cart reminders go out through Twilio only");
  if (row.kind === "text") {
    const text = typeof payload.text === "string" ? payload.text.slice(0, 4096) : "";
    if (!text) throw new Error("whatsapp: empty text");
    const contextWamid = typeof payload.contextWamid === "string" ? payload.contextWamid : null;
    return {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: row.to_phone,
      type: "text",
      text: { body: text, preview_url: false },
      ...(contextWamid ? { context: { message_id: contextWamid } } : {}),
      biz_opaque_callback_data: row.id,
    };
  }
  const template = row.template_name ? getWhatsAppTemplate(row.template_name) : null;
  const language = row.template_language;
  if (!template || !isWhatsAppLocale(language)) throw new Error("whatsapp: unknown template");
  const params = (payload.params && typeof payload.params === "object" ? payload.params : {}) as TemplateParams;
  const components = buildTemplateSendComponents({
    template,
    params,
    quickReplyPayloads:
      template.buttons === "confirm_cancel"
        ? {
            confirm: signQuickReplyPayload("confirm", row.id, config.payloadSecret),
            cancel: signQuickReplyPayload("cancel", row.id, config.payloadSecret),
          }
        : undefined,
    linkToken: linkToken(template, row),
  });
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: row.to_phone,
    type: "template",
    template: { name: template.name, language: { code: language }, components },
    biz_opaque_callback_data: row.id,
  };
}

/**
 * The Twilio form of a claimed row (Messages API, form-encoded); throws when it
 * can't be built, like buildWhatsAppSendBody. A template needs its approved
 * content SID; a text reply goes as `Body` (Twilio has no reply context, so
 * `contextWamid` is ignored). A cart reminder, and the reply to someone who
 * wrote to the reminder number, go out from that number and never from the main
 * one.
 */
export function buildTwilioSendForm(row: ClaimedMessage, config: TwilioConfig, contentSid: string | null): URLSearchParams {
  const payload = row.payload ?? {};
  const form = new URLSearchParams();
  form.set("To", `whatsapp:+${row.to_phone}`);
  if (row.event === CART_REMINDER_EVENT || payload.from === "reminder") {
    if (!config.reminderFrom) throw new Error("whatsapp: the reminder number is not set");
    form.set("From", `whatsapp:${config.reminderFrom}`);
  } else if (config.messagingServiceSid) form.set("MessagingServiceSid", config.messagingServiceSid);
  else form.set("From", `whatsapp:${config.from}`);
  form.set("StatusCallback", twilioStatusCallbackUrl(config, row.id, row.attempts));
  if (row.kind === "text") {
    const text = typeof payload.text === "string" ? payload.text.slice(0, 4096) : "";
    if (!text) throw new Error("whatsapp: empty text");
    form.set("Body", text);
    return form;
  }
  const template = row.template_name ? getWhatsAppTemplate(row.template_name) : null;
  if (!template || !isWhatsAppLocale(row.template_language)) throw new Error("whatsapp: unknown template");
  if (!contentSid) throw new Error("whatsapp: template not approved on Twilio");
  const params = (payload.params && typeof payload.params === "object" ? payload.params : {}) as TemplateParams;
  const variables = buildTwilioContentVariables({
    template,
    params,
    quickReplyPayloads:
      template.buttons === "confirm_cancel"
        ? {
            confirm: signQuickReplyPayload("confirm", row.id, config.payloadSecret),
            cancel: signQuickReplyPayload("cancel", row.id, config.payloadSecret),
          }
        : undefined,
    linkToken: linkToken(template, row),
  });
  form.set("ContentSid", contentSid);
  form.set("ContentVariables", JSON.stringify(variables));
  return form;
}

/** The send gates again, at send time (§4 Gates). Null = send. */
export async function sendTimeSkip(row: ClaimedMessage, settings: WhatsAppGlobalSettings): Promise<string | null> {
  if (row.kind !== "template") return null;
  // A message to a seller (F-138): no store or order, and not an order event switch.
  if (isSellerWhatsAppEvent(row.event)) return sellerOfflineSendTimeSkip(row);
  // A paid cart reminder (F-158): its own switch, app, opt-outs and wallet check.
  if (row.event === CART_REMINDER_EVENT) return cartReminderMessageSkip(row);
  if (!isWhatsAppEvent(row.event) || !settings.eventsEnabled.includes(row.event)) return "event_disabled";
  if (!row.store_id || !row.order_id) return "no_store";
  const store = await getStoreWhatsAppSettings(row.store_id, settings);
  if (!store?.enabled) return "store_disabled";
  if (!store.events.includes(row.event)) return "store_event_disabled";
  const [[contact], [order]] = await Promise.all([
    db
      .select({ optedInAt: whatsappContacts.optedInAt, optedOutAt: whatsappContacts.optedOutAt })
      .from(whatsappContacts)
      .where(eq(whatsappContacts.phone, row.to_phone))
      .limit(1),
    db.select({ status: orders.status }).from(orders).where(eq(orders.id, row.order_id)).limit(1),
  ]);
  if (isWhatsAppOptedOut(contact ?? null)) return "opted_out";
  // The confirm/cancel buttons mean nothing once the order has left "pending".
  if (isStaleConfirmation(row.template_name, order?.status)) return "order_moved_on";
  if (await isOrderCustomerMuted(row.order_id)) return "muted";
  // Last, so only a message that would really go out asks the wallet (F-127).
  if (isWhatsAppStatusEvent(row.event)) {
    const payable =
      row.seller_id !== null && (await canPayWhatsAppStatus({ sellerId: row.seller_id, storeId: row.store_id, orderId: row.order_id }));
    if (!payable) return "insufficient_balance";
  }
  return null;
}

function errorColumns(error: GraphError) {
  return sql`error_code = ${error.code ?? null}, error_title = ${error.title?.slice(0, 500) ?? null}, error_detail = ${error.detail?.slice(0, 2000) ?? null}`;
}

type RowOutcome = "sent" | "retried" | "failed" | "unknown" | "skipped";

async function markSkipped(row: ClaimedMessage, reason: string): Promise<RowOutcome> {
  await db.execute(sql`
    UPDATE whatsapp_messages SET status = 'skipped', error_title = ${reason}
     WHERE id = ${row.id}::uuid AND status = 'sending'
  `);
  return "skipped";
}

async function markFailed(row: ClaimedMessage, title: string, detail: string | null): Promise<RowOutcome> {
  await db.execute(sql`
    UPDATE whatsapp_messages
       SET status = 'failed', failed_at = now(), error_title = ${title}, error_detail = ${detail}
     WHERE id = ${row.id}::uuid AND status = 'sending'
  `);
  return "failed";
}

/** Back to the queue while the template is in review; nothing was sent, so no attempt is used. */
async function waitForTemplate(row: ClaimedMessage): Promise<RowOutcome> {
  const waiting = rowsOf<{ id: string }>(
    await db.execute(sql`
      UPDATE whatsapp_messages
         SET status = 'queued', claimed_at = NULL, attempts = greatest(attempts - 1, 0),
             next_attempt_at = now() + make_interval(mins => ${TEMPLATE_PENDING_RETRY_MINUTES}),
             error_title = 'template_pending'
       WHERE id = ${row.id}::uuid AND status = 'sending'
         AND created_at > now() - make_interval(hours => ${TEMPLATE_PENDING_MAX_HOURS})
      RETURNING id
    `)
  );
  return waiting.length > 0 ? "retried" : markFailed(row, "template_not_approved", null);
}

type SendAttempt = { ok: true; wamid: string } | { ok: false; error: GraphError };

const buildError = (error: unknown) => ((error as Error)?.message ?? "").slice(0, 500);

/** Builds and sends through Meta; a body that can't be built fails the row. */
async function sendViaMeta(row: ClaimedMessage, config: WhatsAppConfig): Promise<SendAttempt | RowOutcome> {
  let body: GraphMessageBody;
  try {
    body = buildWhatsAppSendBody(row, config);
  } catch (error) {
    return markFailed(row, "build_failed", buildError(error));
  }
  return sendWhatsAppMessage(config, body);
}

/** Builds and sends through Twilio; `wamid` then holds Twilio's message SID. */
async function sendViaTwilio(row: ClaimedMessage, config: TwilioConfig): Promise<SendAttempt | RowOutcome> {
  let contentSid: string | null = null;
  if (row.kind === "template" && row.template_name && row.template_language) {
    const content = await resolveTwilioContent(config, row.template_name, row.template_language);
    if (content.step === "wait") return waitForTemplate(row);
    if (content.step !== "send") return markFailed(row, "template_not_approved", null);
    contentSid = content.contentSid;
  }
  let form: URLSearchParams;
  try {
    form = buildTwilioSendForm(row, config, contentSid);
  } catch (error) {
    return markFailed(row, "build_failed", buildError(error));
  }
  const result = await sendTwilioMessage(config, form);
  return result.ok ? { ok: true, wamid: result.sid } : result;
}

async function sendOne(row: ClaimedMessage, configs: WhatsAppProviderConfigs, settings: WhatsAppGlobalSettings): Promise<RowOutcome> {
  const provider = isWhatsAppProvider(row.provider) ? row.provider : null;
  const meta = provider === "meta" ? configs.meta : null;
  const twilio = provider === "twilio" ? configs.twilio : null;
  if (!meta && !twilio) return markSkipped(row, "provider_not_configured");

  const skip = await sendTimeSkip(row, settings);
  if (skip) return markSkipped(row, skip);

  const result = meta ? await sendViaMeta(row, meta) : await sendViaTwilio(row, twilio!);
  if (typeof result === "string") return result;
  if (result.ok) {
    // A status webhook may already have moved the row on (it matches by our id): keep its
    // status, its error and its (unset) sent_at. The provider's message id is stored, except
    // on a row a Twilio callback re-queued: that SID belongs to the failed attempt.
    await db.execute(sql`
      UPDATE whatsapp_messages
         SET wamid = CASE WHEN status = 'queued' THEN wamid ELSE ${result.wamid} END,
             sent_at = CASE WHEN status IN ('sending', 'unknown') THEN coalesce(sent_at, now()) ELSE sent_at END,
             status = CASE WHEN status IN ('sending', 'unknown') THEN 'sent' ELSE status END,
             error_code = CASE WHEN status IN ('sending', 'unknown') THEN NULL ELSE error_code END,
             error_title = CASE WHEN status IN ('sending', 'unknown') THEN NULL ELSE error_title END,
             error_detail = CASE WHEN status IN ('sending', 'unknown') THEN NULL ELSE error_detail END
       WHERE id = ${row.id}::uuid
    `);
    return "sent";
  }

  const outcome = sendErrorOutcome(result.error, row.attempts, twilio ? classifyTwilioError : classifyGraphError);
  if (outcome.status === "queued") {
    await db.execute(sql`
      UPDATE whatsapp_messages
         SET status = 'queued', claimed_at = NULL,
             next_attempt_at = now() + make_interval(secs => ${Math.ceil(outcome.delayMs / 1000)}),
             ${errorColumns(result.error)}
       WHERE id = ${row.id}::uuid AND status = 'sending'
    `);
    return "retried";
  }
  if (outcome.status === "unknown") {
    await db.execute(sql`
      UPDATE whatsapp_messages SET status = 'unknown', ${errorColumns(result.error)}
       WHERE id = ${row.id}::uuid AND status = 'sending'
    `);
    return "unknown";
  }
  if (outcome.auth) {
    // One ops line, no secrets: the credentials expired or were revoked.
    console.error(
      twilio
        ? "[whatsapp] Twilio auth error (20003 / 401): check TWILIO_* credentials"
        : "[whatsapp] Graph auth error (code 190 / 401): check WHATSAPP_ACCESS_TOKEN"
    );
  }
  await db.execute(sql`
    UPDATE whatsapp_messages SET status = 'failed', failed_at = now(), ${errorColumns(result.error)}
     WHERE id = ${row.id}::uuid AND status = 'sending'
  `);
  return "failed";
}

async function inPool<T, R>(items: readonly T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      out[index] = await run(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return out;
}

const EMPTY: DispatchSummary = { idle: true, staleToUnknown: 0, claimed: 0, sent: 0, retried: 0, failed: 0, unknown: 0, skipped: 0 };

/** One dispatch pass. Never throws; does nothing while WhatsApp is off. */
export async function dispatchWhatsAppMessages({
  ids,
  limit = DISPATCH_MAX_BATCH,
}: { ids?: readonly string[]; limit?: number } = {}): Promise<DispatchSummary> {
  const configs = getWhatsAppProviderConfigs();
  if (!configs.meta && !configs.twilio) return EMPTY;
  try {
    const settings = await getWhatsAppSettings();
    if (!settings?.enabled) return EMPTY;
    const summary: DispatchSummary = { ...EMPTY, idle: false };
    summary.staleToUnknown = await sweepStaleWhatsAppSends();
    const rows = await claimWhatsAppMessages({ ids, limit });
    summary.claimed = rows.length;
    const outcomes = await inPool(rows, DISPATCH_CONCURRENCY, async (row) => {
      try {
        return await sendOne(row, configs, settings);
      } catch (error) {
        // A database error after the claim: the row stays `sending` and the sweep marks it unknown.
        console.error("[whatsapp] dispatch row failed", row.id, (error as Error)?.name);
        return "unknown" as const;
      }
    });
    for (const outcome of outcomes) summary[outcome] += 1;
    return summary;
  } catch (error) {
    console.error("[whatsapp] dispatch failed", (error as Error)?.name);
    return EMPTY;
  }
}
