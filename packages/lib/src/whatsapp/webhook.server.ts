/**
 * Meta WhatsApp webhook processing (docs/whatsapp.md §4). Backend only; the
 * route checks the signature on the raw body before calling this.
 *
 * - Only `object: "whatsapp_business_account"` bodies, and only `messages`
 *   changes for our own phone number id (`value.metadata.phone_number_id`).
 * - statuses[]: matched by wamid (or our id in biz_opaque_callback_data);
 *   status only moves forward (canAdvanceStatus); pricing → pricing_* and
 *   meta_cost_micros (once).
 * - messages[]: handleWhatsAppInbound (inbound.server.ts, shared with
 *   Twilio): deduped by inbound wamid (a replay does nothing), STOP opt-out,
 *   and signed button taps that confirm or cancel the order.
 * - message_template_status_update → whatsapp_templates.
 *
 * Logs ids and counts only. Inbound text is data, never instructions.
 */
import { db, sql, whatsappTemplates } from "@workspace/db";
import { chargeDeliveredWhatsAppStatus } from "./charge.server";
import { canAdvanceStatus, isWhatsAppLocale, type WhatsAppMessageStatus } from "./events.lib";
import { dispatchWhatsAppMessages } from "./dispatch.server";
import type { WhatsAppConfig } from "./graph.server";
import { handleWhatsAppInbound, type WebhookHooks } from "./inbound.server";
import { metaCostMicros, parseWhatsAppWebhook, type StatusUpdate, type TemplateStatusUpdate } from "./inbound.lib";
import { getWhatsAppSettings } from "./settings.server";

export type { WebhookHooks } from "./inbound.server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEMPLATE_NAME_RE = /^[a-z0-9_]{1,512}$/;
const rowsOf = <T,>(result: unknown): T[] => [...(result as Iterable<T>)];

export interface WebhookSummary {
  ignored: boolean;
  otherNumber: number;
  statuses: number;
  inbound: number;
  duplicates: number;
  templates: number;
}

// ── Envelope filter ──────────────────────────────────────────────────────

type RawChange = { field?: unknown; value?: { metadata?: { phone_number_id?: unknown }; contacts?: unknown } };

/**
 * Keeps only `messages` changes for our phone number id (template status
 * changes have no number and are kept), and collects the contacts' wa_id ↔
 * user_id pairs for the contact rows.
 */
export function filterWebhookForNumber(
  body: unknown,
  phoneNumberId: string
): { body: unknown; otherNumber: number; contacts: { phone: string; userId: string }[] } | null {
  if (!body || typeof body !== "object" || (body as { object?: unknown }).object !== "whatsapp_business_account") return null;
  const entries = (body as { entry?: unknown }).entry;
  if (!Array.isArray(entries)) return null;
  let otherNumber = 0;
  const contacts: { phone: string; userId: string }[] = [];
  const entry = entries.map((raw) => {
    const changes = (raw as { changes?: unknown } | null)?.changes;
    if (!Array.isArray(changes)) return { changes: [] };
    const kept = (changes as RawChange[]).filter((change) => {
      if (change?.field !== "messages") return true;
      if (String(change.value?.metadata?.phone_number_id ?? "") !== phoneNumberId) {
        otherNumber += 1;
        return false;
      }
      for (const c of Array.isArray(change.value?.contacts) ? (change.value!.contacts as unknown[]) : []) {
        const waId = (c as { wa_id?: unknown })?.wa_id;
        const userId = (c as { user_id?: unknown })?.user_id;
        if (typeof waId === "string" && /^[1-9]\d{7,14}$/.test(waId) && typeof userId === "string" && userId.length >= 1 && userId.length <= 200) {
          contacts.push({ phone: waId, userId });
        }
      }
      return true;
    });
    return { changes: kept };
  });
  return { body: { object: "whatsapp_business_account", entry }, otherNumber, contacts };
}

// ── Statuses ─────────────────────────────────────────────────────────────

