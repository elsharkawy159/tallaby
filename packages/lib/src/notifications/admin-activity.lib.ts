/**
 * What the admin's notifications are about (ROADMAP.md F-215): the topic an
 * admin filters by or mutes on a device, and the product a row came from. Pure.
 */
import {
  ADMIN_NOTIFICATION_TYPES,
  type AdminNotificationType,
  type NotificationItem,
} from "./notifications.lib";

export const ADMIN_TOPICS = ["orders", "sellers", "partners", "sign_ins", "shoppers", "money", "requests"] as const;
export type AdminTopic = (typeof ADMIN_TOPICS)[number];

export const ADMIN_TOPIC_LABELS: Record<AdminTopic, string> = {
  orders: "Orders",
  sellers: "Sellers and stores",
  partners: "Partners",
  sign_ins: "Sign-ins",
  shoppers: "Shopper sign-ins",
  money: "Money",
  requests: "Requests and reports",
};

/** The products somebody can sign in to or act on: the badge of a row. */
export const ADMIN_PRODUCTS = ["dashboard", "stores", "marketplace", "partners", "chat", "talent", "careers", "shipping"] as const;
export type AdminProduct = (typeof ADMIN_PRODUCTS)[number];

export const ADMIN_PRODUCT_LABELS: Record<AdminProduct, string> = {
  dashboard: "Seller dashboard",
  stores: "Stores",
  marketplace: "Marketplace",
  partners: "Partners",
  chat: "Chat",
  talent: "Talent",
  careers: "Careers",
  shipping: "Shipping",
};

/** Their people are shoppers: listed, but read from the start, and silent on a device until an admin turns them on. */
export const SHOPPER_PRODUCTS = ["stores", "marketplace"] as const satisfies readonly AdminProduct[];
export const isShopperProduct = (product: unknown): boolean => (SHOPPER_PRODUCTS as readonly unknown[]).includes(product);

/** A device is not alerted about these until its admin changes it. Also the default of `muted_topics` (0267). */
export const DEFAULT_MUTED_TOPICS: readonly AdminTopic[] = ["shoppers"];

type PlainType = Exclude<AdminNotificationType, "product_sign_in" | "order_created" | "first_order_received">;

/** Every type but the three that depend on the row: [topic, product]. A new type that is missing here doesn't compile. */
const TYPE_META: Record<PlainType, readonly [AdminTopic, AdminProduct]> = {
  seller_created: ["sellers", "dashboard"],
  store_created: ["sellers", "dashboard"],
  store_published: ["sellers", "dashboard"],
  store_unpublished: ["sellers", "dashboard"],
  store_deleted: ["sellers", "dashboard"],
  product_created: ["sellers", "dashboard"],
  integration_connected: ["sellers", "dashboard"],
  account_deletion_requested: ["sellers", "dashboard"],
  partner_joined: ["partners", "partners"],
  referral_signup: ["partners", "partners"],
  partner_identity_submitted: ["partners", "partners"],
  referral_payout_requested: ["money", "partners"],
  top_up_requested: ["money", "dashboard"],
  top_up_paid: ["money", "dashboard"],
  tallaby_pay_payout_requested: ["money", "dashboard"],
  tallaby_pay_kyc_submitted: ["money", "dashboard"],
  tallaby_pay_refund_requested: ["money", "dashboard"],
  registrar_credit_low: ["money", "dashboard"],
  feature_request_created: ["requests", "dashboard"],
  app_requested: ["requests", "dashboard"],
  theme_requested: ["requests", "dashboard"],
  domain_order_stuck: ["requests", "dashboard"],
  registrar_notice: ["requests", "dashboard"],
  freelancer_service_submitted: ["requests", "talent"],
  freelancer_reported: ["requests", "talent"],
  talent_identity_submitted: ["requests", "talent"],
  talent_review_requested: ["requests", "talent"],
  talent_sending_paused: ["requests", "talent"],
  talent_chat_reported: ["requests", "talent"],
  talent_review_reported: ["requests", "talent"],
};

export const ORDER_TYPES = ["order_created", "first_order_received"] as const satisfies readonly AdminNotificationType[];
const isOrder = (type: string) => (ORDER_TYPES as readonly string[]).includes(type);

type Row = Pick<NotificationItem, "type" | "data"> & { storeId?: string | null };

const isProduct = (value: unknown): value is AdminProduct => (ADMIN_PRODUCTS as readonly unknown[]).includes(value);

/** What the row is about, or null for a type this code doesn't know. */
export function adminNotificationTopic(n: Row): AdminTopic | null {
  if (n.type === "product_sign_in") return isShopperProduct(n.data.product) ? "shoppers" : "sign_ins";
  if (isOrder(n.type)) return "orders";
  return TYPE_META[n.type as PlainType]?.[0] ?? null;
}

/** The product the row came from. An order with no store was placed on the marketplace. */
export function adminNotificationProduct(n: Row): AdminProduct | null {
  if (n.type === "product_sign_in") return isProduct(n.data.product) ? n.data.product : null;
  if (isOrder(n.type)) return n.storeId ? "stores" : "marketplace";
  return TYPE_META[n.type as PlainType]?.[1] ?? null;
}

/** The types whose topic, or product, never depends on the row. */
export const plainTypesOf = (match: { topic?: AdminTopic; product?: AdminProduct }): AdminNotificationType[] =>
  ADMIN_NOTIFICATION_TYPES.filter((type) => {
    const meta = TYPE_META[type as PlainType];
    return Boolean(meta) && (!match.topic || meta[0] === match.topic) && (!match.product || meta[1] === match.product);
  });

/** Whether a device with these muted topics is alerted about the row. An unknown type is never silent. */
export function alertsDevice(mutedTopics: readonly string[], n: Row): boolean {
  const topic = adminNotificationTopic(n);
  return topic === null || !mutedTopics.includes(topic);
}

/** Known topics only, each once: what a device's choice may hold. Anything that isn't a list is null. */
export function parseMutedTopics(input: unknown): AdminTopic[] | null {
  if (!Array.isArray(input)) return null;
  return ADMIN_TOPICS.filter((topic) => input.includes(topic));
}

// ---------------------------------------------------------------------------
// New today: the numbers in the menu
// ---------------------------------------------------------------------------

export type TodayKey = "sellers" | "orders" | "partners";
export type TodayCounts = Record<TodayKey, number>;

const CAIRO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
/** Today in Cairo, "2027-01-02". */
export const activityDay = (at: Date = new Date()): string => CAIRO_DAY.format(at);
