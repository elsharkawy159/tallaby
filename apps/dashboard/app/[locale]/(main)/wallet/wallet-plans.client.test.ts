import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import type { PlanSellerState } from "../settings/plan/plan.lib";
import { WalletPlans } from "./wallet-plans.client";
import { planPaymentErrorKey } from "./wallet-plans.lib";

vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));
vi.mock("../settings/plan/plan.server", () => ({ schedulePlanAction: vi.fn(), undoPlanChangeAction: vi.fn() }));
vi.mock("./plan-checkout.server", () => ({ startPlanPayment: vi.fn() }));

const FREE: PlanSellerState = {
  plan: "free",
  planInterval: "monthly",
  planExpiresAt: null,
  planGraceUntil: null,
  planCancelAtPeriodEnd: false,
  planAdminGranted: false,
  planNext: null,
  planNextInterval: null,
};

const render = (planState: PlanSellerState, walletBalance: number) =>
  renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      { locale: "ar", timeZone: "Africa/Cairo", messages: ar } as never,
      createElement(WalletPlans, { planState, walletBalance }),
    ),
  );

describe("plans on the wallet page (F-161)", () => {
  it("offers Basic and Pro with an empty wallet, with no top-up step first", () => {
    const html = render(FREE, 0);
    expect(html).toContain("499 جنيه شهريًا");
    expect(html).toContain("اختر Basic");
    expect(html).toContain("اختر Pro");
    expect(html).not.toContain("اشحن محفظتك");
    expect(html).not.toContain("أقل من صفر");
  });

  it("says when a debt is added to the price", () => {
    expect(render(FREE, -50)).toContain("نضيف 50 جنيه");
  });

  it("offers only the upgrade to a Basic seller", () => {
    const html = render({ ...FREE, plan: "basic", planExpiresAt: "2099-01-01T00:00:00.000Z" }, 0);
    expect(html).toContain("الترقية الآن");
    expect(html).not.toContain("اختر Basic");
  });

  it("has a message in both languages for every error", () => {
    const errors = ["not_live", "not_found", "wallet_inactive", "already_on_plan", "not_upgrade", "invalid", "too_small", "too_large", "not_configured", "provider_error", "rateLimited", "notAllowed"] as const;
    for (const error of errors) {
      for (const messages of [ar, en]) {
        const text = planPaymentErrorKey(error).split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)?.[key], messages);
        expect(typeof text, error).toBe("string");
      }
    }
  });
});
