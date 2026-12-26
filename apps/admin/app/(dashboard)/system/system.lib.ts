import type { OutboxHealth } from "@workspace/db/outbox";
import type { PillTone } from "@/components/admin-ui/status";

/** Plain names for the kinds of follow-up work; an unknown one shows as it is. */
export const JOB_LABELS: Record<string, string> = {
  "order-confirmation-email": "Order confirmation email",
  "seller-order-email": "New order email to the seller",
  "order-status-email": "Order status email",
  "refund-email": "Refund email",
  "order-whatsapp": "WhatsApp message",
  "digital-delivery": "Download links",
  "digital-delivery-email": "Download links email",
  "bosta-auto-ship": "Ship with Bosta",
};

/** Work waits a few seconds; this long means nobody is doing it. The uptime check uses the same line. */
export const STUCK_SECONDS = 600;

export type JobsState = { tone: PillTone; title: string; detail: string };

export function jobsState(health: OutboxHealth): JobsState {
  if (!health.available) {
    return {
      tone: "neutral",
      title: "Not set up yet",
      detail: "Migration 0219 isn't applied on this database. Emails and messages are sent right after each order, as before.",
    };
  }
  if (health.oldestDueSeconds > STUCK_SECONDS) {
    return {
      tone: "danger",
      title: "Stuck",
      detail: `Work has been waiting for ${Math.round(health.oldestDueSeconds / 60)} minutes. Check that the worker (or the backend) is running.`,
    };
  }
  if (health.failed > 0) return { tone: "warning", title: "Running, with failed work", detail: "Read the errors below." };
  if (!health.on) {
    return { tone: "neutral", title: "Off", detail: "Emails and messages are sent right after each order, once. Nothing is tried again." };
  }
  return { tone: "success", title: "Running well", detail: "Nothing is stuck and nothing has failed." };
}
