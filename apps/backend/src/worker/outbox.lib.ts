import type { OutboxKind } from "@workspace/db/outbox";

/** How often and how long each kind of follow-up work is tried (docs/plans/redis-bullmq.md §7.4). */
export type JobPolicy = {
  /** The BullMQ queue it goes through: `messages` sends through Resend and keeps to its rate; `fulfillment` is the rest. */
  queue: "messages" | "fulfillment";
  maxAttempts: number;
  /** First wait after a failure; it doubles every time, up to an hour. */
  firstDelaySeconds: number;
  timeoutSeconds: number;
};

export const JOB_POLICIES: Record<OutboxKind, JobPolicy> = {
  "order-confirmation-email": { queue: "messages", maxAttempts: 8, firstDelaySeconds: 30, timeoutSeconds: 20 },
  "seller-order-email": { queue: "messages", maxAttempts: 5, firstDelaySeconds: 30, timeoutSeconds: 30 },
  "order-status-email": { queue: "messages", maxAttempts: 6, firstDelaySeconds: 30, timeoutSeconds: 30 },
  "refund-email": { queue: "messages", maxAttempts: 6, firstDelaySeconds: 30, timeoutSeconds: 20 },
  "order-whatsapp": { queue: "fulfillment", maxAttempts: 5, firstDelaySeconds: 15, timeoutSeconds: 10 },
  "digital-delivery": { queue: "fulfillment", maxAttempts: 8, firstDelaySeconds: 10, timeoutSeconds: 30 },
  "digital-delivery-email": { queue: "messages", maxAttempts: 8, firstDelaySeconds: 30, timeoutSeconds: 20 },
  // Trying again is Bosta's own sweep (runBostaRetrySweep), which knows what is safe; this only survives a crash.
  "bosta-auto-ship": { queue: "fulfillment", maxAttempts: 3, firstDelaySeconds: 60, timeoutSeconds: 45 },
};

export const isOutboxKind = (kind: string): kind is OutboxKind => Object.hasOwn(JOB_POLICIES, kind);

const MAX_DELAY_SECONDS = 60 * 60;

/** 30 s, 1 min, 2 min… up to an hour, each cut by up to half at random so failures don't return together. */
export function retryDelaySeconds(policy: JobPolicy, attempts: number, random = Math.random()): number {
  const full = Math.min(MAX_DELAY_SECONDS, policy.firstDelaySeconds * 2 ** Math.max(0, attempts - 1));
  return Math.round(full * (1 - random / 2));
}

/** Longer than any handler may run, so a row is only taken back from a dead process. */
export const RUN_LEASE_SECONDS = 120;

/** How far an order has come; the rest (cancelled, returned, refunded) has ended. */
const PROGRESS: Record<string, number> = {
  pending: 0, payment_processing: 0, confirmed: 1, shipping_soon: 2, shipped: 3, out_for_delivery: 4, delivered: 5, refund_requested: 5,
};
/** An event's message is old news once the order has reached this step. Not listed = only once it has ended. */
const OLD_NEWS_AT: Record<string, number> = { confirmed: 3, shipped: 5, out_for_delivery: 5 };

/**
 * A message sent late (a long outage, Admin's Retry) must still be true: no
 * "on its way" after "delivered", no confirmation of a cancelled order.
 */
export function isOldNews(event: string, orderStatus: string | null): boolean {
  const name = event.replace(/^order_/, "");
  if (name === "cancelled") return orderStatus !== "cancelled";
  const step = PROGRESS[orderStatus ?? "pending"];
  return step === undefined || step >= (OLD_NEWS_AT[name] ?? Infinity);
}

/** Trying again can't help: bad payload, or a row that doesn't match its order. */
export class PermanentJobError extends Error {}

const EMAIL = /[^\s<>"'(),;:]+@[^\s<>"'(),;:]+/g;
const PHONE = /\+?\d[\d\s-]{8,}\d/g;

/** A short error for the row, with no address or phone in it. */
export function jobErrorText(error: unknown): string {
  const text = error instanceof Error ? error.message || error.name : String(error);
  // A Drizzle error holds the statement and its values.
  const safe = text.startsWith("Failed query") ? "database error" : text;
  return safe.replace(EMAIL, "[email]").replace(PHONE, "[number]").replace(/\s+/g, " ").trim().slice(0, 300) || "unknown error";
}
