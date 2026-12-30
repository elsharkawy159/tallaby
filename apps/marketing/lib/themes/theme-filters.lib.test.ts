import { describe, expect, it } from "vitest";
import { TEMPLATE_STYLES, THEME_COLORS as SOURCE_COLORS, THEME_FEATURES as SOURCE_FEATURES } from "@workspace/store-sections/templates";
import {
  EMPTY_THEME_FILTERS,
  THEME_COLORS,
  THEME_FEATURES,
  THEME_STYLES,
  activeFilterCount,
  facetCounts,
  facetOptions,
  filterThemes,
  nicheOptions,
  parseThemeFilters,
  pickNiche,
  themeSearchText,
  toggleIndustry,
  toggleOption,
  writeThemeFilters,
  type ThemeFilters,
} from "./theme-filters.lib";
import type { ThemeListItem } from "./themes.types";

function theme(id: string, category: ThemeListItem["category"], facts: Partial<ThemeListItem["facts"]>, niche?: { id: string; ar: string; en: string }, more: Partial<ThemeListItem> = {}): ThemeListItem {
  return {
    id,
    category,
    name: id,
    sortOrder: 0,
    shot: null,
    edition: null,
    facts: { styles: [], features: [], color: "black", ...facts },
    niches: niche ? [{ id: niche.id, name: niche.en }] : [],
    search: themeSearchText([id, niche?.ar, niche?.en]),
    releasedAt: null,
    rating: null,
    ...more,
  };
}

const themes: ThemeListItem[] = [
  theme("Classic", "ge", { styles: ["classic", "minimal"], features: ["slider"], color: "teal" }, undefined, { sortOrder: 1 }),
  theme("Hareer", "fa", { styles: ["luxe"], features: ["video", "movingBar"], color: "black" }, { id: "dresses", ar: "فساتين", en: "Dresses" }, { sortOrder: 5 }),
  theme("Vella", "fa", { styles: ["minimal"], features: ["video"], color: "black" }, { id: "lingerie", ar: "ملابس نوم", en: "Sleepwear" }, { sortOrder: 9 }),
  theme("Glow", "be", { styles: ["luxe", "minimal"], features: ["newsletter"], color: "pink" }, { id: "skincare", ar: "العناية بالبشرة", en: "Skincare" }, { sortOrder: 3 }),
  theme("Garagy", "au", { styles: ["bold"], features: ["slider", "newsletter"], color: "red" }, { id: "car-care", ar: "أدوات العناية بالسيارة", en: "Car care" }, { sortOrder: 7 }),
];

const with_ = (patch: Partial<ThemeFilters>): ThemeFilters => ({ ...EMPTY_THEME_FILTERS, ...patch });
const ids = (filters: Partial<ThemeFilters>, locale = "en") => filterThemes(themes, with_(filters), locale).map((entry) => entry.id);

it("lists the same options as the theme facts", () => {
  expect(THEME_STYLES).toEqual(TEMPLATE_STYLES);
  expect(THEME_COLORS).toEqual(SOURCE_COLORS);
  expect(THEME_FEATURES).toEqual(SOURCE_FEATURES);
});

describe("parseThemeFilters", () => {
  it("reads every group, once each and in the lists' order", () => {
    expect(parseThemeFilters("?q=%20night%20&industry=be,fa,fa&style=minimal,luxe&color=pink&feature=newsletter,video&sort=newest", themes)).toEqual({
      q: "night",
      industries: ["fa", "be"],
      niche: null,
      styles: ["luxe", "minimal"],
      colors: ["pink"],
      features: ["video", "newsletter"],
      sort: "newest",
    });
  });

  it("drops unknown values", () => {
    expect(parseThemeFilters("?industry=zz,all&niche=nope&style=x&color=beige&feature=popup&sort=price&page=3&q=", themes)).toEqual(EMPTY_THEME_FILTERS);
  });

  it("a trade pins its industry, and one from another industry is dropped", () => {
    expect(parseThemeFilters("?niche=skincare", themes)).toEqual(with_({ industries: ["be"], niche: "skincare" }));
    expect(parseThemeFilters("?industry=fa,be&niche=skincare", themes)).toEqual(with_({ industries: ["be"], niche: "skincare" }));
    expect(parseThemeFilters("?industry=fa&niche=skincare", themes)).toEqual(with_({ industries: ["fa"] }));
  });

  it("cuts a very long search", () => {
    expect(parseThemeFilters(`?q=${"a".repeat(500)}`, themes).q).toHaveLength(80);
  });
});

