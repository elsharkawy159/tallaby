import { describe, expect, it } from "vitest";
import { validatePageContent } from "@workspace/store-sections";
import { isNotHeroDesign, storeSectionRegistry } from "@workspace/store-sections/render";
import { DEFAULT_TEMPLATE, templateStarter } from "@workspace/store-sections/templates";
import { findHeroBanners } from "@workspace/store-sections/hero-banners";
import { STORE_INDUSTRIES } from "./industries.lib";
import { bannerQuery, checkedBanners, isBannerSafe, pickSearchedBanners, withIndustryBanners } from "./industry-banners.lib";

const photo = (id: string, alt: string, photographer = id, width = 6000, height = 4000) => ({ id, alt, photographer, width, height, thumbUrl: "", previewUrl: "", avgColor: null, pageUrl: "" });

describe("industry banners", () => {
  it("has checked photos for every store industry, and never the same photo in two", () => {
    const all = STORE_INDUSTRIES.flatMap((industry) => {
      const urls = checkedBanners(null, industry.id);
      expect(urls?.length, industry.id).toBeGreaterThanOrEqual(2);
      return urls!;
    });
    expect(new Set(all).size).toBe(all.length);
  });

  it("prefers the exact pick over its industry, and has nothing for an unknown one", () => {
    expect(checkedBanners("perfumes", "beauty")).not.toEqual(checkedBanners(null, "beauty"));
    expect(checkedBanners("skincare", "beauty")).toEqual(checkedBanners(null, "beauty"));
    expect(checkedBanners(null, null)).toBeNull();
    expect(checkedBanners("constructor", null)).toBeNull();
  });

  it("searches English industries only, and leaves a general store alone", () => {
    expect(bannerQuery("Musical instruments")).toBe("musical instruments");
    expect(bannerQuery("General store")).toBeNull();
    expect(bannerQuery("متجر")).toBeNull();
    expect(bannerQuery(null)).toBeNull();
  });

  it.each([
    "Father and daughter enjoying quality time with wooden toys",
    "Close-up of a craftsman's work",
    "Hands arranging tools on a bench",
    "Elegant arrangement of wine and wristwatches",
    "Woman shopping",
    "",
  ])("never uses %j", (alt) => expect(isBannerSafe(alt)).toBe(false));

  it("keeps wide, people-free photos, one per photographer", () => {
    const urls = pickSearchedBanners([
      photo("1", "Acoustic guitars on a wall", "a"),
      photo("2", "Guitar strings", "a"),
      photo("3", "A man with a guitar", "b"),
      photo("4", "Piano keys", "c", 4000, 6000),
      photo("5", "Piano keys", "d"),
    ]);
    expect(urls.map((url) => /photos\/(\d+)\//.exec(url)![1])).toEqual(["1", "5"]);
  });

  it("fills the starter's hero, one slide per photo, with the trade's name as the description", () => {
    const home = templateStarter(DEFAULT_TEMPLATE.config()).pages.find((page) => page.isHome)!.content;
    const urls = checkedBanners(null, "sports")!;
    const sections = withIndustryBanners(home.sections, urls, { ar: "رياضة", en: "Sports" }, "ar", isNotHeroDesign)!;
    expect(findHeroBanners(sections, isNotHeroDesign)!.srcs).toEqual(urls);
    // Classic's hero is Liquid since v11: each slide's `image_alt` names the trade.
    expect(JSON.stringify(sections[0])).toContain('"image_alt":{"ar":"رياضة","en":"Sports"}');
    expect(JSON.stringify(sections[0])).not.toContain("علب هدايا");
    expect(sections.slice(1)).toEqual(home.sections.slice(1));
    expect(validatePageContent({ ...home, sections }, { allowedSections: storeSectionRegistry.allowedSections() }).success).toBe(true);
    expect(withIndustryBanners(home.sections, [], { ar: "", en: "" }, "ar", isNotHeroDesign)).toBeNull();
  });
});
