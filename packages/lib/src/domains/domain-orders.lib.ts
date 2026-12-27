/**
 * The decisions of the domain order state machine (F-133d, plan §4.2), kept
 * pure so they are tested without a database or name.com.
 *
 *   charged ─▶ registering ─▶ registered ─▶ connecting ─▶ connected
 *                  │                           └─▶ connect_failed (retried)
 *                  ├─▶ failed ─▶ refunded      (name.com clearly refused)
 *                  └─▶ unknown ─▶ registered | failed ─▶ refunded   (reconciled later)
 *
 * The one rule that protects money: refund ONLY when name.com clearly said no,
 * or when, after the idempotency window, name.com has no such domain and no
 * successful order for it. A timeout is never a refusal.
 */

export const DOMAIN_ORDER_STATUSES = [
  "charged",
  "registering",
  "unknown",
  "registered",
  "connecting",
  "connected",
  "connect_failed",
  "failed",
  "refunded",
] as const;
export type DomainOrderStatus = (typeof DOMAIN_ORDER_STATUSES)[number];

/** Statuses the cron still moves. */
export const OPEN_DOMAIN_ORDER_STATUSES = ["charged", "registering", "unknown", "registered", "connecting", "connect_failed"] as const;

/** Statuses where the seller has paid and owns (or will own) the domain. */
export const PAID_DOMAIN_ORDER_STATUSES = ["registered", "connecting", "connected", "connect_failed"] as const;

export function isOpenDomainOrderStatus(status: string): boolean {
  return (OPEN_DOMAIN_ORDER_STATUSES as readonly string[]).includes(status);
}

/** name.com keeps an idempotent reply for about an hour; we stop replaying a little before. */
export const IDEMPOTENCY_WINDOW_MS = 55 * 60_000;

/** A registration call in flight is given this long before the cron treats it as unclear. */
export const REGISTERING_LEASE_MS = 5 * 60_000;

/** Unclear orders older than this alert Admin (once per order). */
export const STUCK_ALERT_MS = 60 * 60_000;

/** Our name.com credit must cover the cost plus this buffer (USD cents) before we charge a seller. */
export const REGISTRAR_CREDIT_BUFFER_CENTS = 5_000;

/** Registrations one seller may start in 30 days (abuse guard). */
export const MAX_REGISTRATIONS_PER_30_DAYS = 3;

/** When to look at an order again after its `attempts`-th try: 2, 4, 8 … minutes, at most an hour. */
export function nextAttemptDelayMs(attempts: number): number {
  const minutes = Math.min(60, 2 ** Math.max(1, Math.min(attempts, 6)));
  return minutes * 60_000;
}

/** A finished order leaves the seller's page after the 15 days the owner has to confirm their email. */
export const FINISHED_ORDER_SHOWN_MS = 15 * 86_400_000;

/** Whether the Domain page still shows an order: always while it is open, for 15 days once it is finished. */
export function isOrderShown(status: string, createdAt: string, now: Date): boolean {
  return isOpenDomainOrderStatus(status) || now.getTime() - new Date(createdAt).getTime() < FINISHED_ORDER_SHOWN_MS;
}

export type ReconcileFacts = {
  /** When the order was charged. */
  createdAt: Date;
  now: Date;
  /** name.com has the domain on our account (GET /domains/{d} answered 200). */
  domainOnAccount: boolean | null;
  /** A successful registration order for the domain exists at name.com. */
  successfulOrder: boolean | null;
};

/**
 * What to do with an unclear order:
 *   "replay"     - still inside the idempotency window: send the same request again
 *   "registered" - name.com has it: record it
 *   "refund"     - past the window, name.com has neither the domain nor an order
 *   "wait"       - we couldn't find out (name.com unreachable): try later
 */
export function reconcileDecision(facts: ReconcileFacts): "replay" | "registered" | "refund" | "wait" {
  if (facts.now.getTime() - facts.createdAt.getTime() < IDEMPOTENCY_WINDOW_MS) return "replay";
  if (facts.domainOnAccount === true || facts.successfulOrder === true) return "registered";
  if (facts.domainOnAccount === false && facts.successfulOrder === false) return "refund";
  return "wait";
}

/** Error codes shown to the seller as a plain reason (the bell and the order card). */
export type DomainFailureReason = "taken" | "price_changed" | "unavailable" | "legal" | "other";

export function failureReason(code: string | null | undefined): DomainFailureReason {
  switch (code) {
    case "unavailable":
    case "not_registered":
      return "taken";
    case "price_changed":
      return "price_changed";
    case "legal":
      return "legal";
    case "invalid":
      return "unavailable";
    default:
      return "other";
  }
}
