import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import { PlanLive, type PlanLiveProps } from "./plan-live.client";

// lib/utils creates a browser Supabase client on import; nothing here calls it.
vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));
vi.mock("./plan.server", () => ({
  buyCreditPacksAction: vi.fn(),
  renewPlanAction: vi.fn(),
  schedulePlanAction: vi.fn(),
  startPlanAction: vi.fn(),
  undoPlanChangeAction: vi.fn(),
}));

const FREE_STATE: PlanLiveProps["planState"] = {
  plan: "free",
  planInterval: "monthly",
  planExpiresAt: null,
  planGraceUntil: null,
  planCancelAtPeriodEnd: false,
  planAdminGranted: false,
  planNext: null,
  planNextInterval: null,
};

const base: PlanLiveProps = {
  planState: FREE_STATE,
  credits: {
    plan: "free",
    total: 5,
    monthlyAllowance: 5,
    monthlyRemaining: 5,
    purchasedRemaining: 0,
    notActivated: true,
    resetsAt: "2099-01-02T22:00:00.000Z",
  } as PlanLiveProps["credits"],
  emails: { monthly: 500, monthlyLeft: 500, purchased: 0 },
  walletBalance: 0,
  ordersLast30Days: 42,
};

const render = (props: Partial<PlanLiveProps>) =>
  renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      { locale: "ar", timeZone: "Africa/Cairo", messages: ar } as never,
      createElement(PlanLive, { ...base, ...props }),
    ),
  );

describe("PlanLive before activation", () => {
  it("shows the order count and fees to an activated seller", () => {
    const html = render({ ordersLast30Days: 42 });
    expect(html).toContain("42 طلبًا في آخر 30 يومًا");
    expect(html).toContain("<p class=\"text-[13px] text-white/70\">أنت على الباقة المجانية.</p>");
    expect(html).toContain("كلفتك 84 جنيه");
  });
});

describe("PlanLive prices in EGP (paid from the EGP wallet)", () => {
  it("shows the plan prices, the order fee and the credit pack in EGP, and no dollars", () => {
    const html = render({ walletBalance: 5000 });
    expect(html).toContain("499 جنيه شهريًا");
    expect(html).toContain("1,199 جنيه شهريًا");
    expect(html).toContain("2 جنيه لكل طلب");
    expect(html).toContain("50 جنيه</span>");
    expect(html).toContain("اشترِ الآن");
    expect(html).not.toContain("$");
    expect(html).not.toContain("USD");
    expect(html).not.toContain("يُخصم 499"); // the old per-card "your wallet pays" line is gone
  });

  it("shows the yearly price and the monthly equivalent", () => {
    const html = render({ planState: { ...FREE_STATE, planInterval: "yearly" }, walletBalance: 5000 });
    expect(html).toContain("4,990 جنيه سنويًا");
    expect(html).toContain("11,990 جنيه سنويًا");
    expect(html).toContain("حوالي 416 جنيه شهريًا");
  });

  it("has no currency picker", () => {
    const html = render({});
    expect(html).not.toContain("<select");
    expect(html).not.toContain("العملة");
  });

  it("shows neither to a seller who isn't activated, and the plan line takes the heading", () => {
    const html = render({ ordersLast30Days: null });
    expect(html).not.toContain("آخر 30 يومًا");
    expect(html).not.toContain("كلفتك");
    expect(html).not.toContain("رسوم طلبات على");
    expect(html).toMatch(/<h2 class="[^"]*">أنت على الباقة المجانية\.<\/h2>/);
  });
});

describe("PlanLive AI credits before activation (docs/seller-top-up-rules.md)", () => {
  it("says 12 a month (3 a week) during the trial", () => {
    const html = render({});
    expect(html).toContain("لديك الآن 12 نقطة ذكاء اصطناعي شهريًا");
    expect(html).not.toContain("توقفت طلبات الذكاء الاصطناعي");
  });

  it("says AI is stopped once the trial's days are over", () => {
    const stopped = { ...base.credits, total: 0, monthlyAllowance: 0, monthlyRemaining: 0, stopped: true };
    const html = render({ credits: stopped });
    expect(html).toContain("توقفت طلبات الذكاء الاصطناعي إلى أن تشحن محفظتك");
    expect(html).not.toContain("لديك الآن 5 نقاط ذكاء اصطناعي شهريًا");
  });
});

