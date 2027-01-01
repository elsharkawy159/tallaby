import { describe, expect, it } from "vitest";
import ar from "@/messages/marketing/blog.ar.json";
import en from "@/messages/marketing/blog.en.json";
import { alternativeCompetitors } from "./compare.lib";
import { LISTED_PLATFORMS, platformsArticle, type PlatformsCopy } from "./platforms-article.lib";

const SLUG = "best-ecommerce-platforms-egypt";
const COPIES: Record<string, PlatformsCopy> = { ar: ar.blog.posts[SLUG], en: en.blog.posts[SLUG] };
const build = (copy: PlatformsCopy, competitors = alternativeCompetitors()) =>
  platformsArticle({
    copy,
    competitors,
    tallabyPrice: "{orderFee}",
    nameOf: (id) => id,
    priceOf: (id) => `price of ${id}`,
    formatDate: (iso) => `on ${iso}`,
    post: { slug: SLUG, author: "Team", publishedAt: "2027-01-01", updatedAt: "2027-01-01", readMinutes: 5 },
  });

describe.each(Object.entries(COPIES))("the best platforms article (%s)", (_, copy) => {
  it("lists Tallaby first, then every chosen platform with both sides told", () => {
    const { items } = build(copy);
    expect(items.map((item) => item.id)).toEqual(["tallaby", ...LISTED_PLATFORMS]);
    for (const item of items) {
      expect(item.bestFor, item.id).toBeTruthy();
      expect(item.pros?.length, item.id).toBeGreaterThanOrEqual(2);
      expect(item.cons?.length, item.id).toBeGreaterThanOrEqual(2);
    }
    expect(Object.keys(copy.platforms).sort()).toEqual(["tallaby", ...LISTED_PLATFORMS].sort());
  });

  it("links each platform to its alternatives page, where its sources are", () => {
    for (const item of build(copy).items.slice(1)) expect(item.compareHref).toBe(`/alternatives/${item.id}`);
  });

  it("drops a platform that may not be linked, and dates the oldest fact left", () => {
    const article = build(copy, alternativeCompetitors().filter(({ id }) => id === "wuilt" || id === "wix"));
    expect(article.items.map((item) => item.id)).toEqual(["tallaby", "wuilt", "wix"]);
    expect(article.method).toContain("on 2027-01-01");
    expect(build(copy).method).toContain("on 2026-11-10");
  });

  it("types no price: only tokens", () => {
    expect(JSON.stringify(copy)).not.toMatch(/\d\s*(EGP|USD|SAR|جنيه|دولار|ريال)|[$€]\s*\d/);
  });
});
