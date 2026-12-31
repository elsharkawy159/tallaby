import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { MerchantInviteEmail, merchantInviteSubject, type MerchantInviteEmailProps } from "./MerchantInviteEmail.js";

const LOCALES = ["ar", "en"] as const;
const base = { from: "partner", senderName: "Karim Adel", merchantName: "Hoda Ali", until: "26 February 2027", url: "https://www.tallaby.com/invite/token", stopUrl: "https://www.tallaby.com/invite/stop/other", reminder: false } satisfies MerchantInviteEmailProps;
const html = (props: Partial<MerchantInviteEmailProps> = {}) => render(createElement(MerchantInviteEmail, { ...base, ...props }));
/** Every place the browser or the mail app would open. */
const links = (text: string) => [...text.matchAll(/href="([^"]+)"/g)].map((match) => match[1]!);

describe("the invite of a merchant", () => {
  it.each(LOCALES)("%s: a full body with one button, its end date and the way out, in the right direction", async (locale) => {
    for (const from of ["partner", "employee"] as const) {
      for (const reminder of from === "partner" ? [false, true] : [false]) {
        const props = { locale, from, reminder };
        const out = await html(props);
        expect(out).toMatch(locale === "ar" ? /<html[^>]*dir="rtl"/ : /<html[^>]*dir="ltr"/);
        expect(links(out).filter((url) => url === base.url)).toHaveLength(1);
        expect(links(out).filter((url) => url === base.stopUrl)).toHaveLength(1);
        for (const text of ["Karim Adel", "Hoda Ali", base.until]) expect(out).toContain(text);
        expect(out).not.toMatch(/undefined|null|NaN|\[object/);
        expect(merchantInviteSubject({ ...base, ...props })).toContain("Karim Adel");
      }
    }
  });

  it("a partner is never called staff, and only an employee is from Tallaby", async () => {
    expect(await html({ locale: "en" })).toContain("a Tallaby partner");
    expect(await html({ locale: "ar" })).toContain("من شركاء طلبي");
    for (const locale of LOCALES) expect(await html({ locale })).not.toMatch(/from Tallaby|من طلبي|sales team|فريق/);
    expect(await html({ locale: "en", from: "employee" })).toContain("from Tallaby");
    expect(await html({ locale: "ar", from: "employee" })).toContain("من طلبي");
    for (const locale of LOCALES) expect(await html({ locale, from: "employee" })).not.toMatch(/partner|شريك|شركاء/);
  });

  it.each(LOCALES)("%s: a name with a link or a tag is shown as plain text", async (locale) => {
    const tagged = await html({ locale, senderName: '<img src=x onerror="a()">', merchantName: "<b>Hoda</b>" });
    expect(tagged).not.toMatch(/<img src=x|<b>Hoda/);
    expect(tagged).toContain("&lt;b&gt;Hoda");
    // Mail apps make a typed link something to press, so a name with one isn't shown at all.
    const own = links(await html({ locale }));
    for (const name of ["evil.example", "https://evil.example/x", "a@evil.example", "Call 0100 123 4567", "evil。example"]) {
      const props = { locale, senderName: name, merchantName: name };
      const out = await html(props);
      expect(out).not.toMatch(/evil|0100/);
      expect(links(out)).toEqual(own);
      const subject = merchantInviteSubject({ ...base, ...props });
      expect(subject).not.toMatch(/evil|0100/);
      expect(subject.trim()).not.toBe("");
    }
  });

  it("a partner can't sign as Tallaby", () => {
    for (const locale of LOCALES) {
      const subject = (from: "partner" | "employee") => merchantInviteSubject({ ...base, locale, from, senderName: "Tallaby Support" });
      expect(subject("partner")).toBe(merchantInviteSubject({ ...base, locale, senderName: "" }));
      expect(subject("employee")).toContain("Tallaby Support");
    }
  });

  it("a name is one short line, also in the subject", () => {
    const subject = merchantInviteSubject({ ...base, locale: "en", senderName: `Karim\r\nBcc: x ${"a".repeat(200)}` });
    expect(subject).not.toMatch(/[\r\n]/);
    expect(subject.length).toBeLessThan(120);
  });

  it("without the sender's name the line still reads right", async () => {
    const en = (reminder: boolean) => merchantInviteSubject({ ...base, locale: "en", senderName: "", reminder });
    expect([en(false), en(true)]).toEqual(["A Tallaby partner invites you to create a store", "Reminder: a Tallaby partner invited you to create a store"]);
    expect(await html({ locale: "en", senderName: "" })).toContain("A Tallaby partner invites you");
    expect(await html({ locale: "en", senderName: "", reminder: true })).toContain("A reminder: a Tallaby partner invited you");
  });

  it("the Arabic subject says what the invite is for, in all three emails", () => {
    const ar = (props: Partial<MerchantInviteEmailProps>) => merchantInviteSubject({ ...base, locale: "ar", ...props });
    expect([ar({}), ar({ from: "employee" }), ar({ reminder: true }), ar({ senderName: "" })]).toEqual([
      "دعوة من Karim Adel، من شركاء طلبي، لإنشاء متجرك",
      "دعوة من Karim Adel من طلبي، لإنشاء متجرك",
      "تذكير: دعوة من Karim Adel، من شركاء طلبي، لإنشاء متجرك",
      "دعوة من أحد شركاء طلبي، لإنشاء متجرك",
    ]);
  });

  it("without a name it greets nobody by a gap", async () => {
    expect(await html({ locale: "en", merchantName: null })).toContain("Hello,");
    expect(await html({ locale: "en", merchantName: null })).not.toMatch(/Hello\s+,/);
  });
});
