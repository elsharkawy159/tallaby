import { describe, expect, it, vi } from "vitest";
import { templateEditionId } from "@workspace/lib/store-sites/server";
import { NICHE_TEMPLATES } from "@workspace/store-sections/templates";
import { EMPTY_THEME_FILTERS, filterThemes, nicheOptions, parseThemeFilters, writeThemeFilters } from "./theme-filters.lib";
import { THEME_SHOWN_AS } from "./theme-shown-as";
import { THEME_PICKS } from "./themes-picks";
import { getThemeIndustries, getThemes } from "./themes.server";

vi.mock("@workspace/cache", async (original) => ({ ...(await original<object>()), createCachedQuery: (options: { query: unknown }) => options.query }));

describe("getThemes", { timeout: 120_000 }, () => {
  it("lists the same themes in both languages, our picks first", async () => {
    const [ar, en] = [await getThemes("ar"), await getThemes("en")];
    expect(ar.length).toBeGreaterThan(80);
    expect(ar.map((theme) => theme.id)).toEqual(en.map((theme) => theme.id));
    expect(new Set(ar.map((theme) => theme.id)).size).toBe(ar.length);
    expect(ar.slice(0, THEME_PICKS.length).map((theme) => theme.id)).toEqual(THEME_PICKS);
  });

  it("every theme is free, has a picture, and its edition is one the template takes", async () => {
    for (const theme of await getThemes("en")) {
      expect(theme.price, theme.id).toBeNull();
      expect(theme.shot, theme.id).not.toBeNull();
      expect(templateEditionId(theme.id, theme.edition), theme.id).toBe(theme.edition);
    }
  });

  it("every trade can be picked, shared and finds its theme", async () => {
    const themes = await getThemes("ar");
    const options = nicheOptions(themes, EMPTY_THEME_FILTERS);
    expect(options.length).toBeGreaterThan(60);
    for (const { id, industry, count } of options) {
      const filters = { ...EMPTY_THEME_FILTERS, industries: [industry], niche: id };
      expect(parseThemeFilters(writeThemeFilters(filters), themes), id).toEqual(filters);
      expect(filterThemes(themes, filters, "ar"), id).toHaveLength(count);
    }
  });

  it("a theme is listed by what its pictures show until its trade's own pack is made", async () => {
    const themes = await getThemes("en");
    for (const [id, shown] of Object.entries(THEME_SHOWN_AS)) {
      expect(NICHE_TEMPLATES.find((row) => row.template === id)?.status, id).toBe("own");
      const theme = themes.find((entry) => entry.id === id)!;
      expect([theme.category, theme.niches[0]?.id ?? null], id).toEqual([shown.category, shown.niche]);
    }
  });

  it("a search works in either language on both sites", async () => {
    for (const locale of ["ar", "en"]) {
      const find = async (q: string) => filterThemes(await getThemes(locale), { ...EMPTY_THEME_FILTERS, q }, locale).map((theme) => theme.id);
      expect(await find("فستان")).toContain("fashion-luxe");
      expect(await find("perfume")).toContain("perfumes-bold");
      expect(await find("شنط")).toContain("shanta");
    }
  });

  it("the industries menu has every industry with a theme", async () => {
    const used = new Set((await getThemes("en")).map((theme) => theme.category));
    const menu = await getThemeIndustries("en");
    expect(new Set(menu.map((item) => item.code))).toEqual(used);
    expect(new Set(menu.map((item) => item.path)).size).toBe(menu.length);
  });
});
