/**
 * WhatsApp order messages: the pure rules the enqueue, dispatch and webhook
 * steps share (docs/whatsapp.md §2, §4). Pure, no I/O.
 *
 * - the language saved at checkout: `orders.metadata.whatsapp.locale`
 * - the message locale, the total in the order currency, the carrier label
 * - the order details of the confirmation template (items, amounts, address)
 * - the send gates (§4 Gates), as one function returning the first that fails
 * - the opt-out rule (global per phone, until the shopper replies START)
 * - the short free-form replies sent after a button tap or STOP
 */
import { WHATSAPP_STATUS_EVENTS, isWhatsAppEvent, isWhatsAppLocale, type WhatsAppEvent, type WhatsAppLocale, type WhatsAppProvider } from "./events.lib";
import { PARAM_MAX_LENGTH, sanitizeTemplateParam, type TemplateParams } from "./templates.lib";

// ── Locale ───────────────────────────────────────────────────────────────

/** `orders.metadata.whatsapp.locale`, written by checkout; null when missing or unknown. */
export function readWhatsAppOrderLocale(metadata: unknown): WhatsAppLocale | null {
  const locale = (metadata as { whatsapp?: { locale?: unknown } | null } | null | undefined)?.whatsapp?.locale;
  return isWhatsAppLocale(locale) ? locale : null;
}

/** The shopper's checkout locale, else the store's default language, else Arabic. */
export function resolveWhatsAppLocale(orderLocale: unknown, storeDefaultLocale: unknown): WhatsAppLocale {
  if (isWhatsAppLocale(orderLocale)) return orderLocale;
  if (isWhatsAppLocale(storeDefaultLocale)) return storeDefaultLocale;
  return "ar";
}

// ── Template values ──────────────────────────────────────────────────────

/** The order total in its currency, the way order emails write it (`ar-EG` / `en-EG`, up to 2 decimals). */
export function formatWhatsAppTotal(
  amount: string | number | null | undefined,
  currency: string | null | undefined,
  locale: WhatsAppLocale
): string {
  const value = Number(amount ?? 0);
  const code = typeof currency === "string" && /^[A-Z]{3}$/.test(currency) ? currency : "EGP";
  try {
    return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(value) ? value : 0);
  } catch {
    return `${code} ${Number.isFinite(value) ? value : 0}`;
  }
}

// ── Order details (`tallaby_order_placed`, owner 2026-12-02) ─────────────

export interface WhatsAppOrderLine {
  productName: string | null;
  variantName: string | null;
  quantity: number | null;
}

/** One line of text: newlines, tabs and runs of spaces become one space (Meta rejects them in a parameter). */
function flat(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function moreItems(n: number, locale: WhatsAppLocale): string {
  if (locale === "en") return ` … and ${n} more`;
  return n === 1 ? " … ومنتج آخر" : ` … و${n} منتجات أخرى`;
}

/**
 * The order's lines as ONE parameter line (`name - variant ×qty`, joined with
 * `، ` / `, `). Over `max`, it stops at a whole item and adds "… and {n} more";
 * a single item longer than `max` is shortened. Never empty (`-`).
 */
export function formatWhatsAppItems(
  lines: readonly WhatsAppOrderLine[],
  locale: WhatsAppLocale,
  max: number = PARAM_MAX_LENGTH.items
): string {
  const items = lines.map((line) => {
    const name = flat(line.productName) || "-";
    const variant = flat(line.variantName);
    const qty = Number.isFinite(line.quantity) && (line.quantity as number) > 0 ? Math.trunc(line.quantity as number) : 1;
    return `${name}${variant ? ` - ${variant}` : ""} ×${qty}`;
  });
  if (items.length === 0) return "-";
  const sep = locale === "ar" ? "، " : ", ";
  const all = items.join(sep);
  if (all.length <= max) return all;
  for (let k = items.length - 1; k >= 1; k--) {
    const text = items.slice(0, k).join(sep) + moreItems(items.length - k, locale);
    if (text.length <= max) return text;
  }
  // Not even the first item fits whole: shorten it.
  const suffix = items.length > 1 ? moreItems(items.length - 1, locale) : "";
  const room = Math.max(1, max - suffix.length - 1);
  return `${items[0]!.slice(0, room).trimEnd()}…${suffix}`;
}

/** The shipping address as ONE line, parts joined with `، ` / `, `, capped; `-` when there is none. */
export function formatWhatsAppAddress(
  parts: readonly (string | null | undefined)[],
  locale: WhatsAppLocale
): string {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const part of parts) {
    const text = flat(part);
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    clean.push(text);
  }
  return sanitizeTemplateParam("address", clean.join(locale === "ar" ? "، " : ", "));
}

export interface WhatsAppOrderDetailsSource {
  subtotal: string | number | null | undefined;
  shippingCost: string | number | null | undefined;
  discountAmount: string | number | null | undefined;
  currency: string | null | undefined;
  /** Only the store's own lines of this order. */
  lines: readonly WhatsAppOrderLine[];
  /** Address line 1, line 2, city, state, in that order. */
  addressParts: readonly (string | null | undefined)[];
}