describe("writeThemeFilters", () => {
  it("writes nothing for no filters", () => {
    expect(writeThemeFilters(EMPTY_THEME_FILTERS).toString()).toBe("");
  });

  it.each<ThemeFilters>([
    EMPTY_THEME_FILTERS,
    with_({ industries: ["be"], niche: "skincare" }),
    { q: "ملابس نوم & more", industries: ["fa", "be"], niche: null, styles: ["luxe", "bold"], colors: ["teal", "pink"], features: ["slider", "shopTheLook"], sort: "name" },
  ])("parse(write(x)) = x", (filters) => {
    expect(parseThemeFilters(writeThemeFilters(filters), themes)).toEqual(filters);
    expect(parseThemeFilters(`?${writeThemeFilters(filters)}`, themes)).toEqual(filters);
  });

  it("trims the search", () => {
    expect(writeThemeFilters(with_({ q: "  bags " })).toString()).toBe("q=bags");
    expect(writeThemeFilters(with_({ q: "   " })).toString()).toBe("");
  });
});

describe("filterThemes", () => {
  // The default order is the most updated first (owner, 2026-12-08).
  it("any of a group, all of the groups", () => {
    expect(ids({ styles: ["luxe", "bold"] })).toEqual(["Garagy", "Hareer", "Glow"]);
    expect(ids({ styles: ["luxe", "bold"], features: ["newsletter"] })).toEqual(["Garagy", "Glow"]);
    expect(ids({ styles: ["luxe", "bold"], features: ["newsletter"], colors: ["red"], industries: ["au", "be"] })).toEqual(["Garagy"]);
    expect(ids({ features: ["video", "slider"] })).toEqual(["Vella", "Garagy", "Hareer", "Classic"]);
  });

  it("a trade lists its own themes", () => {
    expect(ids({ industries: ["fa"], niche: "dresses" })).toEqual(["Hareer"]);
  });

  it("nothing matches", () => {
    expect(ids({ industries: ["be"], colors: ["red"] })).toEqual([]);
    expect(ids({ q: "zzz" })).toEqual([]);
  });

  it("sorts, the most updated first by default (owner, 2026-12-08)", () => {
    expect(EMPTY_THEME_FILTERS.sort).toBe("newest");
    expect(ids({})).toEqual(["Vella", "Garagy", "Hareer", "Glow", "Classic"]);
    expect(ids({ sort: "featured" })).toEqual(["Classic", "Hareer", "Vella", "Glow", "Garagy"]);
    expect(ids({ sort: "name" })).toEqual(["Classic", "Garagy", "Glow", "Hareer", "Vella"]);
  });

  it("newest: the last added or given a new version first, then a higher sortOrder, undated last", () => {
    const dated = { Classic: "2026-12-04", Glow: "2026-12-05", Hareer: "2026-11-26", Garagy: "2026-11-26" } as Record<string, string>;
    const list = themes.map((item) => ({ ...item, releasedAt: dated[item.id] ?? null }));
    expect(filterThemes(list, { ...EMPTY_THEME_FILTERS, sort: "newest" }, "en").map(({ id }) => id)).toEqual(["Glow", "Classic", "Garagy", "Hareer", "Vella"]);
  });
});

describe("search", () => {
  it("finds names and trades in both languages", () => {
    expect(ids({ q: "VELLA" })).toEqual(["Vella"]);
    expect(ids({ q: "dress" })).toEqual(["Hareer"]);
    expect(ids({ q: "فساتين" })).toEqual(["Hareer"]);
    expect(ids({ q: "  ملابس   نوم " })).toEqual(["Vella"]);
  });

  it("ignores tatweel, harakat, hamza and taa marbuta forms and the article", () => {
    expect(ids({ q: "فســـاتِين" })).toEqual(["Hareer"]);
    expect(ids({ q: "الفساتين" })).toEqual(["Hareer"]);
    expect(ids({ q: "ادوات" })).toEqual(["Garagy"]);
    expect(ids({ q: "إدوات السياره" })).toEqual(["Garagy"]);
    expect(ids({ q: "بشره" })).toEqual(["Glow"]);
  });

  it("a whole word wins over the start of another: car is not skin care", () => {
    const skin = theme("Pure", "be", {}, { id: "skin", ar: "بشرة", en: "Skin care, body cards" });
    const found = (q: string) => filterThemes([...themes, skin], with_({ q }), "en").map((entry) => entry.id);
    expect(found("car")).toEqual(["Garagy"]);
    expect(found("ca")).toEqual(["Garagy", "Pure"]);
    expect(found("card")).toEqual(["Pure"]);
    expect(found("dress")).toEqual(["Hareer"]);
  });

  it("every word must match, and punctuation alone is no search", () => {
    expect(ids({ q: "dresses red" })).toEqual([]);
    expect(ids({ q: " - " })).toHaveLength(themes.length);
  });

  it("narrows with the filters", () => {
    expect(ids({ q: "العناية", industries: ["be"] })).toEqual(["Glow"]);
  });
});

