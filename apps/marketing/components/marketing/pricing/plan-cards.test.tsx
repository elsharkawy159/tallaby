import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import ar from "@/messages/marketing/pricing.ar.json";
import en from "@/messages/marketing/pricing.en.json";
import { PlanCards } from "./plan-cards";

const state = vi.hoisted(() => ({ locale: "en" }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => createTranslator({
    locale: state.locale,
    messages: state.locale === "ar" ? ar : en,
    namespace: "pricing.plans",
    onError: (error) => { throw error; },
  }),
}));
vi.mock("@/components/marketing/signup/signup-trigger.client", () => ({
  SignupTrigger: ({ children }: { children: string }) => <button>{children}</button>,
}));
vi.mock("./plan-pricing.client", () => ({ usePlanPricing: () => ({ currency: "EGP", interval: "monthly" }) }));

describe("pricing cards", () => {
  it.each(["en", "ar"])("features Basic alone and compares the same limits in %s", async (locale) => {
    state.locale = locale;
    const labels = (locale === "ar" ? ar : en).pricing.plans;
    const html = renderToStaticMarkup(await PlanCards({ reveal: false }));
    const cards = html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];
    expect(cards).toHaveLength(3);
    for (const card of cards) {
      expect(card).toContain(labels.featureSupport);
      expect(card).not.toContain("Tallaby Pay");
      expect(card).not.toContain(locale === "ar" ? "يتجدد رصيد الذكاء الاصطناعي أسبوعيًا" : "AI credits renew weekly");
    }
    expect(cards.filter((card) => card.includes(labels.basicRibbon))).toEqual([cards[1]]);
    expect(cards[1]).toContain(labels.featureSetup);
    expect(cards[1]).toContain(">499<");
    expect(cards[2]).toContain(">1,499<");
    expect(cards.map((card) => [...card.matchAll(/<dd[^>]*>(.*?)<\/dd>/g)].map(([, value]) => value!.replace(/<[^>]+>/g, "")))).toEqual([
      ["1", "2", "2", "120", "500"],
      ["5", "5", "3", "600", "3,000"],
      ["10", "10", labels.featureLanguagesUnlimited, "2,000", "10,000"],
    ]);
  });
});
