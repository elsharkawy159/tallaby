import { createElement, type ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

vi.mock("@/supabase/client", () => ({}));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children) }));

const { PlanLockCard } = await import("./plan-lock-card");

type Props = Parameters<typeof PlanLockCard>[0];
const html = (locale: "ar" | "en", props: Props) =>
  renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      {
        locale,
        messages: locale === "ar" ? ar : en,
        timeZone: "Africa/Cairo",
        onError: (error: Error) => {
          throw error;
        },
      } as unknown as Parameters<typeof NextIntlClientProvider>[0],
      createElement(PlanLockCard, props),
    ),
  );

describe("PlanLockCard (F-204)", () => {
  it("names the cheapest plan and its price, in both languages", () => {
    for (const locale of ["ar", "en"] as const) {
      expect(html(locale, { feature: "developerApi", isOwner: true })).toContain("1,199");
      for (const feature of ["googleSheets", "advancedReports", "affiliates"] as const) expect(html(locale, { feature, isOwner: true })).toContain("499");
    }
  });

  it("says which plan has the feature, and offers the upgrade", () => {
    expect(html("en", { feature: "googleSheets", isOwner: true })).toContain("Google Sheets is available on Plus");
    expect(html("ar", { feature: "googleSheets", isOwner: true })).toContain("Google Sheets متاح في باقة Plus");
    expect(html("en", { feature: "advancedReports", isOwner: true })).toContain("reports are available on Plus");
    expect(html("en", { feature: "developerApi", isOwner: true })).toContain("are available on Pro");
    expect(html("en", { feature: "googleSheets", isOwner: true })).toContain(">Plans<");
    expect(html("ar", { feature: "googleSheets", isOwner: true })).toContain(">الباقات<");
  });

  it("sends the owner to the plans, and tells staff to ask", () => {
    expect(html("en", { feature: "googleSheets", isOwner: true })).toContain('href="/settings/plan"');
    const staff = html("en", { feature: "googleSheets", isOwner: false });
    expect(staff).not.toContain("href=");
    expect(staff).toContain(en.planLock.askOwner);
  });

  it("says when something stopped, only for what can stop", () => {
    expect(html("en", { feature: "developerApi", isOwner: true })).not.toContain(en.planLock.developerApi.paused);
    for (const feature of ["developerApi", "googleSheets"] as const) expect(html("en", { feature, isOwner: true, paused: true })).toContain(en.planLock[feature].paused);
    expect(() => html("ar", { feature: "advancedReports", isOwner: true, paused: true })).not.toThrow();
  });
});