/** The order-details parameters of `tallaby_order_placed`, each one line, capped, never empty. */
export function whatsAppOrderDetailsParams(
  source: WhatsAppOrderDetailsSource,
  locale: WhatsAppLocale
): Required<Pick<TemplateParams, "items" | "subtotal" | "shipping" | "discount" | "address">> {
  const discount = Number(source.discountAmount ?? 0);
  return {
    items: formatWhatsAppItems(source.lines, locale),
    subtotal: sanitizeTemplateParam("subtotal", formatWhatsAppTotal(source.subtotal, source.currency, locale)),
    shipping: sanitizeTemplateParam("shipping", formatWhatsAppTotal(source.shippingCost, source.currency, locale)),
    // Always shown: 0 in the currency when there is no discount.
    discount: sanitizeTemplateParam(
      "discount",
      formatWhatsAppTotal(Number.isFinite(discount) && discount > 0 ? discount : 0, source.currency, locale)
    ),
    address: formatWhatsAppAddress(source.addressParts, locale),
  };
}

const CARRIER_LABELS: Record<string, string> = { bosta: "Bosta" };

/** The shipment's carrier for the shipped template; the seller's own delivery reads "the store". */
export function whatsAppCarrierLabel(carrier: string | null | undefined, locale: WhatsAppLocale): string {
  const key = (carrier ?? "").trim().toLowerCase();
  if (!key || key === "seller") return locale === "ar" ? "المتجر" : "The store";
  return CARRIER_LABELS[key] ?? carrier!.trim();
}

// ── Gates ────────────────────────────────────────────────────────────────

export interface WhatsAppGlobalSettings {
  enabled: boolean;
  storesDefaultOn: boolean;
  eventsEnabled: readonly string[];
  metaRateMicros: Readonly<Record<string, number>>;
  sellerPriceUsdCents: number;
  /** The sender used for new messages (F-109f). */
  provider: WhatsAppProvider;
  /** What Twilio charges per message on top of Meta's rate, in millionths of a USD. */
  twilioFeeMicros: number;
}

export const DEFAULT_TWILIO_FEE_MICROS = 5000;

/** The order confirmation template says "your order was received": stale once the order moved past `pending`. */
export function isStaleConfirmation(templateName: string | null, orderStatus: string | null | undefined): boolean {
  return templateName === "tallaby_order_placed" && orderStatus !== "pending";
}

export interface StoreWhatsAppRow {
  enabled: boolean;
  events: readonly string[];
}

/**
 * What a store sends (F-127). On/off and the free confirmation come from its
 * own row, else the admin default with the confirmation on. The status events
 * come only from the paid pack, never from the row.
 */
export function effectiveStoreWhatsApp(
  row: StoreWhatsAppRow | null | undefined,
  settings: Pick<WhatsAppGlobalSettings, "storesDefaultOn">,
  statusPack: boolean
): StoreWhatsAppRow & { events: WhatsAppEvent[] } {
  const confirmation = row ? row.events.includes("order_placed") : true;
  return {
    enabled: row ? row.enabled : settings.storesDefaultOn,
    events: [...(confirmation ? (["order_placed"] as const) : []), ...(statusPack ? WHATSAPP_STATUS_EVENTS : [])].filter(isWhatsAppEvent),
  };
}

export interface WhatsAppContactState {
  optedInAt: string | null;
  optedOutAt: string | null;
}

/**
 * Whether the phone is opted out. Opt-out is global, and a new order never
 * lifts it (messages are on by default, F-127): only the shopper replying
 * START does (`opted_in_at` after `opted_out_at`).
 */
export function isWhatsAppOptedOut(contact: WhatsAppContactState | null | undefined): boolean {
  if (!contact?.optedOutAt) return false;
  const out = Date.parse(contact.optedOutAt);
  if (Number.isNaN(out)) return false;
  const back = contact.optedInAt ? Date.parse(contact.optedInAt) : NaN;
  return !(back > out);
}

export type WhatsAppSkipReason =
  | "not_configured"
  | "disabled"
  | "event_disabled"
  | "order_not_found"
  | "no_store"
  | "test_order"
  | "awaiting_payment"
  | "store_disabled"
  | "store_event_disabled"
  | "muted"
  | "insufficient_balance"
  | "invalid_phone"
  | "opted_out"
  | "by_customer"
  | "provider_not_configured"
  | "order_moved_on"
  | "pickup_order";

export interface WhatsAppGateInput {
  configured: boolean;
  settings: WhatsAppGlobalSettings | null;
  event: WhatsAppEvent;
  order: { storeId: string | null; isTest: boolean; status: string | null; pickup?: boolean } | null;
  store: StoreWhatsAppRow | null;
  /** The seller stopped messages to this customer (0202). */
  muted: boolean;
  phone: string | null;
  contact: WhatsAppContactState | null;
  /** The shopper confirmed or cancelled by button: they get a free reply instead (§2). */
  byCustomerButton?: boolean;
}

