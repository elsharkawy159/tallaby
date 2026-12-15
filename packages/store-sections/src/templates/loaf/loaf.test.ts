/**
 * Loaf (`loaf`) as a Liquid theme on the kit (plan task 10): the Liquid
 * template checks, the home order of the quality bar, the products grid rule,
 * what makes it a different theme from Hareer and Pure, and the bakery pack
 * through its binds.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { EDITIONS, getEdition, themeShopName } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { validateEdition } from "../editions/validate";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import type { TemplateDefinition } from "../types";
import { LOAF } from "./index";

testLiquidTemplate(LOAF);

const BAKERY = getEdition("bakery")!;
const local = localOf("loaf");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const siteText = (template: TemplateDefinition) => JSON.stringify({ config: template.config(), demo: template.demo, pageNames: template.pageNames });
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const byId = (template: TemplateDefinition, id: string) => homeOf(template).find((section) => local(section) === id)!;

describe("loaf is the bakery niche's Liquid theme", () => {
  it("keeps its key, industry and niche row, and takes the bakery pack", () => {
    expect(getCodeTemplate("loaf")).toBe(LOAF);
    expect(LOAF.key).toBe("loaf");
    expect(LOAF.category).toBe("food");
    expect(isEditionReady("loaf")).toBe(true);
    expect(nicheTemplateFor("bakery")).toMatchObject({ template: "loaf", edition: "bakery", status: "ready" });
    expect(BAKERY.looks).toContain("loaf");
    expect(validateEdition(BAKERY, LOAF)).toEqual([]);
  });

  it("builds its home as Liquid: header, footer and every kit section, the library designs between them", () => {
    const config = LOAF.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(homeOf(LOAF).map(local)).toEqual(["hero", "collections", "products", "story", "products-category-carousel", "steps", "products-grid", "newsletter"]);
    expect(homeOf(LOAF).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("swaps the demo shop's name only in the footer line and the about text", () => {
    expect(themeShopName("loaf", "bakery")).toEqual({
      demo: BAKERY.demo.store.name,
      targets: [
        { section: "loaf-footer", setting: "about" },
        { section: "loaf-about", setting: "text" },
      ],
    });
  });

  it("shows no rating, review count or other invented figure in its own demo", () => {
    for (const product of LOAF.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("it is neither Hareer nor Pure in other colours", () => {
  const others = [getCodeTemplate("fashion-luxe")!, getCodeTemplate("pure")!];
  const card = (template: TemplateDefinition) => codeSettings(homeOf(template).find((s) => localOf(template.key)(s) === "products")!).card_style;
  const ds = (template: TemplateDefinition) => template.config().designSystem;

  it("uses the remaining header, footer and hero: minimal, line and full", () => {
    const loaf = themeKitParts("loaf")!;
    expect(loaf).toEqual({ header: "minimal", footer: "line", hero: "full" });
    for (const other of others) for (const part of ["header", "footer", "hero"] as const) expect(loaf[part], `${other.key} ${part}`).not.toBe(themeKitParts(other.key)![part]);
  });

  it("uses another card, category tiles, shape and type, and another home order", () => {
    expect(card(LOAF)).toBe("framed");
    for (const other of others) {
      expect(card(other), other.key).not.toBe("framed");
      // The category tiles' look is a setting since F-146f.
      expect(codeSettings(homeOf(other)[1]!).label, other.key).not.toBe("on");
      expect(ds(LOAF).spacing.borderRadius, other.key).not.toBe(ds(other).spacing.borderRadius);
      expect(ds(LOAF).typography.headingFont, other.key).not.toBe(ds(other).typography.headingFont);
      expect(ds(LOAF).colors.primary, other.key).not.toBe(ds(other).colors.primary);
      expect(homeOf(LOAF).map(local), other.key).not.toEqual(homeOf(other).map(localOf(other.key)));
    }
    expect(codeSettings(homeOf(LOAF)[1]!).label).toBe("on");
    expect(source(homeOf(LOAF)[1]!)).toContain("cg--label-{{ s.label }}");
    expect(ds(LOAF).spacing.borderRadius).toBeGreaterThanOrEqual(24);
  });

  it("opens with the full hero: the photo edge to edge under the scrim, a tall crop on a phone", () => {
    expect(source(homeOf(LOAF)[0]!)).toContain("hr--full");
    for (const template of [LOAF, applyEdition(LOAF, BAKERY)]) {
      const hero = codeSettings(homeOf(template)[0]!);
      expect(hero.image, template.edition ?? "own").toBeTruthy();
      expect(hero.image_tall, template.edition ?? "own").toBeTruthy();
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(LOAF).map(local);

  it("has at most 9 sections: one hero first, the categories second, the newsletter last", () => {
    expect(ids.length).toBeLessThanOrEqual(9);
    expect(ids[0]).toBe("hero");
    expect(ids.filter((id) => id.startsWith("hero"))).toEqual(["hero"]);
    expect(ids[1]).toBe("collections");
    expect(ids.at(-1)).toBe("newsletter");
  });

  it("has a real products grid: the library grid, 4 across on a computer, 2 on a tablet and a phone", () => {
    const node = walk(byId(LOAF, "products-grid").componentTree).find((n) => n.type === "productList")!;
    expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
    expect(node.style?.columns).toBe(4);
    expect(node.breakpointStyles?.tablet?.columns).toBe(2);
    expect(node.breakpointStyles?.mobile?.columns).toBe(2);
  });

  it("says how to order in four numbered steps true for every store, in both languages", () => {
    const settings = codeSettings(byId(LOAF, "steps"));
    for (const n of [1, 2, 3, 4]) {
      const title = settings[`title_${n}`] as { ar: string; en: string };
      expect(title.ar && title.en, `step ${n}`).toBeTruthy();
    }
    expect((settings.heading as { en: string }).en).toBe("How to order");
    // The same steps with the pack: they are the theme's neutral words, never a pack's offer list.
    expect(codeSettings(byId(applyEdition(LOAF, BAKERY), "steps")).title_3).toEqual(settings.title_3);
  });
});

/** True when a section draws a photo: a kit section with an image set, or a library design with one. */
const hasPhoto = (section: SectionInstance) =>
  isLiquidSection(section) ? Boolean(codeSettings(section).image) : walk(section.componentTree).some((n) => n.type === "image" && n.props.src);

