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
  html({ kind, locale: "en", merchantName: "Lotus Store", amount: "700.00", reason: "Photo is blurred", url: URL, settingsUrl: SETTINGS, ...over });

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
    expect(await notice("first_payment", { locale: "ar" })).toContain("أول دفعة منه تكسب منها عمولة");
  });

  it.each(["shop.example.com", "https://evil.test/a", "me@example.com", "Call 010 1234 5678", "٠١٠١٢٣٤٥٦٧٨", "www.shop", "sh\u200bop.example.com"])("leaves out a store name with a link, an email or a phone: %s", async (merchantName) => {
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

  it("shows the amount of a withdrawal in pounds", async () => {
    expect(await notice("payout_paid")).toContain("EGP 700");
    const ar = await notice("payout_rejected", { locale: "ar" });
    expect(ar).toContain("جنيه");
    expect(ar).not.toContain("ج.م");
  });

  it("shows the admin's reason, escaped, only for a refusal", async () => {
    for (const kind of NOTICES) {
      const out = await notice(kind, { reason: "<i>blurred</i>" });
      expect(out).not.toContain("<i>blurred</i>");
      expect(out.includes("blurred")).toBe(kind === "identity_rejected" || kind === "payout_rejected");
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
