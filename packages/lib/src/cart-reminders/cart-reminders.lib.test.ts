import { describe, expect, it } from "vitest";
import {
  CART_REMINDER_DELAYS,
  DEFAULT_CART_REMINDER_SETTINGS,
  cartReminderChannelOf,
  cartReminderCostPiastres,
  cartReminderDedupeKey,
  cartReminderRoom,
  cartReminderSendIdOf,
  cartReminderSettingsSchema,
  isWithinCartReminderHours,
  parseCartReminderSettings,
} from "./cart-reminders.lib";

const ID = "3f0f9f0a-6c3b-4a52-9c1e-0c1a5f1d2b3c";

describe("cart reminder settings", () => {
  it("accepts every delay the owner asked for, and nothing else", () => {
    const base = DEFAULT_CART_REMINDER_SETTINGS;
    expect([...CART_REMINDER_DELAYS]).toEqual([1, 2, 3, 6, 12, 24]);
    for (const delayHours of CART_REMINDER_DELAYS) expect(cartReminderSettingsSchema.safeParse({ ...base, delayHours }).success).toBe(true);
    for (const delayHours of [0, 4, 48, 1.5, "3"]) expect(cartReminderSettingsSchema.safeParse({ ...base, delayHours }).success).toBe(false);
  });

  it("keeps reminders, the daily limit and the overall limit in range", () => {
    const ok = (patch: object) => cartReminderSettingsSchema.safeParse({ ...DEFAULT_CART_REMINDER_SETTINGS, ...patch }).success;
    expect([1, 2, 3].every((maxPerCart) => ok({ maxPerCart }))).toBe(true);
    expect([0, 4].some((maxPerCart) => ok({ maxPerCart }))).toBe(false);
    expect([1, 500].every((dailyLimit) => ok({ dailyLimit }))).toBe(true);
    expect([0, 501, 2.5].some((dailyLimit) => ok({ dailyLimit }))).toBe(false);
    expect([null, 1, 100_000].every((totalLimit) => ok({ totalLimit }))).toBe(true);
    expect([0, 100_001].some((totalLimit) => ok({ totalLimit }))).toBe(false);
    expect(ok({ sellerId: ID })).toBe(false);
  });

  it("reads a missing or broken row as the defaults", () => {
    expect(parseCartReminderSettings(null)).toEqual({ delayHours: 3, maxPerCart: 1, dailyLimit: 20, totalLimit: null });
    expect(parseCartReminderSettings({ delayHours: 5 })).toEqual(DEFAULT_CART_REMINDER_SETTINGS);
    expect(parseCartReminderSettings({ delayHours: 6, maxPerCart: 2, dailyLimit: 5, totalLimit: 50 }).delayHours).toBe(6);
  });
});

describe("price and limits", () => {
  it("costs EGP 6 a message", () => {
    expect(cartReminderCostPiastres(1)).toBe(600);
    expect(cartReminderCostPiastres(20)).toBe(12_000);
  });

  it("gives the smallest of the day, the overall limit and the wallet, never less than zero", () => {
    const room = (patch: object) =>
      cartReminderRoom({ settings: { dailyLimit: 20, totalLimit: null }, sentToday: 0, sentTotal: 0, payable: 1000, ...patch });
    expect(room({})).toBe(20);
    expect(room({ sentToday: 18 })).toBe(2);
    expect(room({ sentToday: 25 })).toBe(0);
    expect(room({ settings: { dailyLimit: 20, totalLimit: 50 }, sentTotal: 49 })).toBe(1);
    // A limit lowered below what was already sent.
    expect(room({ settings: { dailyLimit: 20, totalLimit: 10 }, sentTotal: 49 })).toBe(0);
    expect(room({ payable: 3 })).toBe(3);
    expect(room({ payable: -2 })).toBe(0);
  });
});

describe("hours, apps and keys", () => {
  it("sends from 10:00 to 21:00 in Cairo, summer and winter", () => {
    expect(isWithinCartReminderHours(new Date("2026-12-27T07:59:00Z"))).toBe(false); // 09:59
    expect(isWithinCartReminderHours(new Date("2026-12-27T08:00:00Z"))).toBe(true); // 10:00
    expect(isWithinCartReminderHours(new Date("2026-12-27T18:59:00Z"))).toBe(true); // 20:59
    expect(isWithinCartReminderHours(new Date("2026-12-27T19:00:00Z"))).toBe(false); // 21:00
    expect(isWithinCartReminderHours(new Date("2026-07-01T07:00:00Z"))).toBe(true); // 10:00, summer time
  });

  it("maps an app to its channel", () => {
    expect(cartReminderChannelOf("cart_reminders_whatsapp")).toBe("whatsapp");
    expect(cartReminderChannelOf("cart_reminders_email")).toBe("email");
    expect(cartReminderChannelOf("whatsapp")).toBeNull();
  });

  it("finds the reminder of a WhatsApp message from its key only", () => {
    expect(cartReminderSendIdOf(cartReminderDedupeKey(ID))).toBe(ID);
    expect(cartReminderSendIdOf(`order:${ID}:order_placed`)).toBeNull();
    expect(cartReminderSendIdOf("cart:nope")).toBeNull();
    expect(cartReminderSendIdOf(null)).toBeNull();
  });
});