describe.each([
  ["its own content", LOAF],
  ["the bakery pack", applyEdition(LOAF, BAKERY)],
] as const)("the home does not repeat itself, with %s", (_name, template) => {
  const sections = homeOf(template);
  const ids = sections.map(local);

  it("puts a section with a photo between any two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at.length).toBeGreaterThanOrEqual(2);
    for (let n = 1; n < at.length; n++) expect(sections.slice(at[n - 1]! + 1, at[n]).some(hasPhoto), `${ids[at[n - 1]!]} then ${ids[at[n]!]}`).toBe(true);
  });

  it("the main grid and the library grid show four products each, none twice", () => {
    const main = shownProducts(template, byId(template, "products"));
    const grid = shownProducts(template, byId(template, "products-grid"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(grid.filter((title) => main.includes(title))).toEqual([]);
  });

  it("the category rail opens with none of the main grid's products, nor the library grid's first", () => {
    const rail = shownProducts(template, byId(template, "products-category-carousel"));
    const grid = shownProducts(template, byId(template, "products-grid"));
    expect(rail.length).toBeGreaterThanOrEqual(3);
    expect(shownProducts(template, byId(template, "products"))).not.toContain(rail[0]);
    expect(rail[0]).not.toBe(grid[0]);
  });

  it("no two adjacent sections share a title", () => {
    const titles = sections.map((section) => titleOf(template, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("with the bakery pack", () => {
  const applied = applyEdition(LOAF, BAKERY);
  const text = siteText(applied);

  it("shows a different product in every list: the rail shares none with the main grid, one with the library grid (not its first)", () => {
    const [main, rail, grid] = ["products", "products-category-carousel", "products-grid"].map((id) => shownProducts(applied, byId(applied, id))) as [string[], string[], string[]];
    expect(rail).toHaveLength(3);
    expect(rail.filter((title) => main.includes(title))).toEqual([]);
    expect(rail.filter((title) => grid.includes(title)).length).toBeLessThanOrEqual(1);
    expect(grid.indexOf(rail[0]!)).toBe(-1);
  });

  it("shows the pack's shop, copy and photos, its banner photo over the steps", () => {
    expect(applied.edition).toBe("bakery");
    for (const word of ["Forn", "فرن", BAKERY.photos.story, BAKERY.photos.hero.wide, BAKERY.photos.hero.tall]) expect(text, word).toContain(word);
    expect(codeSettings(byId(applied, "steps")).image).toBe(BAKERY.photos.banner);
    expect(applied.config().designSystem.spacing.productStage).toEqual(BAKERY.productStage);
  });

  it("leaves none of the theme's own demo store", () => {
    expect(/(^|[^؀-ۿ])لوف آند كو([^؀-ۿ]|$)/.test(text)).toBe(false);
    for (const word of ["Loaf & Co", "30890566", "27418961", "28354523", "8633662", "20002837", "34800842", "20200307", "38433899"]) expect(text.includes(word), word).toBe(false);
  });

  it("leaves no other niche's shop", () => {
    for (const pack of EDITIONS.filter((edition) => edition.niche !== "bakery")) {
      for (const name of [pack.demo.store.name.en, pack.demo.store.name.ar]) expect(text.includes(`"${name}`) || text.includes(` ${name} `), `${pack.niche}: ${name}`).toBe(false);
    }
  });

  it("carries no offer or discount copy, and every bound text in both languages", () => {
    for (const template of [LOAF, applied]) {
      const config = template.config();
      for (const section of [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
        const props = section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
        for (const value of [...Object.values(props.settings), ...props.blocks.flatMap((block) => Object.values(block.settings))]) {
          if (typeof value !== "object" || value === null || !("ar" in value)) continue;
          const { ar, en } = value as { ar: string; en: string };
          expect(OFFER_COPY.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
          expect(!ar === !en, `${section.id}: ${ar} / ${en}`).toBe(true);
        }
      }
    }
  });

  it("says nothing the bakery's list can no longer show (no tabs, no ratings)", () => {
    expect(text).not.toMatch(/top rated|الأعلى تقييم/i);
  });
});
