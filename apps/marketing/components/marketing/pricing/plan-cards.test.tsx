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
vi.mock("./plan-pricing.client", () => ({ usePlanPricing: () => ({ interval: "monthly" }) }));

describe("pricing cards", () => {
  it.each(["en", "ar"])("features Basic alone and compares the same limits in %s", async (locale) => {
    state.locale = locale;
    // Messages mark the differing part with <b>; the rendered text has no tags.
    const labels = Object.fromEntries(
      Object.entries((locale === "ar" ? ar : en).pricing.plans).map(([key, value]) => [key, value.replace(/<\/?b>/g, "")]),
    ) as typeof ar.pricing.plans;
    const html = renderToStaticMarkup(await PlanCards({ reveal: false }));
    const cards = html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];
    expect(cards).toHaveLength(3);
    for (const card of cards) {
      expect(card).toContain(labels.featureSupport);
      expect(card).not.toContain("Tallaby Pay");
      expect(card).not.toContain(locale === "ar" ? "يتجدد رصيد الذكاء الاصطناعي أسبوعيًا" : "AI credits renew weekly");
    }
    expect(cards.filter((card) => card.includes(labels.basicRibbon))).toEqual([cards[1]]);
    expect(cards[1]!.replace(/<[^>]+>/g, "")).toContain(labels.featureSetup);
    expect(cards[1]).toContain(">499<");
    expect(cards[2]).toContain(">1,499<");
    // The unlimited line leads every card; Free lists no store count, paid cards do.
    const lines = cards.map((card) => [...card.matchAll(/<li\b[^>]*>(.*?)<\/li>/g)].map(([, value]) => value!.replace(/<[^>]+>/g, "")));
    expect(lines[0]![0]).toBe(labels.featureUnlimited);
    expect(lines[1]![0]).toBe(labels.featureOrdersNoFee);
    expect(lines[2]![0]).toBe(labels.featureOrdersNoFee);
    expect(lines[0]!.some((line) => /^(1 store|Up to \d+ stores|متجر واحد|حتى \d+ متج)/.test(line))).toBe(false);
    expect(lines[1]![1]).toMatch(locale === "ar" ? /5/ : /Up to 5 stores/);
    expect(lines[2]![1]).toMatch(locale === "ar" ? /10/ : /Up to 10 stores/);
    expect(lines[1]!.some((line) => line.startsWith("5x")) && lines[2]!.some((line) => line.startsWith("20x"))).toBe(true);
    expect(lines[2]!.some((line) => line.includes(labels.featureLanguagesUnlimited))).toBe(true);
    expect(lines[2]!.some((line) => line.includes("10,000"))).toBe(true);
  });
});
