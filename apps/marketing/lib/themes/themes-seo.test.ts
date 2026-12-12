import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { themeCollections } from "./theme-collections";
import ar from "@/messages/marketing/themes.ar.json";
import en from "@/messages/marketing/themes.en.json";
import { THEMES_TITLE_MAX, themePageTitle, themeShareImage, themesRobots, themesSitemap } from "./themes-seo.lib";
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

describe("titles", { timeout: 120_000 }, () => {
  const languages = [
    ["ar", ar.themes],
    ["en", en.themes],
  ] as const;
  const translator = (messages: (typeof languages)[number][1]) => (key: "theme.metaTitle" | "theme.metaTitleTrade", values: Record<string, string>) =>
    Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, value), messages.theme[key === "theme.metaTitle" ? "metaTitle" : "metaTitleTrade"]);

  it(`the home, the list and every collection title, " | {siteName}" included, are ${THEMES_TITLE_MAX} characters or fewer`, () => {
    for (const [locale, messages] of languages) {
      const suffix = ` | ${messages.meta.siteName}`;
      expect(messages.meta.titleTemplate).toBe(`%s${suffix}`);
      expect(`${messages.meta.title}${suffix}`.length, `${locale} home`).toBeLessThanOrEqual(THEMES_TITLE_MAX);
      expect(`${messages.list.metaTitle}${suffix}`.length, `${locale} list`).toBeLessThanOrEqual(THEMES_TITLE_MAX);
      for (const [id, { metaTitle }] of Object.entries(messages.collections)) expect(`${metaTitle}${suffix}`.length, `${locale} ${id}`).toBeLessThanOrEqual(THEMES_TITLE_MAX);
    }
  });

  it(`every theme page's title fits in ${THEMES_TITLE_MAX} characters`, async () => {
    for (const [locale, messages] of languages) {
      const siteName = messages.meta.siteName;
      for (const theme of await getThemes(locale)) {
        const title = themePageTitle({ name: theme.name, trade: theme.niches[0]?.name, siteName, t: translator(messages) });
        expect(`${title} | ${siteName}`.length, `${locale} ${theme.id}`).toBeLessThanOrEqual(THEMES_TITLE_MAX);
      }
    }
  });

  it("keeps the trade when it fits and falls back to the theme's name when it does not", () => {
    const t = translator(en.themes);
    const siteName = en.themes.meta.siteName;
    expect(themePageTitle({ name: "Shanta", trade: "fashion", siteName, t })).toBe("Shanta, a free theme: fashion");
    expect(themePageTitle({ name: "Shanta", siteName, t })).toBe("Shanta theme");
    expect(themePageTitle({ name: "Shanta", trade: "handmade jewelry, watches and leather accessories", siteName, t })).toBe("Shanta theme");
  });
});