async function applyStatus(update: StatusUpdate, rates: Readonly<Record<string, number>>): Promise<boolean> {
  const byId = update.callbackData && UUID_RE.test(update.callbackData) ? update.callbackData : null;
  let delivered: string | null = null;
  const applied = await db.transaction(async (tx) => {
    // Meta rows only: a late Meta callback must not move a row Admin moved to Twilio.
    const [row] = rowsOf<{ id: string; status: WhatsAppMessageStatus }>(
      await tx.execute(sql`
        SELECT id, status FROM whatsapp_messages
         WHERE provider = 'meta'
           AND (wamid = ${update.wamid}
            ${byId ? sql`OR (wamid IS NULL AND id = ${byId}::uuid)` : sql``})
         LIMIT 1
         FOR UPDATE
      `)
    );
    if (!row) return false;
    const advance = canAdvanceStatus(row.status, update.status);
    const at = (update.at ?? new Date()).toISOString();
    const cost = metaCostMicros(update.pricing, rates);
    const to = update.status;
    if (advance && (to === "delivered" || to === "read")) delivered = row.id;
    await tx.execute(sql`
      UPDATE whatsapp_messages SET
        wamid = coalesce(wamid, ${update.wamid}),
        status = ${advance ? to : row.status},
        sent_at = CASE WHEN ${advance && to !== "failed"} THEN coalesce(sent_at, ${at}::timestamptz) ELSE sent_at END,
        delivered_at = CASE WHEN ${advance && (to === "delivered" || to === "read")} THEN coalesce(delivered_at, ${at}::timestamptz) ELSE delivered_at END,
        read_at = CASE WHEN ${advance && to === "read"} THEN coalesce(read_at, ${at}::timestamptz) ELSE read_at END,
        failed_at = CASE WHEN ${advance && to === "failed"} THEN ${at}::timestamptz ELSE failed_at END,
        error_code = CASE WHEN ${advance && to === "failed"} THEN ${update.error?.code ?? null}::int ELSE error_code END,
        error_title = CASE WHEN ${advance && to === "failed"} THEN ${update.error?.title ?? null} ELSE error_title END,
        error_detail = CASE WHEN ${advance && to === "failed"} THEN ${update.error?.detail ?? null} ELSE error_detail END,
        pricing_category = coalesce(pricing_category, ${update.pricing?.category ?? null}),
        pricing_type = coalesce(pricing_type, ${update.pricing?.type ?? null}),
        meta_cost_micros = coalesce(meta_cost_micros, ${cost}::int)
      WHERE id = ${row.id}::uuid
    `);
    return true;
  });
  // After the commit: the status pack is charged once per order, on delivery (F-127).
  if (delivered) await chargeDeliveredWhatsAppStatus(delivered);
  return applied;
}

// ── Templates ────────────────────────────────────────────────────────────

async function applyTemplateUpdate(update: TemplateStatusUpdate): Promise<boolean> {
  if (!TEMPLATE_NAME_RE.test(update.name) || !isWhatsAppLocale(update.language)) return false;
  await db
    .insert(whatsappTemplates)
    .values({
      provider: "meta",
      name: update.name,
      language: update.language,
      metaTemplateId: update.metaTemplateId,
      status: update.status,
      rejectedReason: update.reason,
      syncedAt: sql`now()`,
    })
    .onConflictDoUpdate({
      target: [whatsappTemplates.provider, whatsappTemplates.name, whatsappTemplates.language],
      set: {
        status: update.status,
        metaTemplateId: sql`coalesce(excluded.meta_template_id, ${whatsappTemplates.metaTemplateId})`,
        rejectedReason: update.reason,
        syncedAt: sql`now()`,
      },
    });
  return true;
}

// ── Entry point ──────────────────────────────────────────────────────────

/** Processes a verified webhook body. Never throws; a failed item is logged by id and skipped. */
export async function handleWhatsAppWebhook(
  body: unknown,
  config: WhatsAppConfig,
  hooks: WebhookHooks = {}
): Promise<WebhookSummary> {
  const summary: WebhookSummary = { ignored: false, otherNumber: 0, statuses: 0, inbound: 0, duplicates: 0, templates: 0 };
  const filtered = filterWebhookForNumber(body, config.phoneNumberId);
  if (!filtered) return { ...summary, ignored: true };
  summary.otherNumber = filtered.otherNumber;
  if (filtered.otherNumber > 0) console.warn("[whatsapp] webhook changes for another number skipped:", filtered.otherNumber);
  const parsed = parseWhatsAppWebhook(filtered.body);
  if (!parsed) return { ...summary, ignored: true };

  const settings = parsed.statuses.length > 0 ? await getWhatsAppSettings() : null;
  for (const update of parsed.statuses) {
    try {
      if (await applyStatus(update, settings?.metaRateMicros ?? {})) summary.statuses += 1;
    } catch (error) {
      console.error("[whatsapp] status update failed", update.wamid.slice(0, 80), (error as Error)?.name);
    }
  }

  const pairs = new Map(filtered.contacts.map((c) => [c.phone, c.userId]));
  const replies: string[] = [];
  for (const inbound of parsed.messages) {
    try {
      const outcome = await handleWhatsAppInbound(inbound, { provider: "meta", payloadSecret: config.payloadSecret, pairs, hooks });
      if (outcome.duplicate) summary.duplicates += 1;
      else summary.inbound += 1;
      if (outcome.replyId) replies.push(outcome.replyId);
    } catch (error) {
      console.error("[whatsapp] inbound failed", inbound.wamid.slice(0, 80), (error as Error)?.name);
    }
  }

  for (const update of parsed.templateUpdates) {
    try {
      if (await applyTemplateUpdate(update)) summary.templates += 1;
    } catch (error) {
      console.error("[whatsapp] template update failed", update.name.slice(0, 80), (error as Error)?.name);
    }
  }

  if (replies.length > 0) await dispatchWhatsAppMessages({ ids: replies });
  return summary;
}
