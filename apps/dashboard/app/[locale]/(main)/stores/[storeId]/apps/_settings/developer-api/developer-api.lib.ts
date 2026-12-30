import { MAX_API_KEYS_PER_STORE, type ApiKeySummary } from "@workspace/lib/agents/api-keys";
import { WEBHOOK_SEND_ERRORS, WEBHOOK_TIMEOUT_MS, type WebhookDeliveryStatus, type WebhookEvent, type WebhookSummary } from "@workspace/lib/webhooks";
import type { BadgeTone } from "@/components/seller-ui";
import type { KeyExpiryDays } from "./developer-api.dto";

/** Pure helpers for Store › Apps › API and webhooks (ROADMAP.md F-17d). */

/** The public API's address, as in its OpenAPI file (apps/backend/src/rest/openapi.ts). */
export const API_BASE_URL = "https://api.tallaby.com/v1";

const DAY_MS = 24 * 60 * 60 * 1000;

export function keyExpiresAt(days: KeyExpiryDays, now: Date): string | null {
  return days === null ? null : new Date(now.getTime() + days * DAY_MS).toISOString();
}

/** Expired keys don't count (the server counts the same way). */
export function keyLimitReached(keys: readonly Pick<ApiKeySummary, "expired">[]): boolean {
  return keys.filter((key) => !key.expired).length >= MAX_API_KEYS_PER_STORE;
}

/** `store.read` → `store_read`: next-intl reads a dot as nesting. */
export const messageKey = (value: string) => value.replaceAll(".", "_");

/** Customer details travel only with orders. */
export const hasOrderEvent = (events: readonly WebhookEvent[]) => events.some((event) => event.startsWith("order."));

/** The address problems a browser can see. The server checks again, DNS and private addresses included. */
export function quickUrlProblem(value: string): "invalid" | "https_only" | null {
  const url = value.trim();
  if (!URL.canParse(url)) return "invalid";
  return new URL(url).protocol === "https:" ? null : "https_only";
}

export type WebhookState = "waiting" | "working" | "failing" | "off" | "turnedOff";

/** `waiting`: on, and nothing was sent yet. `turnedOff`: we did it, after days of only failures. */
export function webhookState(webhook: Pick<WebhookSummary, "enabled" | "disabledReason" | "failingSince" | "lastAttemptAt">): WebhookState {
  if (!webhook.enabled) return webhook.disabledReason === "failures" ? "turnedOff" : "off";
  if (webhook.failingSince) return "failing";
  return webhook.lastAttemptAt ? "working" : "waiting";
}

export const WEBHOOK_STATE_TONES: Record<WebhookState, BadgeTone> = {
  waiting: "info",
  working: "success",
  failing: "warning",
  off: "muted",
  turnedOff: "danger",
};

export const DELIVERY_TONES: Record<WebhookDeliveryStatus, BadgeTone> = {
  pending: "warning",
  sending: "info",
  delivered: "success",
  failed: "danger",
  skipped: "muted",
};

const KNOWN_ERRORS = new Set<string>([...WEBHOOK_SEND_ERRORS, "webhook_off", "plan_required"]);

/** The `developerApi.sendErrors` key for a stored error; null when there is nothing to explain. */
export function sendErrorKey(error: string | null): string | null {
  if (!error) return null;
  return KNOWN_ERRORS.has(error) ? error : "other";
}

/** What the `developerApi.sendErrors` strings can name. */
export const sendErrorValues = (status: number | null) => ({ status: String(status ?? ""), seconds: WEBHOOK_TIMEOUT_MS / 1000 });
