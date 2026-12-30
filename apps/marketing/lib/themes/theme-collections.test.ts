import { describe, expect, it, vi } from "vitest";
import { LANDING_CATEGORY, sectionHasStoreForm, templateEssentials } from "@workspace/store-sections/templates";
import { offeredTemplates } from "@workspace/lib/store-sites/server";
import ar from "@/messages/marketing/themes.ar.json";
import en from "@/messages/marketing/themes.en.json";
import { EMPTY_THEME_FILTERS, filterThemes, parseThemeFilters } from "./theme-filters.lib";
import { collectionListPath, collectionThemes, findCollection, similarThemes, themeCollections, NEW_COLLECTION_SIZE } from "./theme-collections";
import { INDUSTRY_COVERS, THEME_PICKS } from "./themes-picks";
import { homeShowcase } from "./theme-showcase.lib";
import { everyThemeItems } from "./theme-industries";
import { categoryCode } from "@/lib/marketing/templates.lib";
import { getThemes } from "./themes.server";

vi.mock("@workspace/cache", async (original) => ({ ...(await original<object>()), createCachedQuery: (options: { query: unknown }) => options.query }));

describe("collections", { timeout: 120_000 }, () => {
  it("has new, every industry and every style, each with its own address and text", async () => {
    const collections = themeCollections(await getThemes("ar"));
    const ids = collections.map((collection) => collection.id);
    expect(ids[0]).toBe("new");
    // Industries (11) and the landing themes (ROADMAP F-132), then the styles.
    expect(ids).toHaveLength(1 + 13 + 6);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    for (const messages of [ar, en]) {
      const texts = messages.themes.collections as Record<string, { title: string; metaTitle: string; text: string }>;
      expect(Object.keys(texts).sort()).toEqual([...ids].sort());
      for (const key of ["title", "metaTitle", "text"] as const) expect(new Set(ids.map((id) => texts[id]![key])).size, key).toBe(ids.length);
    }
  });

  it("every collection lists at least 2 themes and its filtered list shows the same ones", async () => {
    const themes = await getThemes("en");
    for (const collection of themeCollections(themes)) {
      const own = collectionThemes(themes, collection);
      // The landing themes' collection starts with its first theme (ROADMAP F-132c; more are planned).
      expect(own.length, collection.id).toBeGreaterThanOrEqual(["landing-pages", "digital-products"].includes(collection.id) ? 1 : 2);
      const filters = parseThemeFilters(collectionListPath(collection).split("?")[1]!, themes);
      const listed = filterThemes(themes, filters, "en");
      // "new" is the default list itself: every list is the most updated first (owner, 2026-12-08).
      if (collection.kind !== "new") expect(filters, collection.id).not.toEqual(EMPTY_THEME_FILTERS);
      expect(collection.kind === "new" ? listed.slice(0, NEW_COLLECTION_SIZE) : listed, collection.id).toEqual(own);
    }
  });

  it("new is the latest 12, newest first", async () => {
    const themes = await getThemes("en");
    const own = collectionThemes(themes, findCollection(themes, "new")!);
    expect(own).toHaveLength(12);
    for (const theme of themes) expect(theme.releasedAt, theme.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const day = (theme: (typeof themes)[number]) => theme.releasedAt!;
    const oldest = day(own.at(-1)!);
    expect(own.map(day)).toEqual(own.map(day).sort().reverse());
    expect(themes.filter((theme) => day(theme) > oldest && !own.includes(theme))).toEqual([]);
  });

  it("an unknown collection, or an object's own property name, is not one", async () => {
    const themes = await getThemes("en");
    for (const id of ["nope", "fa", "luxe", "constructor", ""]) expect(findCollection(themes, id), id).toBeNull();
  });
});

describe("similar themes", { timeout: 120_000 }, () => {
  it("never the theme itself, six of them, the same industry before others", async () => {
    const themes = await getThemes("en");
    for (const theme of themes) {
      const similar = similarThemes(themes, theme, 6);
      expect(similar, theme.id).toHaveLength(6);
      expect(new Set([theme, ...similar]).size).toBe(7);
      const same = similar.map((other) => other.category === theme.category);
      expect(same, theme.id).toEqual([...same].sort((a, b) => Number(b) - Number(a)));
    }
  });

  it("the same trade first, then the industry, then a shared style", () => {
    const theme = (id: string, trade: string, category: string, styles: string[]) => ({ id, category, niches: [{ id: trade, name: trade }], facts: { styles } }) as never;
    const list = [theme("other", "x", "el", ["bold"]), theme("style", "x", "el", ["luxe"]), theme("industry", "y", "fa", ["bold"]), theme("industry-style", "y", "fa", ["luxe"]), theme("trade", "bags", "ac", ["bold"])];
    const ids = similarThemes(list, theme("me", "bags", "fa", ["luxe"]), 5).map((entry: { id: string }) => entry.id);
    expect(ids).toEqual(["trade", "industry-style", "industry", "style", "other"]);
  });
});

describe("the home page", { timeout: 120_000 }, () => {
  it("every hand-picked theme exists, and each cover belongs to its industry", async () => {
    const themes = await getThemes("en");
    for (const id of THEME_PICKS) expect(themes.some((theme) => theme.id === id), id).toBe(true);
    for (const [code, id] of Object.entries(INDUSTRY_COVERS)) expect(themes.find((theme) => theme.id === id)?.category, id).toBe(code);
  });

  it("fills every section, and shows a theme again only when there is nothing new to show", async () => {
    const home = homeShowcase(await getThemes("ar"));
    expect(home.hero).toHaveLength(5);
    expect(home.industries).toHaveLength(13);
    expect(home.top.length).toBe(6);
    expect(home.latest.length).toBe(5);
    expect(home.styles).toHaveLength(6);
    for (const row of home.styles) {
      expect(row.themes, row.style).toHaveLength(4);
      for (const theme of row.themes) expect(theme.facts.styles).toContain(row.style);
    }
    // An industry cover repeats a theme of the rows above it only when that industry has nothing else.
    const before = new Set([...home.hero, ...home.latest].map((theme) => theme.id));
    const covers = home.industries.map((industry) => industry.cover).filter((cover) => !before.has(cover.id));
    const shown = [...home.hero, ...home.latest, ...covers, ...home.top, ...home.styles.flatMap((row) => row.themes)].map((theme) => theme.id);
    expect(new Set(shown).size).toBe(shown.length);
    for (const { id, cover } of home.industries) {
      if (!before.has(cover.id)) continue;
      const collection = findCollection(await getThemes("ar"), id)!;
      expect(collectionThemes(await getThemes("ar"), collection).every((theme) => before.has(theme.id)), id).toBe(true);
    }
  });

  it.each(["ar", "en"])("shows the newest five releases in the %s hero and the next five below", async (locale) => {
    const themes = await getThemes(locale);
    const home = homeShowcase(themes);
    const newest = collectionThemes(themes, findCollection(themes, "new")!);
    expect(home.hero).toEqual(newest.slice(0, 5));
    expect(home.latest).toEqual(newest.slice(5, 10));
  });

  it("fills two moving rows, the newest first, without repeating a theme of the page", async () => {
    const home = homeShowcase(await getThemes("en"));
    expect(home.wall.map((row) => row.length)).toEqual([9, 9]);
    const wall = home.wall.flat();
    expect(wall.slice(0, 5)).toEqual(home.hero);
    expect(new Set(wall).size).toBe(18);
    const below = new Set([...home.latest, ...home.top, ...home.styles.flatMap((row) => row.themes)]);
    expect(wall.filter((theme) => below.has(theme))).toEqual([]);
  });

  it("promotes a newly updated theme and fills the hero after a removal", async () => {
    const themes = await getThemes("ar");
    const [removed] = homeShowcase(themes).hero;
    const remaining = themes.filter((theme) => theme !== removed && theme.id !== INDUSTRY_COVERS.fa);
    const updated = { ...remaining.at(-1)!, releasedAt: "2099-01-01" };
    const home = homeShowcase([...remaining.slice(0, -1), updated]);
    expect(home.hero[0]).toBe(updated);
    expect(home.hero).toHaveLength(5);
    expect(home.industries).toHaveLength(12);
  });
});

/** The theme page says every theme has these (themes.theme.every.*). */
describe("what every theme has", () => {
  it("is in what a store really gets, for every theme", () => {
    for (const template of offeredTemplates()) {
      const config = templateEssentials(template.config());
      const has = (part: unknown, type: string) => JSON.stringify(part).includes(`"type":"${type}"`);
      const page = (slug: string) => config.pages.find((entry) => entry.slug === slug);
      for (const type of ["productGallery", "productVariants", "productReviews"]) expect(has(page("product"), type), `${template.key} ${type}`).toBe(true);
      const home = config.pages.find((entry) => entry.isHome);
      // A landing theme sells one product from Liquid sections (ROADMAP F-132): no product cards, and its page doesn't promise a wishlist.
      const landing = template.category === LANDING_CATEGORY;
      expect(everyThemeItems(categoryCode(template.category)).includes("wishlist"), template.key).toBe(!landing);
      if (!landing) for (const type of ["wishlistButton", "categoryList", "productList"]) expect(has(home, type), `${template.key} ${type}`).toBe(true);
      // A tree `storeForm` or a Liquid section whose `form` setting holds one (Tallaby Classic v11, F-143l).
      expect(page("contact")?.content.sections.some(sectionHasStoreForm), template.key).toBe(true);
    }
  });

  it("every page of every theme has a name in both languages", async () => {
    for (const theme of await getThemes("en")) {
      for (const { slug } of theme.pages) for (const messages of [ar, en]) expect(messages.themes.theme.pageNames, `${theme.id} ${slug}`).toHaveProperty(slug);
    }
  }, 120_000);
});
