import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { PartnersCard } from "./partners-card";
import type { PartnersView } from "./earn.query";

// lib/utils creates a browser Supabase client on import; nothing here calls it.
vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./earn.server", () => ({ requestWithdrawal: vi.fn() }));

// The shared WhatsAppIcon is compiled with the classic JSX transform here.
vi.stubGlobal("React", React);

const base: PartnersView = { status: "active", sellerBlocked: false, termsAccepted: true, code: "K7Q2XNP", earned: "1200.00", available: "700.00", lastWithdrawal: null };

const render = (view: Partial<PartnersView>, locale: "ar" | "en" = "en") =>
  renderToStaticMarkup(
    React.createElement(
      NextIntlClientProvider,
      { locale, timeZone: "Africa/Cairo", messages: locale === "ar" ? ar : en } as never,
      React.createElement(PartnersCard, { view: { ...base, ...view } }),
    ),
  );

describe("PartnersCard", () => {
  it("shows the money, the link and the way to the partner dashboard", () => {
    const html = render({});
    expect(html).toContain("1,200");
    expect(html).toContain("700");
    expect(html).toContain("?ref=K7Q2XNP");
    expect(html).toMatch(/href="[^"]*\/en\/overview"/);
    expect(html).toContain("Open partner dashboard");
    expect(html).not.toContain("suspended");
    expect(html).not.toContain("terms");
    expect(render({}, "ar")).toMatch(/href="https?:\/\/[^/"]+\/overview"/);
  });

  it("tells a seller who hasn't accepted the terms that the link already works", () => {
    const html = render({ termsAccepted: false });
    expect(html).toContain("?ref=K7Q2XNP");
    expect(html).toContain("terms");
  });

  it("says a partner is suspended and still leads to the partner site", () => {
    const html = render({ status: "suspended" });
    expect(html).toContain("suspended");
    expect(html).toMatch(/href="[^"]*\/en\/overview"/);
  });

  it("gives a closed partner no link and no code, only support", () => {
    const html = render({ status: "closed" });
    expect(html).toContain("closed");
    expect(html).toContain("https://wa.me/");
    expect(html).not.toContain("K7Q2XNP");
    expect(html).not.toContain("/overview");
  });

  it("says a blocked seller can't withdraw, with the way to support", () => {
    const html = render({ sellerBlocked: true });
    expect(html).toContain("suspended your account, so withdrawals are paused");
    expect(html).toContain("Contact support on WhatsApp");
    // The partner's own suspension says it already.
    expect(render({ sellerBlocked: true, status: "suspended" })).not.toContain("suspended your account");
  });

  it("tells a closed partner what a refusal costs, and only then", () => {
    const open = { status: "requested", amount: "650.00", reason: null, lostAtClose: false } as const;
    expect(render({ status: "closed", lastWithdrawal: open })).toContain("If we refuse it, you lose this amount.");
    expect(render({ lastWithdrawal: open })).not.toContain("you lose");
    const refused = { status: "rejected", amount: "640.00", reason: "Wrong account" } as const;
    expect(render({ status: "closed", lastWithdrawal: { ...refused, lostAtClose: true } })).toContain("You lost this amount");
    expect(render({ status: "closed", lastWithdrawal: { ...refused, lostAtClose: false } })).not.toContain("You lost");
  });

  it.each(["active", "closed"] as const)("mentions an open withdrawal, and why the last one was refused (%s)", (status) => {
    expect(render({ status, lastWithdrawal: { status: "requested", amount: "650.00", reason: null, lostAtClose: false } })).toContain("650");
    const refused = render({ status, lastWithdrawal: { status: "rejected", amount: "640.00", reason: "Wrong account", lostAtClose: false } });
    expect(refused).toContain("640");
    expect(refused).toContain("Wrong account");
    expect(render({ status, lastWithdrawal: { status: "paid", amount: "630.00", reason: null, lostAtClose: false } })).not.toContain("630");
  });
});
