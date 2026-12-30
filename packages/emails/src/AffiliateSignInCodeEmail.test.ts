import { render } from "@react-email/components";
import { createElement } from "react";
import { expect, it } from "vitest";
import { AffiliateSignInCodeEmail, affiliateSignInCodeSubject } from "./AffiliateSignInCodeEmail.js";

it("shows the code and how long it works, in each language", async () => {
  const [ar, en] = await Promise.all((["ar", "en"] as const).map((locale) => render(createElement(AffiliateSignInCodeEmail, { locale, code: "048213", minutes: 10 }))));
  expect(ar).toMatch(/<html[^>]*dir="rtl"/);
  expect(ar).toContain("10 دقائق");
  expect(en).toContain("10 minutes");
  for (const html of [ar, en]) expect(html).toContain("048213");
  expect(affiliateSignInCodeSubject()).not.toBe(affiliateSignInCodeSubject("en"));
});
