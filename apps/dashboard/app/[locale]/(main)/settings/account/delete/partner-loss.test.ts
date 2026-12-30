import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { PartnerLoss } from "./partner-loss";

// lib/utils creates a browser Supabase client on import; nothing here calls it.
vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));

const render = (partnerBalance: string, openWithdrawal: string, locale: "ar" | "en" = "en", partnersOpen = true) =>
  renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      { locale, timeZone: "Africa/Cairo", messages: locale === "ar" ? ar : en } as never,
      createElement(PartnerLoss, { partnerBalance, openWithdrawal, partnersOpen }),
    ),
  );

describe("PartnerLoss", () => {
  it("says what is lost, when, and that cancelling keeps it", () => {
    const html = render("700.00", "0.00");
    expect(html).toContain("700");
    expect(html).toContain("deleted for good");
    expect(html).toContain("30 days");
    expect(html).not.toContain("open withdrawal");
    expect(render("700.00", "0.00", "ar")).toContain("700 جنيه");
  });

  it("says an open withdrawal is still reviewed, and lost if refused", () => {
    const html = render("0.00", "650.00");
    expect(html).toContain("650");
    expect(html).toContain("refuse");
    expect(html).not.toContain("you lose your balance");
  });

  it("names the earnings, not Tallaby Partners, before it opens", () => {
    const both = render("700.00", "650.00", "en", false);
    expect(both).toContain("inviting merchants");
    expect(both).toContain("700 EGP");
    expect(both).toContain("650 EGP");
    expect(both).toContain("30 days");
    expect(both).not.toContain("Tallaby Partners");
    expect(render("700.00", "650.00", "ar", false)).not.toContain("شركاء طلبي");
    expect(render("0.00", "650.00", "en", false)).not.toContain("0 EGP that");
  });
});
