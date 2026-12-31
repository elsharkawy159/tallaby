import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { SalesInvitationEmail, salesInvitationSubject } from "./SalesInvitationEmail.js";

const LOCALES = ["ar", "en"] as const;
const URL = "https://partners.tallaby.com/set-password#token";
const html = (locale: "ar" | "en", hasLogin: boolean) => render(createElement(SalesInvitationEmail, { locale, hasLogin, url: URL }));

describe("the invitation of an employee", () => {
  it.each(LOCALES)("%s: a full body with its link, in the right direction", async (locale) => {
    expect(salesInvitationSubject(locale)).not.toBe("");
    for (const hasLogin of [true, false]) {
      const out = await html(locale, hasLogin);
      expect(out).toMatch(locale === "ar" ? /<html[^>]*dir="rtl"/ : /<html[^>]*dir="ltr"/);
      expect(out).toContain(URL);
      expect(out).not.toMatch(/undefined|null|NaN|\[object/);
    }
  });

  it("asks somebody who has an account to sign in, and says how to choose a new password", async () => {
    expect(await html("en", true)).toMatch(/already have a Tallaby account/);
    expect(await html("en", true)).not.toMatch(/choose (a|your) password/i);
    expect(await html("en", true)).toMatch(/Forgot your password\?.*choose a new one/);
    expect(await html("ar", true)).not.toContain("اختر كلمة المرور");
    expect(await html("ar", true)).toMatch(/«نسيت كلمة المرور؟».*اختر كلمة جديدة/);
    expect(await html("en", false)).toMatch(/choose (a|your) password/i);
    expect(await html("ar", false)).toContain("اختر كلمة المرور");
  });
});
