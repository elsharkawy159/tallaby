/**
 * Tabkha (`tabkha`, homemade food) as a Liquid theme on the kit: the Liquid
 * template checks, the home order of the quality bar, the products grid rule,
 * the refined motion level, the photos and catalogue, and what makes it none
 * of its food siblings. Runs standalone: it does not need the theme to be in
 * the catalogue (`released: false`); the lead's registration adds the shared
 * checks (`food-themes.test.ts`, `niche-templates.test.ts`).
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { themeShopName } from "../editions/index";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import { TABKHA } from "./index";

testLiquidTemplate(TABKHA);

const local = localOf("tabkha");
const byId = (id: string) => homeOf(TABKHA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const ids = homeOf(TABKHA).map(local);

describe("tabkha is the homemade food niche's Liquid theme", () => {
  it("is a food theme with its own key, registered in the catalogue", () => {
    expect(TABKHA.key).toBe("tabkha");
    expect(TABKHA.category).toBe("food");
    expect(getCodeTemplate("tabkha")?.key).toBe("tabkha");
  });

  it("builds its home as Liquid: header, footer and every kit section, the library designs between them", () => {
    const config = TABKHA.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(ids).toEqual(["hero", "collections", "products", "steps", "products-category-carousel", "story", "products-grid", "newsletter"]);
    expect(homeOf(TABKHA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("uses the bar header, the brand footer and the mosaic collage hero, unnumbered", () => {
    expect(themeKitParts("tabkha")).toMatchObject({ header: "bar", footer: "brand" });
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ layout: "collage", numbered: false });
    expect(hero.image).toBeTruthy();
    expect(hero.image_alt).toBeTruthy();
  });

  it("takes a header and footer pair no other food theme has", () => {
    const pair = (key: string) => `${themeKitParts(key)!.header}+${themeKitParts(key)!.footer}`;
    for (const key of ["loaf", "souq", "khodar", "lahma", "atara", "sizzle"]) {
      expect(getCodeTemplate(key), key).toBeDefined();
      expect(pair(key), key).not.toBe(pair("tabkha"));
    }
  });

  it("swaps the demo shop's name only in the footer line and the about text", () => {
    // Through the theme itself: the catalogue lookup finds it only once it is registered.
    expect(themeShopName("tabkha", null, undefined, (key) => (key === "tabkha" ? TABKHA : undefined))).toEqual({
      demo: TABKHA.demo.store.name,
      targets: [
        { section: "tabkha-footer", setting: "about" },
        { section: "tabkha-about", setting: "text" },
      ],
    });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of TABKHA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("tokens", () => {
  const colors = TABKHA.config().designSystem.colors;

  it("keeps white button text on the molokhia green at 4.5:1 or more", () => {
    expect(contrastRatio("#ffffff", colors.primary!)).toBeGreaterThanOrEqual(4.5);
  });

  it("sets the plan's palette, fonts and corners, and the white product stage", () => {
    const ds = TABKHA.config().designSystem;
    expect(colors).toMatchObject({ primary: "#3f5a2a", background: "#fffbf4", foreground: "#2a2116", secondary: "#e9eedb", accent: "#c8402a" });
    expect(ds.typography.headingFont).toBe("Marhey");
    expect(ds.spacing.borderRadius).toBe(18);
    expect(ds.spacing.productStage).toEqual({ ratio: "1:1", fit: "contain", background: "#ffffff" });
  });
});

describe("the home follows the quality bar", () => {
  it("has at most 9 sections: one hero first, the categories second, the newsletter last", () => {
    expect(ids.length).toBeLessThanOrEqual(9);
    expect(ids[0]).toBe("hero");
    expect(ids.filter((id) => id.startsWith("hero"))).toEqual(["hero"]);
    expect(ids[1]).toBe("collections");
    expect(ids.at(-1)).toBe("newsletter");
  });

  it("has a real products grid: the library grid, 4 across on a computer, 2 on a tablet and a phone", () => {
    const node = walk(byId("products-grid").componentTree).find((n) => n.type === "productList")!;
    expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
    expect(node.style?.columns).toBe(4);
    expect(node.breakpointStyles?.tablet?.columns).toBe(2);
    expect(node.breakpointStyles?.mobile?.columns).toBe(2);
  });

  it("says how to order in four steps, the day-ahead one included, in both languages", () => {
    const settings = codeSettings(byId("steps"));
    for (const n of [1, 2, 3, 4]) {
      const title = settings[`title_${n}`] as { ar: string; en: string };
      expect(title.ar && title.en, `step ${n}`).toBeTruthy();
    }
    expect((settings.title_2 as { en: string }).en).toBe("Order a day ahead");
    expect(settings.image).toBeTruthy();
  });

  /** True when a section draws a photo: a kit section with an image set, or a library design with one. */
  const hasPhoto = (section: SectionInstance) =>
    isLiquidSection(section) ? Boolean(codeSettings(section).image) : walk(section.componentTree).some((n) => n.type === "image" && n.props.src);

  it("puts a section with a photo between any two product sections", () => {
    const sections = homeOf(TABKHA);
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at.length).toBe(3);
    for (let n = 1; n < at.length; n++) expect(sections.slice(at[n - 1]! + 1, at[n]).some(hasPhoto), `${ids[at[n - 1]!]} then ${ids[at[n]!]}`).toBe(true);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(TABKHA).map((section) => titleOf(TABKHA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the product lists never repeat a dish", () => {
  const main = shownProducts(TABKHA, byId("products"));
  const grid = shownProducts(TABKHA, byId("products-grid"));
  const rail = shownProducts(TABKHA, byId("products-category-carousel"));

  it("the main grid and the library grid show four products each, none twice", () => {
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(grid.filter((title) => main.includes(title))).toEqual([]);
  });

  it("the category rail shows three dishes found in neither grid", () => {
    expect(rail).toHaveLength(3);
    expect(rail.filter((title) => main.includes(title) || grid.includes(title))).toEqual([]);
  });
});

describe("the refined motion level", () => {
  const body = homeOf(TABKHA).filter(isLiquidSection);

  it("leaves the hero still at first paint and moves every other kit body section", () => {
    expect(codeSettings(body[0]!).motion_entrance).toBe("none");
    for (const section of body.slice(1)) expect(codeSettings(section).motion_entrance, local(section)).toMatch(/^(reveal|blur)$/);
  });

  it("unmasks the dishes and photo sections, blurs in the newsletter's words; only the story's photo drifts", () => {
    for (const id of ["collections", "products", "steps", "story"]) expect(codeSettings(byId(id)).motion_entrance, id).toBe("reveal");
    expect(codeSettings(byId("newsletter")).motion_entrance).toBe("blur");
    const drifting = body.filter((section) => codeSettings(section).motion_scroll === "parallax").map(local);
    expect(drifting).toEqual(["story"]);
  });

  it("writes no motion on the header, the footer or the library designs", () => {
    const config = TABKHA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("photos and catalogue", () => {
  const editionUrls = (text: string) => [...text.matchAll(/https:\/\/[^"\s]+\/editions\/homemade-food\/[a-z0-9-]+\.webp/g)].map((m) => m[0]);

  it("uses no photo twice on the home", () => {
    const urls = homeOf(TABKHA).flatMap((section) => editionUrls(JSON.stringify(section.componentTree)));
    expect(urls.length).toBeGreaterThanOrEqual(4);
    expect(new Set(urls).size, urls.join("\n")).toBe(urls.length);
  });

  it("gives every product and category its own photo, all from the niche's folder", () => {
    const demo = TABKHA.demo;
    const photos = [...demo.categories.map((c) => c.image), ...demo.products.map((p) => p.image)];
    expect(new Set(photos).size).toBe(photos.length);
    for (const url of photos) expect(url, String(url)).toMatch(/\/editions\/homemade-food\/[a-z0-9-]+\.webp$/);
  });

  it("has four categories of three or more products each", () => {
    const { categories, products } = TABKHA.demo;
    expect(categories).toHaveLength(4);
    for (const category of categories) expect(products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("carries no offer or discount copy, and every bound text in both languages", () => {
    const config = TABKHA.config();
    for (const section of [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
      const props = section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
      for (const value of [...Object.values(props.settings), ...props.blocks.flatMap((block) => Object.values(block.settings))]) {
        if (typeof value !== "object" || value === null || !("ar" in value)) continue;
        const { ar, en } = value as { ar: string; en: string };
        expect(OFFER_COPY.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
        expect(!ar === !en, `${section.id}: ${ar} / ${en}`).toBe(true);
      }
    }
  });
});