describe("facetCounts", () => {
  it("ignores the group's own choices and applies the others", () => {
    const counts = facetCounts(themes, with_({ styles: ["luxe"], features: ["video"] }));
    expect(counts.styles).toMatchObject({ luxe: 1, minimal: 1, bold: 0 });
    expect(counts.features).toMatchObject({ video: 1, movingBar: 1, newsletter: 1, slider: 0 });
    expect(counts.colors).toMatchObject({ black: 1, pink: 0 });
    expect(counts.industries).toMatchObject({ fa: 1, be: 0 });
  });

  it("applies the search, and an industry's count ignores the picked trade", () => {
    expect(facetCounts(themes, with_({ q: "العناية" })).industries).toMatchObject({ fa: 0, be: 1, au: 1 });
    const counts = facetCounts(themes, with_({ industries: ["fa"], niche: "dresses" }));
    expect(counts.industries).toMatchObject({ fa: 2, be: 1, au: 1, ge: 1 });
    expect(counts.styles).toMatchObject({ luxe: 1, minimal: 0 });
  });
});

describe("options", () => {
  it("hides an option no theme has and a group with one option", () => {
    expect(facetOptions(themes).colors).toEqual(["black", "red", "teal", "pink"]);
    expect(facetOptions(themes).styles).toEqual(["luxe", "bold", "minimal", "classic"]);
    expect(facetOptions(themes.slice(1, 3)).industries).toEqual([]);
    expect(facetOptions(themes.slice(1, 3)).colors).toEqual([]);
  });

  it("trades follow the picked industries and count with the other groups", () => {
    expect(nicheOptions(themes, EMPTY_THEME_FILTERS).map((option) => option.id)).toEqual(["dresses", "lingerie", "skincare", "car-care"]);
    expect(nicheOptions(themes, with_({ industries: ["fa"], niche: "dresses", styles: ["minimal"] }))).toEqual([
      { id: "dresses", name: "Dresses", industry: "fa", count: 0, search: "hareer فساتين dresses" },
      { id: "lingerie", name: "Sleepwear", industry: "fa", count: 1, search: "vella ملابس نوم sleepwear" },
    ]);
  });
});

describe("changes", () => {
  it("toggles an industry in order and drops the trade", () => {
    const picked = with_({ industries: ["fa"], niche: "dresses", styles: ["luxe"] });
    expect(toggleIndustry(picked, "be")).toEqual(with_({ industries: ["fa", "be"], styles: ["luxe"] }));
    expect(toggleIndustry(picked, "fa")).toEqual(with_({ styles: ["luxe"] }));
  });

  it("picks and clears a trade", () => {
    expect(pickNiche(with_({ industries: ["fa", "be"] }), { id: "skincare", industry: "be" })).toEqual(with_({ industries: ["be"], niche: "skincare" }));
    expect(pickNiche(with_({ industries: ["be"], niche: "skincare" }), null)).toEqual(with_({ industries: ["be"] }));
  });

  it("toggles the other groups in order and counts what is picked", () => {
    const filters = toggleOption(toggleOption(EMPTY_THEME_FILTERS, "colors", "pink"), "colors", "red");
    expect(filters.colors).toEqual(["red", "pink"]);
    expect(toggleOption(filters, "colors", "pink").colors).toEqual(["red"]);
    expect(activeFilterCount(with_({ ...filters, industries: ["be"], niche: "skincare", q: "x" }))).toBe(3);
  });
});
