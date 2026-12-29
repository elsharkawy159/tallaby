/** Display helpers of Admin › WhatsApp (F-109). Pure, used by the page and the client parts. */
import type { CartReminderChannel } from "@workspace/lib/cart-reminders";
import type { CartReminderSwitchError } from "@workspace/lib/cart-reminders/admin";
import { META_RATE_MAX_MICROS, WHATSAPP_PROVIDERS, type WhatsAppAdminSettings, type WhatsAppProvider } from "@workspace/lib/whatsapp/admin";

export const WHATSAPP_TABS = [
  { key: "settings", label: "Settings" },
  { key: "connection", label: "Connection" },
  { key: "templates", label: "Templates" },
  { key: "usage", label: "Usage" },
  { key: "sellers", label: "Messages to sellers" },
  { key: "failed", label: "Failed messages" },
  { key: "reminders", label: "Cart reminders" },
] as const;

export type WhatsAppTab = (typeof WHATSAPP_TABS)[number]["key"];

export function parseTab(value: unknown): WhatsAppTab {
  return WHATSAPP_TABS.some((t) => t.key === value) ? (value as WhatsAppTab) : "settings";
}

export const EVENT_LABELS: Record<string, string> = {
  order_placed: "Order placed",
  order_confirmed: "Order confirmed",
  order_shipped: "Order shipped",
  order_out_for_delivery: "Out for delivery",
  order_delivered: "Order delivered",
  order_cancelled: "Order cancelled",
  seller_store_offline: "Store offline (to seller)",
  cart_reminder: "Cart reminder",
  reply: "Reply",
};

export const RATE_LABELS: Record<string, string> = {
  utility: "Utility",
  authentication: "Authentication",
  marketing: "Marketing",
  service: "Service",
};

export const BACKEND_ERROR_MESSAGES: Record<"not_configured" | "not_ready" | "failed" | "timeout", string> = {
  not_configured: "Not configured: the backend has no WhatsApp env yet, or this app has no BACKEND_API_URL or INTERNAL_API_SECRET.",
  not_ready: "The backend isn't ready for WhatsApp yet (its endpoint is missing). Deploy the backend first.",
  failed: "The backend returned an error. Check its logs.",
  timeout: "The backend took too long to answer. Try again.",
};

/** The two cart reminder apps (F-158). */
export const REMINDER_LABELS: Record<CartReminderChannel, string> = { whatsapp: "Cart reminders on WhatsApp", email: "Cart reminders by email" };

export const REMINDER_ERROR_MESSAGES: Record<CartReminderSwitchError, string> = {
  not_admin: "You don't have permission to do this.",
  not_ready: "Database migration 0221 not applied.",
  whatsapp_off: "Turn WhatsApp on first, with Twilio as the provider.",
  backend: "The backend didn't say whether the reminder number is set. Try again.",
  no_reminder_number: "Set TWILIO_WHATSAPP_REMINDER_FROM on the backend first: reminders need their own number.",
  template_not_approved: "The tallaby_cart_reminder template isn't approved yet. Submit and sync it in Templates.",
};

export const PROVIDER_LABELS: Record<WhatsAppProvider, string> = { meta: "Meta (Cloud API)", twilio: "Twilio" };

/** The `?provider=` filter of the Usage tab; anything else means every provider. */
export function parseProviderFilter(value: unknown): WhatsAppProvider | null {
  return WHATSAPP_PROVIDERS.find((p) => p === value) ?? null;
}

export function templateSummaryText(
  kind: "submit" | "sync",
  summary: Record<string, number>,
  provider?: WhatsAppProvider,
): string {
  const parts = Object.entries(summary).map(([key, n]) => `${n} ${key}`);
  const head = kind === "submit" ? (provider === "twilio" ? "Sent to Twilio" : "Sent to Meta") : "Statuses synced";
  return parts.length ? `${head}: ${parts.join(", ")}` : head;
}

/** A price per message as the admin types it: 3600 → "0.0036". Exact, unlike the rounded usage totals. */
export function microsToUsd(micros: number): string {
  const fraction = String(micros % 1_000_000).padStart(6, "0").replace(/0+$/, "");
  return `${Math.floor(micros / 1_000_000)}${fraction && `.${fraction}`}`;
}

/** "0.0036" → 3600, the stored millionths of a dollar. Null when it isn't a price from $0 to $1. */
export function usdToMicros(text: string): number | null {
  const match = /^(\d{0,2})(?:\.(\d{0,6}))?$/.exec(text.trim());
  if (!match || !(match[1] || match[2])) return null;
  const micros = Number(match[1] || 0) * 1_000_000 + Number((match[2] ?? "").padEnd(6, "0"));
  return micros <= META_RATE_MAX_MICROS ? micros : null;
}

const names = (events: readonly string[]) => events.map((event) => EVENT_LABELS[event] ?? event).join(", ");

/** What a save changes for shoppers and sellers, in plain words. Empty when it only changes our own cost figures. */
export function settingsImpact(before: WhatsAppAdminSettings, after: WhatsAppAdminSettings): string[] {
  const lines: string[] = [];
  if (after.enabled !== before.enabled) {
    lines.push(
      after.enabled
        ? "WhatsApp turns on: shoppers of every store that uses it start getting messages about their orders, and Tallaby pays for each one."
        : "WhatsApp turns off: no shopper and no seller gets a WhatsApp message from any store.",
    );
  }
  if (after.provider !== before.provider) {
    lines.push(
      `New messages of every store go through ${PROVIDER_LABELS[after.provider]} instead of ${PROVIDER_LABELS[before.provider]}. Messages already waiting keep theirs.`,
    );
  }
  if (after.storesDefaultOn !== before.storesDefaultOn) {
    lines.push(`WhatsApp turns ${after.storesDefaultOn ? "on" : "off"} for every store whose seller never changed it.`);
  }
  const added = after.eventsEnabled.filter((event) => !before.eventsEnabled.includes(event));
  const removed = before.eventsEnabled.filter((event) => !after.eventsEnabled.includes(event));
  if (added.length) lines.push(`Stores can now send: ${names(added)}.`);
  if (removed.length) lines.push(`No store sends these any more: ${names(removed)}.`);
  return lines;
}
