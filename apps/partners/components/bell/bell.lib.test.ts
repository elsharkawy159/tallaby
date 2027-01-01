import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import type { PartnerBell } from "@workspace/lib/partners/server";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { bellText, unreadKeys } from "./bell.lib";

const say = (locale: "ar" | "en", type: PartnerBell, data: Record<string, unknown>) =>
  bellText({ type, data }, createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "bell" }) as unknown as Parameters<typeof bellText>[1], locale);

const DATA: Record<PartnerBell, Record<string, unknown>> = {
  merchant_signed_up: { merchantName: "Glow" },
  first_payment: { merchantName: "Glow" },
  trial_ending: { merchantName: "Glow", endsAt: "2027-01-03T10:00:00.000Z" },
  commission_earned: { count: 3, amount: "1239.80" },
  identity_verified: {},
  identity_rejected: { reason: "The name is cut off" },
  payout_paid: { amount: "500.00", payoutId: "x", reference: "secret-ref" },
  payout_rejected: { amount: "500.00", payoutId: "x", reason: "Wrong account" },
  terms_changed: { percent: 50, months: 24, appliesTo: "all" },
};

describe("bellText", () => {
  it.each(["ar", "en"] as const)("says every bell in %s, with its own data", (locale) => {
    for (const type of Object.keys(DATA) as PartnerBell[]) {
      const { title, reason } = say(locale, type, DATA[type]);
      expect(title).not.toMatch(/bell\.|[{}]/);
      if (DATA[type].merchantName) expect(title).toContain("Glow");
      expect(reason).toBe(DATA[type].reason ?? null);
    }
  });

  it("adds up a day's commissions", () => {
    expect(say("en", "commission_earned", { count: 1, amount: "239.80" }).title).toBe("You earned a commission: EGP 239.80.");
    expect(say("en", "commission_earned", DATA.commission_earned).title).toBe("You earned 3 commissions: EGP 1,239.80.");
    expect(say("ar", "commission_earned", { count: 2, amount: "500.00" }).title).toContain("500 جنيه");
  });

  it("the first payment is the first that earned a commission", () => {
    expect(say("en", "first_payment", DATA.first_payment).title).toContain("first payment that earned you a commission");
  });

  it("a trial that ends says when", () => {
    expect(say("en", "trial_ending", DATA.trial_ending).title).toBe("Glow's free trial ends on 3 Jan 2027.");
    expect(say("en", "trial_ending", { merchantName: "Glow", endsAt: "soon" }).title).toBe("Glow's free trial ends soon.");
  });

  it("new terms say the percentage, the months and for whom, and nothing else that was saved", () => {
    const own = { percent: 35, months: 24, appliesTo: "new", note: "PRIVATE", adminId: "PRIVATE" };
    expect(say("en", "terms_changed", own)).toEqual({ title: "Your commission is now 35% for 24 months after a merchant signs up. This is for new merchants only. Nothing changes for your current ones.", reason: null });
    expect(say("en", "terms_changed", { ...own, appliesTo: "all" }).title).toContain("current merchants pay from now on");
    expect(say("ar", "terms_changed", own).title).toContain("35% لمدة 24 شهرًا");
    expect(say("ar", "terms_changed", { ...own, months: 1, appliesTo: "all" }).title).toContain("لمدة شهر واحد");
  });

  it("still reads well when the data is missing or odd", () => {
    for (const type of Object.keys(DATA) as PartnerBell[]) {
      for (const data of [{}, { merchantName: 5, amount: "x", count: "many", reason: {}, endsAt: 7 }]) {
        const { title, reason } = say("en", type, data);
        expect(title).not.toMatch(/NaN|undefined|\[object|bell\.|[{}]/);
        expect(reason).toBeNull();
      }
    }
  });
});

it("a day's commissions are new again when one is added", () => {
  const row = { id: "a", createdAt: "2026-12-30 10:00:00+00", read: false };
  const seen = new Set(unreadKeys([row], new Set()));
  expect(unreadKeys([row], seen)).toEqual([]);
  expect(unreadKeys([{ ...row, createdAt: "2026-12-30 12:00:00+00" }], seen)).toHaveLength(1);
  expect(unreadKeys([{ ...row, id: "b", read: true }], seen)).toEqual([]);
});