/** The first gate (docs/whatsapp.md §4) that fails, or null when the message may be queued. */
export function whatsAppGateFailure(input: WhatsAppGateInput): WhatsAppSkipReason | null {
  if (!input.configured) return "not_configured";
  if (!input.settings?.enabled) return "disabled";
  if (!input.settings.eventsEnabled.includes(input.event)) return "event_disabled";
  if (input.byCustomerButton && (input.event === "order_confirmed" || input.event === "order_cancelled")) return "by_customer";
  if (!input.order) return "order_not_found";
  if (!input.order.storeId) return "no_store";
  if (input.order.isTest) return "test_order";
  // A pickup order (0232, F-194) never ships: only "order received" and "cancelled" are true for it.
  if (input.order.pickup && input.event !== "order_placed" && input.event !== "order_cancelled") return "pickup_order";
  if (input.event === "order_placed" && input.order.status === "payment_processing") return "awaiting_payment";
  if (!input.store?.enabled) return "store_disabled";
  if (!input.store.events.includes(input.event)) return "store_event_disabled";
  if (input.muted) return "muted";
  if (!input.phone) return "invalid_phone";
  if (isWhatsAppOptedOut(input.contact)) return "opted_out";
  return null;
}

// ── Replies (free-form, inside the 24 h window a tap opens) ──────────────

export type WhatsAppReplyKind =
  | "confirmed"
  | "cancelled"
  | "already_confirmed"
  | "already_cancelled"
  | "deposit_due"
  | "refused"
  | "opted_out"
  | "opted_in"
  | "reminders_off"
  | "reminders_on";

function oneLine(value: string | null | undefined, max: number): string {
  const clean = (value ?? "").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** The reply text for an outcome, in the message's language. */
export function whatsAppReplyText(
  kind: WhatsAppReplyKind,
  locale: WhatsAppLocale,
  vars: { orderNumber?: string | null; storeName?: string | null } = {}
): string {
  const n = oneLine(vars.orderNumber, 30) || "-";
  const store = oneLine(vars.storeName, 60) || (locale === "ar" ? "المتجر" : "the store");
  if (locale === "ar") {
    switch (kind) {
      case "confirmed":
        return `تم تأكيد طلبك رقم ${n} من متجر ${store}. سيبدأ المتجر في تجهيزه، وسنرسل لك رسالة عند شحنه.`;
      case "cancelled":
        return `تم إلغاء طلبك رقم ${n} من متجر ${store}.`;
      case "already_confirmed":
        return `طلبك رقم ${n} من متجر ${store} مؤكد بالفعل.`;
      case "already_cancelled":
        return `طلبك رقم ${n} من متجر ${store} ملغي بالفعل.`;
      case "deposit_due":
        return `شكرًا لك. سيُؤكَّد طلبك رقم ${n} من متجر ${store} بعد أن يستلم المتجر العربون.`;
      case "refused":
        return `لا يمكن تغيير طلبك رقم ${n} من هنا الآن، لأن حالته تغيّرت. من فضلك تواصل مع متجر ${store} مباشرة.`;
      case "opted_out":
        return "تم إيقاف رسائل طلبي على هذا الرقم. لن نرسل لك رسائل الطلبات بعد الآن. لتفعيلها مرة أخرى أرسل: تفعيل";
      case "opted_in":
        return "تم تفعيل رسائل الطلبات على هذا الرقم. لإيقافها أرسل: إيقاف";
      case "reminders_off":
        return "تم إيقاف رسائل التذكير على هذا الرقم. ستصلك رسائل طلباتك كالمعتاد. لتفعيل التذكير مرة أخرى أرسل: تفعيل";
      case "reminders_on":
        return "تم تفعيل رسائل التذكير على هذا الرقم. لإيقافها أرسل: إيقاف";
    }
  }
  switch (kind) {
    case "confirmed":
      return `Your order ${n} from ${store} is confirmed. The store will start preparing it, and we will message you when it ships.`;
    case "cancelled":
      return `Your order ${n} from ${store} has been cancelled.`;
    case "already_confirmed":
      return `Your order ${n} from ${store} is already confirmed.`;
    case "already_cancelled":
      return `Your order ${n} from ${store} is already cancelled.`;
    case "deposit_due":
      return `Thank you. Your order ${n} from ${store} will be confirmed once the store receives the deposit.`;
    case "refused":
      return `Your order ${n} can't be changed from here now, because its status has changed. Please contact ${store} directly.`;
    case "opted_out":
      return "You won't get Tallaby order messages on this number anymore. To turn them back on, reply START.";
    case "opted_in":
      return "Order messages are on again for this number. To stop them, reply STOP.";
    case "reminders_off":
      return "You won't get cart reminders on this number anymore. You will still get messages about your orders. To turn reminders back on, reply START.";
    case "reminders_on":
      return "Cart reminders are on again for this number. To stop them, reply STOP.";
  }
}
