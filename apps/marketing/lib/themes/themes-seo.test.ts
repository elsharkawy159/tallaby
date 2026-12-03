import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { themeCollections } from "./theme-collections";
import { themeShareImage, themesRobots, themesSitemap } from "./themes-seo.lib";
import { themesDecision } from "./themes-routing";
import { getThemes } from "./themes.server";

vi.mock("@workspace/cache", async (original) => ({ ...(await original<object>()), createCachedQuery: (options: { query: unknown }) => options.query }));

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
afterEach(() => vi.unstubAllEnvs());

describe("themes.tallaby.com for search engines", { timeout: 120_000 }, () => {
  it("every sitemap address routes to a real page, in both languages, and no page is missing", async () => {
    const themes = await getThemes("ar");
    const collections = themeCollections(themes);
    const locations = [...themesSitemap(themes).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]!));
    const pages = ["", "/themes", ...themes.map(({ id }) => `/themes/${id}`), ...collections.map(({ id }) => `/collections/${id}`)];
    const expected = ["ar", "en"].flatMap((locale) => pages.map((page) => `/${locale}/themes-site${page}`));
    const actual = locations.map(({ origin, pathname }) => {
      expect(origin).toBe("https://themes.tallaby.com");
      const decision = themesDecision(pathname);
      return decision.action === "rewrite" ? decision.path : decision.action;
    });
    expect(new Set(actual).size).toBe(actual.length);
    expect([...actual].sort()).toEqual(expected.sort());
  });

  it("each address names its other language", async () => {
    const xml = themesSitemap((await getThemes("ar")).slice(0, 1));
    expect(xml).toContain('hreflang="en" href="https://themes.tallaby.com/en/themes/shanta"');
    expect(xml).toContain('hreflang="x-default" href="https://themes.tallaby.com/themes/shanta"');
  });

  it("robots lets crawlers in and names the sitemap", () => {
    const text = themesRobots();
    expect(text).toContain("Allow: /");
    expect(text).toContain("Sitemap: https://themes.tallaby.com/sitemap.xml");
  });

  // Missing one? node apps/marketing/scripts/theme-share-images.mjs
  it("every theme has its share image", async () => {
    for (const { id } of await getThemes("ar")) {
      const { pathname } = new URL(themeShareImage(id));
      expect(fs.existsSync(path.resolve(__dirname, "../../public", `.${pathname}`)), id).toBe(true);
    }
  });
});
