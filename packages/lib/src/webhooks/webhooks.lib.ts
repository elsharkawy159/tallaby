/**
 * Store webhooks (ROADMAP.md F-17c, design
 * docs/superpowers/specs/2026-12-03-public-api-design.md; tables and triggers
 * in 0198): events, limits, the retry schedule and the shapes the dashboard
 * and the REST API show. Pure; storage in webhooks.server.ts.
 */
import { z } from "zod";

export const WEBHOOK_EVENTS = ["order.created", "order.updated", "product.created", "product.updated", "product.deleted"] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/** Sent by "Send a test". */
export const WEBHOOK_TEST_EVENT = "webhook.test";
export type WebhookDeliveryType = WebhookEvent | typeof WEBHOOK_TEST_EVENT;

export const MAX_WEBHOOKS_PER_STORE = 5;
export const WEBHOOK_URL_MAX = 2000;
export const WEBHOOK_TIMEOUT_MS = 10_000;
export const WEBHOOK_RESPONSE_MAX_BYTES = 1024;
/**
 * Waiting deliveries per webhook, orders and products counted apart. Over it new
 * events of that kind aren't queued (the trigger in 0198 has the same number);
 * the receiver catches up with `updatedSince`.
 */
export const WEBHOOK_MAX_WAITING = 2000;
export const WEBHOOK_RETENTION_DAYS = 30;
/** This long with only failures, and the webhook is turned off. */
export const WEBHOOK_AUTO_OFF_DAYS = 3;
export const WEBHOOK_TESTS_PER_MINUTE = 5;

const MINUTE = 60;
const HOUR = 60 * MINUTE;
/** Seconds to wait after the 1st, 2nd, … failed attempt; after the last one it fails for good. */
export const WEBHOOK_RETRY_SECONDS = [MINUTE, 5 * MINUTE, 30 * MINUTE, 2 * HOUR, 12 * HOUR, 24 * HOUR] as const;
export const WEBHOOK_MAX_ATTEMPTS = WEBHOOK_RETRY_SECONDS.length + 1;

/** Seconds until the next try after `attempts` tries, or null when there are none left. */
export function webhookRetryDelay(attempts: number): number | null {
  return WEBHOOK_RETRY_SECONDS[Math.max(1, attempts) - 1] ?? null;
}

/** Whether a webhook that has failed since `failingSince` is turned off now. */
export function shouldTurnOff(failingSince: Date | string | null, now: Date): boolean {
  if (!failingSince) return false;
  return now.getTime() - new Date(failingSince).getTime() >= WEBHOOK_AUTO_OFF_DAYS * 24 * HOUR * 1000;
}

export const createWebhookSchema = z
  .object({
    /** https only, port 443, a public address. */
    url: z.string().trim().min(1).max(WEBHOOK_URL_MAX),
    events: z
      .array(z.enum(WEBHOOK_EVENTS))
      .min(1)
      .max(20)
      .transform((events): WebhookEvent[] => WEBHOOK_EVENTS.filter((event) => events.includes(event))),
    /** Send the customer's name, phone and address with orders. */
    includeCustomer: z.boolean().default(false),
  })
  .strict();

export type CreateWebhookInput = z.input<typeof createWebhookSchema>;

export const WEBHOOK_DISABLED_REASONS = ["seller", "failures", "key_stopped"] as const;
export type WebhookDisabledReason = (typeof WEBHOOK_DISABLED_REASONS)[number];

export type WebhookSummary = {
  id: string;
  url: string;
  events: WebhookEvent[];
  includeCustomer: boolean;
  enabled: boolean;
  /** Why it is off: the seller did it, 3 days of only failures, or the API key that made it was stopped. */
  disabledReason: WebhookDisabledReason | null;
  disabledAt: string | null;
  /** First failure since the last success; null while it works. */
  failingSince: string | null;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  /** HTTP status of the last answer. */
  lastStatus: number | null;
  lastError: WebhookSendErrorCode | null;
  createdAt: string;
};

export const WEBHOOK_DELIVERY_STATUSES = ["pending", "sending", "delivered", "failed", "skipped"] as const;
export type WebhookDeliveryStatus = (typeof WEBHOOK_DELIVERY_STATUSES)[number];

export type WebhookDelivery = {
  /** The same on every retry: the receiver's key against handling an event twice. */
  id: string;
  type: WebhookDeliveryType;
  /** The order or product it is about. */
  resourceId: string | null;
  status: WebhookDeliveryStatus;
  attempts: number;
  /** Only while a retry is waiting. */
  nextAttemptAt: string | null;
  lastAttemptAt: string | null;
  deliveredAt: string | null;
  responseStatus: number | null;
  /** First 1 KB of the last answer: text from the receiver, show it as plain text. */
  responseBody: string | null;
  error: string | null;
  durationMs: number | null;
  createdAt: string;
};

/** Why an address is refused when a webhook is saved. */
export const WEBHOOK_URL_PROBLEMS = ["invalid", "https_only", "port", "credentials", "private_address", "not_found"] as const;
export type WebhookUrlProblem = (typeof WEBHOOK_URL_PROBLEMS)[number];

/** Why a send failed. `http_error` = an answer that wasn't 2xx (see the status). */
export const WEBHOOK_SEND_ERRORS = [
  ...WEBHOOK_URL_PROBLEMS,
  "timeout",
  "connection_failed",
  "certificate",
  "redirect",
  "http_error",
] as const;
export type WebhookSendErrorCode = (typeof WEBHOOK_SEND_ERRORS)[number];

/** The JSON body of every webhook request. */
export type WebhookPayload = {
  id: string;
  type: WebhookDeliveryType;
  createdAt: string;
  storeId: string;
  data: Record<string, unknown>;
};
