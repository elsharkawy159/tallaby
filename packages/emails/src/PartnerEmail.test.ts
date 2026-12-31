import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { PARTNER_EMAIL_KINDS, PartnerEmail, partnerEmailSubject, type PartnerEmailProps, type PartnerNoticeKind } from "./PartnerEmail.js";

const LOCALES = ["ar", "en"] as const;
const NOTICES = PARTNER_EMAIL_KINDS.filter((kind): kind is PartnerNoticeKind => kind !== "close_code");
const URL = "https://partners.tallaby.com/payouts";
const SETTINGS = "https://partners.tallaby.com/settings";
const html = (props: PartnerEmailProps) => render(createElement(PartnerEmail, props));
const notice = (kind: PartnerNoticeKind, over: Partial<Extract<PartnerEmailProps, { kind: PartnerNoticeKind }>> = {}) =>
  html({ kind, locale: "en", merchantName: "Lotus Store", amount: "EGP 1,250", reason: "Photo is blurred", url: URL, settingsUrl: SETTINGS, ...over });

describe("partner email", () => {
  it.each(LOCALES)("%s: every kind has its own subject and a full body", async (locale) => {
    expect(new Set(PARTNER_EMAIL_KINDS.map((kind) => partnerEmailSubject(kind, locale))).size).toBe(PARTNER_EMAIL_KINDS.length);
    const bodies = [...(await Promise.all(NOTICES.map((kind) => notice(kind, { locale })))), await html({ kind: "close_code", locale, code: "048213", minutes: 10 })];
    for (const out of bodies) {
      expect(out).toMatch(locale === "ar" ? /<html[^>]*dir="rtl"/ : /<html[^>]*dir="ltr"/);
      expect(out).not.toMatch(/undefined|null|NaN|\[object/);
    }
    for (const out of bodies.slice(0, -1)) {
      expect(out).toContain(URL);
      expect(out).toContain(SETTINGS);
    }
  });

  it("still reads well when the notification lacks its details", async () => {
    for (const locale of LOCALES)
      for (const kind of NOTICES) {
        const out = await notice(kind, { locale, merchantName: null, amount: null, reason: null });
        expect(out).not.toMatch(/undefined|null|NaN|“”|«»/);
      }
  });

  it("names the store, and says which first payment it was", async () => {
    expect(await notice("merchant_signed_up")).toContain("Lotus Store");
    expect(await notice("first_payment")).toContain("first payment that earned you a commission");
    expect(await notice("first_payment", { locale: "ar" })).toContain("أول دفعة تستحق عنها عمولة");
  });

  it("a merchant came through the partner: by link, code or invite, so no email says which", async () => {
    expect(await notice("merchant_signed_up")).toContain("opened a store on Tallaby through you.");
    const ar = await notice("merchant_signed_up", { locale: "ar" });
    expect(ar).toContain("متجرًا على طلبي من خلالك.");
    expect(ar).not.toContain("رابطك");
  });

  it.each(["shop.example.com", "me@example.com", "٠١٠/١٢٣٤_٥٦٧٨"])("leaves out a store name with a link, an email or a phone: %s", async (merchantName) => {
    const out = await notice("merchant_signed_up", { merchantName });
    expect(out).not.toContain(merchantName);
    expect(out).toContain("A merchant opened a store");
  });

  it("shows a long store name cut at 60 characters, and markup as text", async () => {
    const long = await notice("merchant_signed_up", { merchantName: "x".repeat(90) });
    expect(long).toContain(`${"x".repeat(59)}…`);
    expect(long).not.toContain("x".repeat(60));
    expect(await notice("merchant_signed_up", { merchantName: "<b>Lotus</b>" })).not.toContain("<b>Lotus</b>");
  });

  it("shows the amount of a withdrawal as the sender wrote it", async () => {
    expect(await notice("payout_paid")).toContain("EGP 1,250");
    expect(await notice("payout_rejected", { locale: "ar", amount: "1,250 جنيه" })).toContain("1,250 جنيه");
  });

  it("never says a refused amount is back in the balance: a commission may have been cancelled meanwhile", async () => {
    expect(await notice("payout_rejected")).toContain("Your payouts page shows your balance now.");
    expect(await notice("payout_rejected")).not.toContain("back in your balance");
    const ar = await notice("payout_rejected", { locale: "ar" });
    expect(ar).toContain("تجد رصيدك الحالي في صفحة السحب");
    expect(ar).not.toContain("وعاد المبلغ");
  });

  it("shows the admin's reason, escaped, only for a refusal", async () => {
    for (const kind of NOTICES) {
      const out = await notice(kind, { reason: "<i>blurred</i>" });
      expect(out).not.toContain("<i>blurred</i>");
      expect(out.includes("blurred")).toBe(kind === "identity_rejected" || kind === "payout_rejected");
    }
  });

  it.each(["See evil.com/verify", "Write to me@example.com", "Account 0101-234-5678 is wrong", "رقم البطاقة ٢٩٨٠١٠١١٢٣٤٥٦٧ غير صحيح"])("keeps a reason with a link, an email or a number on the site: %s", async (reason) => {
    for (const kind of ["identity_rejected", "payout_rejected"] as const) {
      const [en, ar] = [await notice(kind, { reason }), await notice(kind, { reason, locale: "ar" })];
      for (const out of [en, ar]) {
        expect(out).not.toContain(reason);
        expect(out).not.toMatch(/evil|me@example|0101-234|٢٩٨٠/);
      }
      expect(en).toContain("You&#x27;ll find the reason on your payouts page.");
      expect(ar).toContain("ستجد السبب في صفحة السحب.");
    }
  });

  it("shows the closing code and how long it works", async () => {
    for (const locale of LOCALES) {
      const out = await html({ kind: "close_code", locale, code: "048213", minutes: 10 });
      expect(out).toContain("048213");
      expect(out).toContain(locale === "ar" ? "10 دقائق" : "10 minutes");
    }
  });
});
