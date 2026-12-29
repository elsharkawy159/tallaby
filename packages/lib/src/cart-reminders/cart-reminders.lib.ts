/**
 * Paid cart reminders on WhatsApp and by email (ROADMAP.md F-158,
 * docs/superpowers/specs/2026-12-27-cart-reminder-apps-design.md): the two
 * apps, the price, what a seller may choose and the sending hours. Pure, safe
 * on the client.
 */
import { z } from "zod";
import type { PlatformSwitchKey } from "../stores/platform-switches.lib";
import { SELLER_STORE_OFFLINE_END_HOUR, SELLER_STORE_OFFLINE_START_HOUR, isWithinSellerOfflineHours } from "../whatsapp/seller-offline.lib";

export const CART_REMINDER_CHANNELS = ["whatsapp", "email"] as const;
export type CartReminderChannel = (typeof CART_REMINDER_CHANNELS)[number];

/** The App Center app of each channel. Its Admin switch has the same name. */
export const CART_REMINDER_APPS = {
  whatsapp: "cart_reminders_whatsapp",
  email: "cart_reminders_email",
} as const satisfies Record<CartReminderChannel, PlatformSwitchKey>;
export type CartReminderApp = (typeof CART_REMINDER_APPS)[CartReminderChannel];

export function cartReminderChannelOf(appKey: unknown): CartReminderChannel | null {
  return CART_REMINDER_CHANNELS.find((channel) => CART_REMINDER_APPS[channel] === appKey) ?? null;
}

/** One message, on either channel (owner, 2026-12-27). WhatsApp costs Tallaby about EGP 3.74 of it, email about EGP 0.05. */
export const CART_REMINDER_PRICE_PIASTRES = 600;

/** Hours before the first reminder, and between two reminders. */
export const CART_REMINDER_DELAYS = [1, 2, 3, 6, 12, 24] as const;
export const CART_REMINDER_MAX_PER_CART = 3;
export const CART_REMINDER_DAILY_LIMIT_MAX = 500;
export const CART_REMINDER_TOTAL_LIMIT_MAX = 100_000;

export type CartReminderSettings = {
  delayHours: (typeof CART_REMINDER_DELAYS)[number];
  maxPerCart: number;
  dailyLimit: number;
  /** Null = no overall limit. */
  totalLimit: number | null;
};

export const DEFAULT_CART_REMINDER_SETTINGS: CartReminderSettings = { delayHours: 3, maxPerCart: 1, dailyLimit: 20, totalLimit: null };

export const cartReminderSettingsSchema = z.strictObject({
  delayHours: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(6), z.literal(12), z.literal(24)]),
  maxPerCart: z.number().int().min(1).max(CART_REMINDER_MAX_PER_CART),
  dailyLimit: z.number().int().min(1).max(CART_REMINDER_DAILY_LIMIT_MAX),
  totalLimit: z.number().int().min(1).max(CART_REMINDER_TOTAL_LIMIT_MAX).nullable(),
});

/** A stored row as settings; anything unreadable is the default. */
export function parseCartReminderSettings(row: unknown): CartReminderSettings {
  const parsed = cartReminderSettingsSchema.safeParse(row);
  return parsed.success ? parsed.data : { ...DEFAULT_CART_REMINDER_SETTINGS };
}

/** The most `messages` reminders can cost, in piastres. */
export const cartReminderCostPiastres = (messages: number): number => messages * CART_REMINDER_PRICE_PIASTRES;

/** Reminders go out from 10:00 to 21:00 Cairo time, like the store-offline message. */
export const CART_REMINDER_START_HOUR = SELLER_STORE_OFFLINE_START_HOUR;
export const CART_REMINDER_END_HOUR = SELLER_STORE_OFFLINE_END_HOUR;
export const isWithinCartReminderHours = (now: Date): boolean => isWithinSellerOfflineHours(now);

/** A reminder this late is dropped, so switching the app on or a long stop never sends old ones. */
export const CART_REMINDER_MAX_LATE_HOURS = 24;
/** One person gets at most this many reminders from one store in this many days, whatever number of carts they leave. */
export const CART_REMINDER_PER_PERSON = 3;
export const CART_REMINDER_PER_PERSON_DAYS = 7;
/** Planned per run and channel, across all stores; the rest go in the next run, ten minutes later. */
export const CART_REMINDER_RUN_LIMIT = 200;

/** `whatsapp_messages.dedupe_key`, and the way back from it. */
export const cartReminderDedupeKey = (sendId: string): string => `cart:${sendId}`;
const DEDUPE_RE = /^cart:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
export function cartReminderSendIdOf(dedupeKey: string | null | undefined): string | null {
  return DEDUPE_RE.exec(dedupeKey ?? "")?.[1] ?? null;
}

/** How many more messages a store may send now: what is left of the day, of the overall limit and of the wallet. */
export function cartReminderRoom(input: {
  settings: Pick<CartReminderSettings, "dailyLimit" | "totalLimit">;
  sentToday: number;
  sentTotal: number;
  /** Messages the wallet can pay for, less the ones not charged yet. */
  payable: number;
}): number {
  const { settings, sentToday, sentTotal, payable } = input;
  const total = settings.totalLimit === null ? Number.POSITIVE_INFINITY : settings.totalLimit - sentTotal;
  return Math.max(0, Math.min(settings.dailyLimit - sentToday, total, payable));
}
