/**
 * A tiny Twilio REST client for WhatsApp (Messages, Content API, Senders).
 * Backend only. Uses the global `fetch` (no Twilio SDK).
 *
 * Never logs the token, a request body (it holds the shopper's phone) or a
 * full response. Every call has a 15 s timeout. A failure is returned as a
 * `GraphError` so the dispatcher classifies it like a Meta one.
 */
import type { TwilioConfig } from "./config.server";
import { GRAPH_TIMEOUT_MS, networkStage, type GraphError, type GraphResult } from "./graph.server";
import { maskPhone } from "./phone.lib";
import type { TwilioContentDefinition, WhatsAppTemplate } from "./templates.lib";

export const TWILIO_API_BASE = "https://api.twilio.com/2010-04-01";
export const TWILIO_CONTENT_BASE = "https://content.twilio.com/v1";
export const TWILIO_MESSAGING_BASE = "https://messaging.twilio.com/v2";

const MESSAGE_SID_RE = /^(SM|MM)[0-9a-f]{32}$/;
const CONTENT_SID_RE = /^HX[0-9a-f]{32}$/;

function cap(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return clean ? clean.slice(0, max) : null;
}

const PHONE_RUN_RE = /(?:whatsapp:)?\+?\d{8,}/g;

/**
 * Masks every phone-like run (8+ digits, with an optional `+` or
 * `whatsapp:+`) in Twilio's error text before it is stored or shown: Twilio
 * errors such as 21211 quote the full `To` number. A valid E.164 number keeps
 * maskPhone's shape, anything else keeps only its last 3 digits.
 */
export function maskPhonesInText(value: string): string {
  return value.replace(PHONE_RUN_RE, (run) => {
    const prefix = run.startsWith("whatsapp:") ? "whatsapp:" : "";
    const digits = run.replace(/\D/g, "");
    return `${prefix}${maskPhone(digits) || `${"•".repeat(5)}${digits.slice(-3)}`}`;
  });
}

function capMasked(value: unknown, max: number): string | null {
  const clean = cap(value, max);
  return clean === null ? null : maskPhonesInText(clean);
}

