import { describe, expect, it } from "vitest";
import { loadAllMessages } from "@/i18n/messages";
import enBase from "@/messages/en.json";
import { FREE_ORDER_FEE_USD_CENTS, GROWTH_MONTHLY_USD_CENTS, PRO_MONTHLY_USD_CENTS, TOP_UP_MIN_USD_CENTS } from "@workspace/lib/billing";
import { ORDER_GRACE_DAYS_NEW } from "@workspace/lib/billing/order-grace";
import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { docsUrl } from "@/lib/docs/docs-urls.lib";
import { appsUrl } from "@/lib/apps-site/apps-urls.lib";
import { themesUrl } from "@/lib/themes/themes-urls.lib";
import { COMPETITORS, compareSlug, publicCompetitors } from "./compare.lib";
import { buildLlmsTxt, llmsTxtSections } from "./llms-txt.lib";
import { formatUsd } from "./pricing.lib";
import { SITE_URL } from "./site.lib";

describe("llms.txt", () => {
  it("names a real English title for every linked page", async () => {
    const meta = { ...enBase.meta, ...((await loadAllMessages("en")).meta as Record<string, unknown>) } as Record<string, { title?: string }>;
    for (const section of llmsTxtSections(true)) {
      for (const link of section.links) expect(meta[link.metaKey]?.title, link.metaKey).toBeTruthy();
    }
  });

  it("states the plan prices from the billing module and links absolute English URLs", () => {
    const text = buildLlmsTxt((key) => `Title ${key}`);
    expect(text.startsWith("# Tallaby (طلبي)\n\n> ")).toBe(true);
    expect(text).toContain(`${formatUsd(FREE_ORDER_FEE_USD_CENTS)} per created order`);
    expect(text).toContain(`${formatUsd(PRO_MONTHLY_USD_CENTS)} a month`);
    expect(text).toContain(`Growth plan: ${formatUsd(GROWTH_MONTHLY_USD_CENTS)} a month`);
    expect(text).toContain("up to 1 store, 2 store languages");
    expect(text).toContain(`(${SITE_URL}/en/pricing)`);
    expect(text).toContain(`(${SITE_URL}/en/faq)`);
    expect(text).toContain(`(${SITE_URL}/en/blog)`);
    expect(text).toContain("does not deliver");
    // Every link is a tallaby.com page, except the ones to the theme store, the app store and the docs home.
    const external = [...text.matchAll(/\]\(([^)]+)\)/g)].map((link) => link[1]!).filter((url) => !url.startsWith(SITE_URL));
    expect(external).toEqual([themesUrl("en", "/"), appsUrl("en", "/"), docsUrl("en", "/")]);
    expect(text).toContain(`${docsOrigin()}/llms.txt`);
  });

  it("states the brand, the top-up window from code and only live integrations", () => {
    const text = buildLlmsTxt((key) => key);
    expect(text).toContain("Arabic brand name is طلبي");
    expect(text).toContain("based in Cairo");
    expect(text).toContain(`within ${ORDER_GRACE_DAYS_NEW} days (from ${formatUsd(TOP_UP_MIN_USD_CENTS)}`);
    expect(text).toContain("TikTok Pixel, Snapchat Pixel");
    for (const never of ["Aramex", "J&T", "Mylerz", "PayPal", "SMS", "digital product", "coming soon", "Soon"]) expect(text, never).not.toContain(never);
  });

  it("promises USD card top-ups only behind their switch, and never hides orders until a top-up", () => {
    const text = buildLlmsTxt((key) => key);
    expect(text).not.toContain("US dollars");
    expect(text).not.toContain("see orders");
    expect(text).toContain("paid in Egyptian pounds)");
    expect(text).toContain("Orders show in the dashboard before the top-up");
    expect(text).toContain("InstaPay and Egyptian mobile wallets");
    expect(text).toContain("ready-made themes");
    expect(text).not.toContain("ready-made templates");
    const usd = buildLlmsTxt((key) => key, llmsTxtSections(false), null, true);
    expect(usd).toContain("by card in US dollars outside Egypt");
    expect(usd).not.toContain("see orders");
  });

  it("names Tallaby Pay and its fee only while it is live", () => {
    const live = buildLlmsTxt((key) => key, llmsTxtSections(false), { live: true, feePercent: "3" });
    expect(live).toContain("Tallaby Pay's fee is 3%");
    expect(live).toContain("Tallaby takes no cut of these sales.");
    for (const pay of [null, { live: false, feePercent: "3" }]) {
      const text = buildLlmsTxt((key) => key, llmsTxtSections(false), pay);
      expect(text).not.toContain("Tallaby Pay");
      expect(text).toContain("Tallaby takes no cut of sales.");
    }
  });

  it("links only public comparisons, and none while the switch is off", () => {
    const hidden = COMPETITORS.filter((competitor) => !publicCompetitors(true).includes(competitor));
    const text = buildLlmsTxt((key) => key, llmsTxtSections(true));
    for (const competitor of hidden) expect(text, competitor.id).not.toContain(compareSlug(competitor));
    for (const competitor of publicCompetitors(true)) expect(text).toContain(`/en/compare/${compareSlug(competitor)}`);
    expect(llmsTxtSections(false).some((section) => section.heading === "Comparisons")).toBe(false);
  });
});
