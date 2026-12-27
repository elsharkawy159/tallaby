/**
 * Per-provider WhatsApp config (F-109f, docs/whatsapp.md). Backend only: the
 * Twilio credentials are secrets (CLAUDE.md rule 10). Never log a config; a
 * malformed value means "not configured", so nothing sends.
 */
import { getWhatsAppConfig, type WhatsAppConfig } from "./graph.server";
import type { WhatsAppProvider } from "./events.lib";

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  apiKeySid: string | null;
  apiKeySecret: string | null;
  /** The sender, E.164 with a leading `+`. */
  from: string;
  /**
   * The second sender, for cart reminders only (F-158): marketing messages must
   * not lower the rating of the number that confirms orders. Null until it is
   * registered, and then no reminder goes out.
   */
  reminderFrom: string | null;
  messagingServiceSid: string | null;
  /** The public origin (plus optional path) Twilio calls back, no trailing slash. */
  webhookBaseUrl: string;
  payloadSecret: string;
}

export type WhatsAppProviderConfigs = { meta: WhatsAppConfig | null; twilio: TwilioConfig | null };

export const TWILIO_WEBHOOK_PATHS = {
  inbound: "/api/webhooks/twilio/whatsapp",
  status: "/api/webhooks/twilio/whatsapp/status",
} as const;

const ACCOUNT_SID_RE = /^AC[0-9a-f]{32}$/;
const API_KEY_SID_RE = /^SK[0-9a-f]{32}$/;
const MESSAGING_SERVICE_SID_RE = /^MG[0-9a-f]{32}$/;
const FROM_RE = /^\+[1-9]\d{7,14}$/;
const MIN_SECRET = 32;

function webhookBase(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.search || url.hash || url.username || url.password) return null;
  if (value.includes("?") || value.includes("#")) return null;
  return `${url.origin}${url.pathname}`.replace(/\/+$/, "");
}

/** The reminder number; null when missing, malformed or the same as the main one. */
function reminderNumber(raw: string | undefined, main: string): string | null {
  const value = raw?.trim();
  return value && FROM_RE.test(value) && value !== main ? value : null;
}

/** The Twilio env, or null when any required value is missing or malformed. */
export function getTwilioConfig(env: NodeJS.ProcessEnv = process.env): TwilioConfig | null {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = env.TWILIO_AUTH_TOKEN?.trim();
  const apiKeySid = env.TWILIO_API_KEY_SID?.trim() || null;
  const apiKeySecret = env.TWILIO_API_KEY_SECRET?.trim() || null;
  const from = env.TWILIO_WHATSAPP_FROM?.trim();
  const messagingServiceSid = env.TWILIO_MESSAGING_SERVICE_SID?.trim() || null;
  const payloadSecret = env.WHATSAPP_PAYLOAD_SECRET?.trim();
  const webhookBaseUrl = webhookBase(env.TWILIO_WEBHOOK_BASE_URL);

  if (!accountSid || !ACCOUNT_SID_RE.test(accountSid)) return null;
  if (!authToken || authToken.length < MIN_SECRET) return null;
  // The API key pair is both or neither.
  if (Boolean(apiKeySid) !== Boolean(apiKeySecret)) return null;
  if (apiKeySid && !API_KEY_SID_RE.test(apiKeySid)) return null;
  if (apiKeySecret && apiKeySecret.length < MIN_SECRET) return null;
  if (!from || !FROM_RE.test(from)) return null;
  if (messagingServiceSid && !MESSAGING_SERVICE_SID_RE.test(messagingServiceSid)) return null;
  if (!webhookBaseUrl) return null;
  if (!payloadSecret || payloadSecret.length < MIN_SECRET) return null;
  return {
    accountSid,
    authToken,
    apiKeySid,
    apiKeySecret,
    from,
    reminderFrom: reminderNumber(env.TWILIO_WHATSAPP_REMINDER_FROM, from),
    messagingServiceSid,
    webhookBaseUrl,
    payloadSecret,
  };
}

export function getWhatsAppProviderConfigs(env: NodeJS.ProcessEnv = process.env): WhatsAppProviderConfigs {
  return { meta: getWhatsAppConfig(env), twilio: getTwilioConfig(env) };
}

export function isWhatsAppProviderConfigured(provider: WhatsAppProvider, env: NodeJS.ProcessEnv = process.env): boolean {
  return getWhatsAppProviderConfigs(env)[provider] !== null;
}

export function anyWhatsAppProviderConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const configs = getWhatsAppProviderConfigs(env);
  return configs.meta !== null || configs.twilio !== null;
}

/**
 * The status callback Twilio calls for one outbound message: `m` is
 * `whatsapp_messages.id`, `a` the send attempt (`attempts` after the claim),
 * so a late callback for an earlier attempt can't match a re-send.
 */
export function twilioStatusCallbackUrl(config: TwilioConfig, messageId: string, attempt: number): string {
  return `${config.webhookBaseUrl}${TWILIO_WEBHOOK_PATHS.status}?m=${encodeURIComponent(messageId)}&a=${encodeURIComponent(String(attempt))}`;
}
