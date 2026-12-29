/**
 * Twilio WhatsApp webhooks (F-109f, docs/whatsapp.md). Pure: signature check,
 * inbound and status parsing, and the plan for one status callback. The route
 * does the I/O.
 */
import type { TwilioConfig } from "./config.server";
import { classifyTwilioError, nextAttemptDelayMs } from "./errors.lib";
import { canAdvanceStatus, type WhatsAppMessageStatus, type WhatsAppWebhookStatus } from "./events.lib";
import { INBOUND_BODY_MAX, type InboundMessage } from "./inbound.lib";
import { verifyTwilioSignature } from "./signature.lib";

/** Both webhook routes reject a larger body (413). */
export const TWILIO_FORM_MAX_BYTES = 64 * 1024;

const SID_RE = /^(SM|MM)[0-9a-f]{32}$/;

/** The decoded form fields of a webhook body; `[]` for anything that is not a form. */
export function parseTwilioForm(raw: string): [string, string][] {
  try {
    return [...new URLSearchParams(raw).entries()];
  } catch {
    return [];
  }
}

export type TwilioWebhookKind = "inbound" | "status";

export type TwilioWebhookCheck =
  | { ok: true; fields: Record<string, string> }
  | { ok: false; status: 403 }
  | { ok: false; status: "ignore" };

/**
 * Signature first (403 when missing or wrong), then ownership: another
 * account's `AccountSid`, or an inbound message to a number that is neither the
 * main nor the reminder one, is ignored (the route answers 200/204 with no work).
 */
export function checkTwilioWebhook(input: {
  kind: TwilioWebhookKind;
  url: string;
  params: ReadonlyArray<readonly [string, string]>;
  signature: string | null | undefined;
  config: Pick<TwilioConfig, "accountSid" | "authToken" | "from" | "reminderFrom">;
}): TwilioWebhookCheck {
  const { kind, url, params, signature, config } = input;
  if (!verifyTwilioSignature(url, params, signature, config.authToken)) return { ok: false, status: 403 };
  const fields: Record<string, string> = {};
  for (const [key, value] of params) fields[key] = value;
  if (fields.AccountSid !== config.accountSid) return { ok: false, status: "ignore" };
  if (kind === "inbound" && fields.To !== `whatsapp:${config.from}` && !isTwilioReminderInbound(fields, config)) {
    return { ok: false, status: "ignore" };
  }
  return { ok: true, fields };
}

/** Whether an inbound message was sent to the cart reminder number (F-158). */
export function isTwilioReminderInbound(fields: Record<string, string>, config: Pick<TwilioConfig, "reminderFrom">): boolean {
  return config.reminderFrom !== null && fields.To === `whatsapp:${config.reminderFrom}`;
}

function field(fields: Record<string, string>, key: string): string | null {
  const value = fields[key];
  return typeof value === "string" && value !== "" ? value : null;
}

/** An inbound WhatsApp message (a typed reply or a tapped quick reply), or null when it is not usable. */
export function parseTwilioInbound(fields: Record<string, string>): InboundMessage | null {
  const wamid = field(fields, "MessageSid");
  if (!wamid || !SID_RE.test(wamid)) return null;

  const waId = field(fields, "WaId");
  const from = field(fields, "From");
  const digits = waId ?? (from?.startsWith("whatsapp:+") ? from.slice("whatsapp:+".length) : null);
  const fromPhone = digits && /^\d{6,20}$/.test(digits) ? digits : null;
  if (!fromPhone) return null;

  const payload = field(fields, "ButtonPayload");
  const type = payload ? "button" : (field(fields, "MessageType") ?? "text");
  const body = field(fields, "Body");

  return {
    wamid,
    fromPhone,
    waUserId: null,
    type,
    at: null,
    contextWamid: field(fields, "OriginalRepliedMessageSid"),
    text: type === "text" && body ? body.slice(0, INBOUND_BODY_MAX) : null,
    button: payload ? { payload, text: field(fields, "ButtonText") } : null,
    profileName: field(fields, "ProfileName"),
  };
}

export type TwilioMessageStatus =
  | "queued"
  | "accepted"
  | "sending"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "undelivered";

export interface TwilioStatusUpdate {
  messageSid: string;
  status: TwilioMessageStatus;
  errorCode: number | null;
}

/** `null` = Twilio's progress states before the send, which change nothing. */
export const TWILIO_STATUS_MAP: Record<TwilioMessageStatus, WhatsAppWebhookStatus | null> = {
  queued: null,
  accepted: null,
  sending: null,
  sent: "sent",
  delivered: "delivered",
  read: "read",
  failed: "failed",
  undelivered: "failed",
};

export function parseTwilioStatus(fields: Record<string, string>): TwilioStatusUpdate | null {
  const messageSid = field(fields, "MessageSid") ?? field(fields, "SmsSid");
  if (!messageSid || !SID_RE.test(messageSid)) return null;
  const status = field(fields, "MessageStatus") ?? field(fields, "SmsStatus");
  if (!status || !Object.prototype.hasOwnProperty.call(TWILIO_STATUS_MAP, status)) return null;
  const rawCode = field(fields, "ErrorCode");
  const code = rawCode && /^\d{1,6}$/.test(rawCode) ? Number(rawCode) : null;
  return { messageSid, status: status as TwilioMessageStatus, errorCode: code };
}

export type TwilioStatusPlan =
  | { kind: "none" }
  | { kind: "advance"; to: WhatsAppWebhookStatus; priceNow: boolean }
  | { kind: "requeue"; delayMs: number }
  | { kind: "fail"; code: number | null };

/**
 * What one status callback does to its row. Forward only: a late or repeated
 * callback is a no-op. An async failure with a retryable class goes back to
 * the queue only from `sending`/`sent` while attempts are left; a row already
 * re-queued ignores the old SID's second callback, and `delivered`/`read`
 * never move back.
 */
export function planTwilioStatus(
  row: { status: WhatsAppMessageStatus; attempts: number; metaCostMicros: number | null },
  update: TwilioStatusUpdate
): TwilioStatusPlan {
  const to = TWILIO_STATUS_MAP[update.status];
  if (to === null) return { kind: "none" };

  if (to !== "failed") {
    if (!canAdvanceStatus(row.status, to)) return { kind: "none" };
    return { kind: "advance", to, priceNow: row.metaCostMicros === null };
  }

  if (classifyTwilioError({ code: update.errorCode }) === "retryable") {
    if (row.status === "queued") return { kind: "none" };
    if (row.status === "sending" || row.status === "sent") {
      const delayMs = nextAttemptDelayMs(row.attempts, update.errorCode);
      if (delayMs !== null) return { kind: "requeue", delayMs };
    }
  }
  return canAdvanceStatus(row.status, "failed") ? { kind: "fail", code: update.errorCode } : { kind: "none" };
}