describe("PlanLive weekly AI credits", () => {
  it("shows the weekly pool and when it resets, in Cairo time", () => {
    const credits = { ...base.credits, plan: "free" as const, notActivated: false, monthlyAllowance: 30, monthlyRemaining: 12, total: 12 };
    const html = render({ credits });
    expect(html).toContain("متبقٍ 12 من 30 رصيد أسبوعي.");
    expect(html).toContain("يتجدد بعد");
    expect(html).toContain("بتوقيت القاهرة");
    expect(html).not.toContain("أول الشهر");
  });

  it("shows no reset line while AI is stopped", () => {
    const stopped = { ...base.credits, total: 0, monthlyAllowance: 0, monthlyRemaining: 0, stopped: true };
    expect(render({ credits: stopped })).not.toContain("يتجدد بعد");
  });
});

describe("PlanLive buying AI credits", () => {
  it("keeps the amount and price closed behind the buy button", () => {
    const html = render({ walletBalance: 5000 });
    const id = html.match(/aria-expanded="false" aria-controls="([^"]+)"[^>]*>شراء رصيد الذكاء الاصطناعي/)?.[1];
    expect(id).toBeTruthy();
    const panel = html.slice(html.indexOf(`<div id="${id}" hidden=""`));
    expect(panel).toContain("100 رصيد");
    expect(panel).toContain("50 جنيه</span>");
  });

  it("shows the price to a seller whose wallet can't pay it", () => {
    const html = render({ walletBalance: 0 });
    expect(html).toContain("50 جنيه</span>");
    expect(html).not.toContain("اشترِ الآن");
    expect(html).toContain('href="/wallet?topup=1"');
  });
});

const END = "2099-02-01T10:00:00.000Z";

describe("PlanLive plans", () => {
  it("shows Free, Basic and Pro with their EGP prices", () => {
    const html = render({ walletBalance: 5000 });
    expect(html).toContain("499 جنيه شهريًا");
    expect(html).toContain("1,199 جنيه شهريًا");
    expect(html).toContain("اختر Basic");
    expect(html).toContain("اختر Pro");
    expect(html).toContain("شهران مجانًا");
  });

  it("marks Basic current for a Basic seller and offers Pro as an upgrade", () => {
    const planState = { ...FREE_STATE, plan: "basic", planExpiresAt: END };
    const html = render({ planState, walletBalance: 100_000 });
    expect(html).toContain("أنت على باقة Basic، وتدفع كل شهر.");
    expect(html).toContain("الترقية الآن");
    expect(html).toContain("إلغاء الباقة");
    expect(html).not.toContain("أنت على الباقة المجانية.");
  });

  it("shows a scheduled downgrade with Undo", () => {
    const planState = { ...FREE_STATE, plan: "pro", planExpiresAt: END, planNext: "basic", planNextInterval: "monthly" };
    const html = render({ planState, walletBalance: 100_000 });
    expect(html).toContain("مُجدول: Basic، بدفع كل شهر، من");
    expect(html).toContain("تراجع");
    expect(html).toContain("الاحتفاظ بهذه الباقة");
    expect(html).toContain("تتغير في");
    expect(html).not.toContain("تنتقل إلى الباقة المجانية");
    expect(html).not.toContain("مُجدول: الباقة المجانية");
  });

  it("a yearly seller who scheduled monthly is not told they move to Free", () => {
    const planState = { ...FREE_STATE, plan: "basic", planInterval: "yearly", planExpiresAt: END, planNext: "basic", planNextInterval: "monthly" };
    const html = render({ planState, walletBalance: 100_000 });
    expect(html).toContain("مُجدول: Basic، بدفع كل شهر، من");
    expect(html).not.toContain("تنتقل إلى الباقة المجانية");
  });

  it("a cancel still says the plan ends and moves to Free", () => {
    const planState = { ...FREE_STATE, plan: "pro", planExpiresAt: END, planNext: "free", planCancelAtPeriodEnd: true };
    const html = render({ planState, walletBalance: 100_000 });
    expect(html).toContain("ثم تنتقل إلى الباقة المجانية.");
    expect(html).toContain("مُجدول: الباقة المجانية من");
    expect(html).not.toContain("تتغير في");
  });

  it("counts an Admin-set overdraft before asking for a top-up", () => {
    const html = render({ walletBalance: -5, overdraftPiastres: 2_000_000 });
    expect(html).not.toContain("إلى محفظتك لتدفع هذه الباقة");
    expect(html).toContain("اختر Basic");
  });

  it("asks for the missing EGP when the wallet can't pay", () => {
    const html = render({ walletBalance: 4 });
    expect(html).toContain("أضف 495 جنيه إلى محفظتك لتدفع هذه الباقة.");
    expect(html).toContain("أضف 1,195 جنيه إلى محفظتك لتدفع هذه الباقة.");
  });
});