function authHeader(config: TwilioConfig): string {
  const user = config.apiKeySid && config.apiKeySecret ? config.apiKeySid : config.accountSid;
  const pass = config.apiKeySid && config.apiKeySecret ? config.apiKeySecret : config.authToken;
  return `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;
}

type TwilioErrorBody = { code?: unknown; message?: unknown; more_info?: unknown };

async function twilioRequest<T>(
  config: TwilioConfig,
  method: "GET" | "POST",
  url: string,
  body?: { form: URLSearchParams } | { json: unknown }
): Promise<GraphResult<T>> {
  const headers: Record<string, string> = { Authorization: authHeader(config) };
  let payload: string | undefined;
  if (body && "form" in body) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    payload = body.form.toString();
  } else if (body) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body.json);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GRAPH_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: payload, signal: controller.signal, cache: "no-store" });
  } catch (error) {
    clearTimeout(timer);
    return {
      ok: false,
      error: { network: networkStage(error), httpStatus: null, code: null, title: "network_error", detail: null },
    };
  }
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  } finally {
    clearTimeout(timer);
  }
  if (res.ok) return { ok: true, data: json as T };
  const err = (json && typeof json === "object" ? json : {}) as TwilioErrorBody;
  const code = typeof err.code === "number" && Number.isInteger(err.code) ? err.code : null;
  return {
    ok: false,
    error: {
      code,
      httpStatus: res.status,
      network: null,
      title: capMasked(err.message, 500) ?? `http_${res.status}`,
      detail: capMasked(err.more_info, 2000),
    },
  };
}

/** `POST /Accounts/{AccountSid}/Messages.json`; the message SID on success. */
export async function sendTwilioMessage(
  config: TwilioConfig,
  form: URLSearchParams
): Promise<{ ok: true; sid: string } | { ok: false; error: GraphError }> {
  const result = await twilioRequest<{ sid?: unknown }>(
    config,
    "POST",
    `${TWILIO_API_BASE}/Accounts/${config.accountSid}/Messages.json`,
    { form }
  );
  if (!result.ok) return result;
  const sid = result.data?.sid;
  if (typeof sid !== "string" || !MESSAGE_SID_RE.test(sid)) {
    // A 2xx without a message SID: Twilio took the request, so the outcome is unknown.
    return { ok: false, error: { network: "after_send", httpStatus: null, code: null, title: "no_message_id", detail: null } };
  }
  return { ok: true, sid };
}

/** `POST /v1/Content`; the content SID (`HX…`). */
export async function createTwilioContent(
  config: TwilioConfig,
  definition: TwilioContentDefinition
): Promise<GraphResult<{ sid: string }>> {
  const result = await twilioRequest<{ sid?: unknown }>(config, "POST", `${TWILIO_CONTENT_BASE}/Content`, {
    json: definition,
  });
  if (!result.ok) return result;
  const sid = result.data?.sid;
  if (typeof sid !== "string" || !CONTENT_SID_RE.test(sid)) {
    return { ok: false, error: { network: null, httpStatus: null, code: null, title: "no_content_sid", detail: null } };
  }
  return { ok: true, data: { sid } };
}

function assertContentSid(contentSid: string): GraphError | null {
  return CONTENT_SID_RE.test(contentSid)
    ? null
    : { network: null, httpStatus: null, code: null, title: "invalid_content_sid", detail: null };
}

/** `POST /v1/Content/{sid}/ApprovalRequests/whatsapp`: submit the content to WhatsApp in its category. */
export async function requestTwilioApproval(
  config: TwilioConfig,
  contentSid: string,
  name: string,
  category: WhatsAppTemplate["category"]
): Promise<GraphResult<{ status: string | null }>> {
  const invalid = assertContentSid(contentSid);
  if (invalid) return { ok: false, error: invalid };
  const result = await twilioRequest<{ status?: unknown }>(
    config,
    "POST",
    `${TWILIO_CONTENT_BASE}/Content/${contentSid}/ApprovalRequests/whatsapp`,
    { json: { name, category } }
  );
  if (!result.ok) return result;
  return { ok: true, data: { status: cap(result.data?.status, 30)?.toLowerCase() ?? null } };
}

/** `GET /v1/Content/{sid}/ApprovalRequests`: the WhatsApp review state. */
export async function getTwilioApproval(
  config: TwilioConfig,
  contentSid: string
): Promise<GraphResult<{ status: string | null; category: string | null; rejectionReason: string | null }>> {
  const invalid = assertContentSid(contentSid);
  if (invalid) return { ok: false, error: invalid };
  const result = await twilioRequest<{ whatsapp?: Record<string, unknown> }>(
    config,
    "GET",
    `${TWILIO_CONTENT_BASE}/Content/${contentSid}/ApprovalRequests`
  );
  if (!result.ok) return result;
  const wa = result.data?.whatsapp ?? {};
  return {
    ok: true,
    data: {
      status: cap(wa.status, 30)?.toLowerCase() ?? null,
      category: cap(wa.category, 30),
      rejectionReason: cap(wa.rejection_reason, 500),
    },
  };
}

/** The status (e.g. `ONLINE`) of a WhatsApp sender, the main number unless told otherwise; null on any problem. Never throws. */
export async function getTwilioSenderStatus(config: TwilioConfig, number: string = config.from): Promise<string | null> {
  try {
    const result = await twilioRequest<{ senders?: { sender_id?: unknown; status?: unknown }[] }>(
      config,
      "GET",
      `${TWILIO_MESSAGING_BASE}/Channels/Senders?Channel=whatsapp&PageSize=50`
    );
    if (!result.ok) return null;
    const wanted = `whatsapp:${number}`;
    const sender = (result.data?.senders ?? []).find((s) => s?.sender_id === wanted);
    return cap(sender?.status, 50);
  } catch {
    return null;
  }
}
