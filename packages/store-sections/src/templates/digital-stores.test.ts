/**
 * The five digital-products store themes built together (ROADMAP F-161):
 * Sabbora (courses), Warraq (e-books), Mastara (design templates), Ajenda
 * (planners) and Naghma (audio). The Liquid template checks, the quality bar's
 * home, their bespoke sections, and what a shop that sells files must not
 * promise. Not released: `released: false` goes when their photos are uploaded.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../code/from-tree/store.test-lib";
import { contrastRatio } from "../core/palette";
import { testLiquidTemplate } from "./_liquid.test-lib";
import { AJENDA } from "./ajenda";
import { month } from "./ajenda/sections/month";
import { weekHero } from "./ajenda/sections/hero";
import { composeSection, kitSections, type KitSection } from "./kit/compose";
import { homeOf, shownProducts } from "./kit/home.test-lib";
import { MASTARA } from "./mastara";
import { canvasHero } from "./mastara/sections/hero";
import { sizes } from "./mastara/sections/sizes";
import { NAGHMA } from "./naghma";
import { waveHero } from "./naghma/sections/hero";
import { tracks } from "./naghma/sections/tracks";
import { SABBORA } from "./sabbora";
import { boardHero } from "./sabbora/sections/hero";
import { outline } from "./sabbora/sections/outline";
import { testThemeHome } from "./theme-home.test-lib";
import { WARRAQ } from "./warraq";
import { bookHero } from "./warraq/sections/hero";
import { shelf } from "./warraq/sections/shelf";

const GRIDS = ["products", "products-category-carousel", "products-grid"];
const THEMES = [
  { theme: SABBORA, home: ["hero", "collections", "products", "outline", "products-category-carousel", "steps", "products-grid", "newsletter"] },
  { theme: WARRAQ, home: ["hero", "collections", "shelf", "products", "story", "products-category-carousel", "steps", "products-grid", "newsletter"] },
  { theme: MASTARA, home: ["hero", "collections", "products", "sizes", "products-grid", "features", "products-category-carousel", "steps", "newsletter"] },
  { theme: AJENDA, home: ["hero", "collections", "products-category-carousel", "month", "products", "steps", "products-grid", "newsletter"] },
  { theme: NAGHMA, home: ["hero", "collections", "tracks", "products", "story", "products-category-carousel", "steps", "products-grid", "newsletter"] },
];

describe.each(THEMES)("$theme.key", ({ theme, home }) => {
  // What a store keeps on apply: the hero and every section that lists its own records.
  testLiquidTemplate(theme, { released: false, homeEssentials: home.filter((id) => ["hero", "collections", "shelf", "tracks", ...GRIDS].includes(id)) });
  testThemeHome(theme, { home });

  it("fills its category row with three products no grid shows", () => {
    const sections = homeOf(theme);
    const of = (id: string) => shownProducts(theme, sections.find((s) => s.id === `${theme.key}-${id}`)!);
    const row = of("products-category-carousel").slice(-3);
    expect(row).toHaveLength(3);
    for (const title of row) expect([...of("products"), ...of("products-grid")]).not.toContain(title);
  });

  it("promises no delivery time, cash on delivery, lifetime access, certificate, refund or rating", () => {
    const text = JSON.stringify(theme.config());
    expect(text).not.toMatch(/فورًا|خلال \d|ضمان|استرداد|مدى الحياة|شهادة معتمدة|instantly|lifetime|guarantee|refund|certificate/i);
    for (const product of theme.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

it("gives each theme its own colours and type pair", () => {
  const looks = THEMES.map(({ theme }) => theme.config().designSystem);
  expect(new Set(looks.map((d) => d.colors.primary)).size).toBe(THEMES.length);
  expect(new Set(looks.map((d) => `${d.typography.headingFont}/${d.typography.bodyFont}`)).size).toBe(THEMES.length);
});

it("keeps the fixed text colours legible on the accents they sit on", () => {
  const accent = (t: typeof SABBORA) => t.config().designSystem.colors.accent!;
  expect(contrastRatio("#14251e", accent(SABBORA))).toBeGreaterThanOrEqual(7);
  expect(contrastRatio("#ffffff", accent(WARRAQ))).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(accent(WARRAQ), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio("#1b2733", accent(AJENDA))).toBeGreaterThanOrEqual(7);
  expect(contrastRatio("#1b1016", accent(NAGHMA))).toBeGreaterThanOrEqual(7);
});

const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const SECTIONS: [string, KitSection][] = [
  ["sabbora hero", boardHero()], ["sabbora outline", outline()], ["warraq hero", bookHero()], ["warraq shelf", shelf()], ["mastara hero", canvasHero()],
  ["mastara sizes", sizes()], ["ajenda hero", weekHero()], ["ajenda month", month()], ["naghma hero", waveHero()], ["naghma tracks", tracks()],
];

it.each(SECTIONS)("%s: within the limits, scoped CSS, logical properties, no script", (_name, make) => {
  expect(Buffer.byteLength(composeSection(make), "utf8")).toBeLessThan(60 * 1024);
  expect(drawCode(kitSections("t")("x", make).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
  expect(make.css).not.toMatch(LOGICAL);
  expect(make.markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
});
