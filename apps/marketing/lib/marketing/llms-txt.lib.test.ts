import { describe, expect, it } from "vitest";
import { loadAllMessages } from "@/i18n/messages";
import enBase from "@/messages/en.json";
import { FREE_ORDER_FEE_PIASTRES, BASIC_MONTHLY_PIASTRES, PRO_MONTHLY_PIASTRES, TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { ORDER_GRACE_DAYS_NEW } from "@workspace/lib/billing/order-grace";
import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { docsUrl } from "@/lib/docs/docs-urls.lib";
import { appsUrl } from "@/lib/apps-site/apps-urls.lib";
import { themesUrl } from "@/lib/themes/themes-urls.lib";
import { COMPETITORS, compareSlug, publicCompetitors } from "./compare.lib";
import { buildLlmsTxt, llmsTxtSections } from "./llms-txt.lib";
import { formatEgp } from "./pricing.lib";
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
    const egp = (piastres: number) => `EGP ${formatEgp(piastres / 100)}`;
    expect(text).toContain(`${egp(FREE_ORDER_FEE_PIASTRES)} per created order`);
    expect(text).toContain(`Pro plan: ${egp(PRO_MONTHLY_PIASTRES)} a month`);
    expect(text).toContain(`Basic plan: ${egp(BASIC_MONTHLY_PIASTRES)} a month`);
    expect(text).toContain("Free plan");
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
    expect(text).toContain(`within ${ORDER_GRACE_DAYS_NEW} days (at least EGP ${formatEgp(TOP_UP_MIN_PIASTRES / 100)}`);
    expect(text).toContain("TikTok Pixel, Snapchat Pixel");
    for (const never of ["Aramex", "J&T", "Mylerz", "PayPal", "SMS", "digital product", "coming soon", "Soon"]) expect(text, never).not.toContain(never);
  });

  it("states every price in Egyptian pounds only, and never hides orders until a top-up", () => {
    const text = buildLlmsTxt((key) => key);
    expect(text).not.toMatch(/US dollar|USD|$d/);
    expect(text).not.toContain("see orders");
    expect(text).toContain("All prices and the store wallet are in Egyptian pounds (EGP)");
    expect(text).toContain("Orders show in the dashboard before the top-up");
    expect(text).toContain("InstaPay and Egyptian mobile wallets");
    expect(text).toContain("ready-made themes");
    expect(text).not.toContain("ready-made templates");
  });

  it("names Tallaby Pay and its fee only while it is live", () => {
    const live = buildLlmsTxt((key) => key, llmsTxtSections(false), { live: true, feePercent: "3" });
    expect(live).toContain("Tallaby Pay's fee is 3%");
    expect(live).toContain("It is on the Basic and Pro plans only.");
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
