import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { BASIC_MONTHLY_PIASTRES, FREE_ORDER_FEE_PIASTRES, PRO_MONTHLY_PIASTRES } from "@workspace/lib/billing";
import { PLANS, aiCreditsMonthlyShown } from "@workspace/lib/plans";
import planPagesAr from "@/messages/marketing/plan-pages.ar.json";
import planPagesEn from "@/messages/marketing/plan-pages.en.json";
import pricingAr from "@/messages/marketing/pricing.ar.json";
import pricingEn from "@/messages/marketing/pricing.en.json";
import { PRICE_TOKENS } from "@/lib/marketing/pricing.lib";
import { FreePlanPanel } from "./free-plan-panel";
import { SubscriptionPlans } from "./subscription-plans";

const messages = { ar: { ...pricingAr, ...planPagesAr }, en: { ...pricingEn, ...planPagesEn } };
const pages = { ar: planPagesAr, en: planPagesEn };
type Locale = keyof typeof messages;
const LOCALES: Locale[] = ["ar", "en"];

const state = vi.hoisted(() => ({ locale: "ar" as "ar" | "en" }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) =>
    createTranslator({
      locale: state.locale,
      messages: messages[state.locale] as never,
      namespace: namespace as never,
      onError: (error) => {
        throw error;
      },
    }),
}));
vi.mock("@/components/marketing/signup/signup-trigger.client", () => ({
  SignupTrigger: ({ children, plan }: { children: string; plan?: string }) => <button data-plan={plan}>{children}</button>,
}));
// A visitor who picked yearly on /pricing: /subscription still shows the monthly price.
vi.mock("./plan-pricing.client", () => ({ usePlanPricing: () => ({ interval: "yearly" }) }));

/** Every string of a message tree, with its path. */
function strings(tree: unknown, path = ""): [string, string][] {
  if (typeof tree === "string") return [[path, tree]];
  return Object.entries(tree as Record<string, unknown>).flatMap(([key, value]) => strings(value, path ? `${path}.${key}` : key));
}
const visibleText = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const shown = (n: number) => n.toLocaleString("en-US");

describe("the plan pages' messages", () => {
  it("have the same keys and placeholders in Arabic and English", () => {
    const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\w+)(?=[,}])/g)].map((m) => m[1]!))].sort();
    const ar = strings(planPagesAr);
    const en = new Map(strings(planPagesEn));
    expect(ar.map(([key]) => key).sort()).toEqual([...en.keys()].sort());
    for (const [key, text] of ar) expect(placeholders(en.get(key)!), key).toEqual(placeholders(text));
  });

  it.each(LOCALES)("never type a price: amounts come from the code (%s)", (locale) => {
    for (const [key, text] of strings(pages[locale])) expect(text, key).not.toMatch(/\d+\s*(EGP|جنيه)|(EGP|جنيه)\s*\d/);
  });

  it.each(LOCALES)("FAQ answers use only tokens the page fills (%s)", (locale) => {
    const faqs = [...pages[locale].subscriptionPage.faq.items, ...pages[locale].freePlanPage.faq.items];
    for (const { a } of faqs) for (const [, token] of a.matchAll(/\{(\w+)\}/g)) expect(PRICE_TOKENS).toHaveProperty(token!);
  });

  // Owner, 2026-12-27: each page shows its own plan only.
  it.each(LOCALES)("keep the Free plan off /subscription and the paid plans off /free-plan (%s)", (locale) => {
    const { meta, subscriptionPage, freePlanPage } = pages[locale];
    for (const [key, text] of strings([meta.subscription, subscriptionPage])) {
      expect(text, key).not.toMatch(/free plan|start-?up|starter|\{orderFee\}|الخطة المجانية/i);
    }
    for (const [key, text] of strings([meta.freePlan, freePlanPage])) {
      expect(text, key).not.toMatch(/\bbasic\b|\bpro\b|\{basic\}|\{pro\}/i);
    }
  });
});

describe("the plan pages' prices and limits", () => {
  it.each(LOCALES)("/subscription shows Basic and Pro at the monthly price of the billing module (%s)", async (locale) => {
    state.locale = locale;
    const cards = renderToStaticMarkup(await SubscriptionPlans()).match(/<article\b[\s\S]*?<\/article>/g) ?? [];
    expect(cards).toHaveLength(2);
    (["basic", "pro"] as const).forEach((plan, index) => {
      const card = cards[index]!;
      const text = visibleText(card);
      expect(card).toContain(`>${shown((plan === "basic" ? BASIC_MONTHLY_PIASTRES : PRO_MONTHLY_PIASTRES) / 100)}<`);
      expect(card).toContain(`data-plan="${plan}"`);
      expect(text).toContain(shown(aiCreditsMonthlyShown(plan)));
      expect(text).toContain(shown(PLANS[plan].emailsMonthly));
      expect(text).not.toMatch(/free plan|start-?up|starter|الخطة المجانية/i);
    });
  });

  it.each(LOCALES)("/free-plan shows the order fee beside the Free plan's limits (%s)", async (locale) => {
    state.locale = locale;
    const html = renderToStaticMarkup(await FreePlanPanel());
    const text = visibleText(html);
    expect(html).toContain(`>${shown(FREE_ORDER_FEE_PIASTRES / 100)}<`);
    expect(text).toContain(pages[locale].freePlanPage.panel.perOrder);
    expect(text).toContain(shown(aiCreditsMonthlyShown("free")));
    expect(text).toContain(shown(PLANS.free.emailsMonthly));
    expect(html).not.toContain("data-plan=");
    expect(text).not.toMatch(/\bbasic\b|\bpro\b/i);
  });
});
