/**
 * Pure (`pure`) as a Liquid theme on the kit (plan task 9): the Liquid
 * template checks, the home order of the quality bar, the products grid rule,
 * what makes it a different theme from Hareer, and the skincare pack through
 * its binds.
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
import { PURE } from "./index";

testLiquidTemplate(PURE);

const SKINCARE = getEdition("skincare")!;
const local = localOf("pure");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const siteText = (template: TemplateDefinition) => JSON.stringify({ config: template.config(), demo: template.demo, pageNames: template.pageNames });
const isProducts = (id: string) => id === "products" || id.startsWith("products-");

describe("pure is the skincare niche's Liquid theme", () => {
  it("keeps its key, industry and niche row, and takes the skincare pack", () => {
    expect(getCodeTemplate("pure")).toBe(PURE);
    expect(PURE.key).toBe("pure");
    expect(PURE.category).toBe("beauty");
    expect(isEditionReady("pure")).toBe(true);
    expect(nicheTemplateFor("skincare")).toMatchObject({ template: "pure", edition: "skincare", status: "ready" });
    expect(SKINCARE.looks).toContain("pure");
    expect(validateEdition(SKINCARE, PURE)).toEqual([]);
  });

  it("builds its home as Liquid: header, footer and every kit section, the library grid between them", () => {
    const config = PURE.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(homeOf(PURE).map(local)).toEqual(["hero", "collections", "promises", "products", "story", "products-category-carousel", "steps", "products-grid", "newsletter"]);
    expect(homeOf(PURE).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("swaps the demo shop's name only in the footer line and the about text", () => {
    expect(themeShopName("pure", "skincare")).toEqual({
      demo: SKINCARE.demo.store.name,
      targets: [
        { section: "pure-footer", setting: "about" },
        { section: "pure-about", setting: "text" },
      ],
    });
  });

  it("shows no rating, review count or other invented figure in its own demo", () => {
    for (const product of PURE.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("it is not Hareer in other colours", () => {
  const hareer = getCodeTemplate("fashion-luxe")!;

  it("uses another header, footer and hero", () => {
    const [pure, luxe] = [themeKitParts("pure")!, themeKitParts("fashion-luxe")!];
    expect(pure).toEqual({ header: "bar", footer: "columns", hero: "split" });
    for (const part of ["header", "footer", "hero"] as const) expect(pure[part], part).not.toBe(luxe[part]);
  });

  it("uses another card, category list, shape and type, and another home order", () => {
    const card = (template: TemplateDefinition, key: string) => codeSettings(homeOf(template).find((s) => localOf(key)(s) === "products")!).card_style;
    expect(card(PURE, "pure")).toBe("shelf");
    expect(card(hareer, "fashion-luxe")).not.toBe("shelf");
    // The category rail is the category grid's `layout: rail` with round tiles since F-146f.
    expect(codeSettings(homeOf(PURE)[1]!)).toMatchObject({ layout: "rail", shape: "circle" });
    expect(codeSettings(homeOf(hareer)[1]!).layout).not.toBe("rail");
    expect(source(homeOf(PURE)[1]!)).toContain('class="cg cg--{{ s.layout }}');
    const ds = (template: TemplateDefinition) => template.config().designSystem;
    expect(ds(PURE).spacing.borderRadius).toBe(20);
    expect(ds(PURE).typography.headingFont).not.toBe(ds(hareer).typography.headingFont);
    expect(homeOf(PURE).map(local)).not.toEqual(homeOf(hareer).map(localOf("fashion-luxe")));
    // The numbered routine is Pure's own section.
    expect(homeOf(hareer).map(localOf("fashion-luxe"))).not.toContain("steps");
  });

  it("opens with the split hero, the photo at the end of the words", () => {
    expect(source(homeOf(PURE)[0]!)).toContain("hr--split hr--media-{{ s.media_side }}");
    expect(codeSettings(homeOf(PURE)[0]!).media_side).toBe("end");
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(PURE).map(local);

  it("has at most 9 sections: one hero first, the categories second, the newsletter last", () => {
    expect(ids.length).toBeLessThanOrEqual(9);
    expect(ids[0]).toBe("hero");
    expect(ids.filter((id) => id.startsWith("hero"))).toEqual(["hero"]);
    expect(ids[1]).toBe("collections");
    expect(ids.at(-1)).toBe("newsletter");
  });

  it("has a real products grid: the library grid, 4 across on a computer, 2 on a tablet and a phone", () => {
    const grid = homeOf(PURE).find((section) => local(section) === "products-grid")!;
    const node = walk(grid.componentTree).find((n) => n.type === "productList")!;
    expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
    expect(node.style?.columns).toBe(4);
    expect(node.breakpointStyles?.tablet?.columns).toBe(2);
    expect(node.breakpointStyles?.mobile?.columns).toBe(2);
  });
});

/** True when a section draws a photo: a kit section with an image set, or a library design with one. */
const hasPhoto = (section: SectionInstance) =>
  isLiquidSection(section) ? Boolean(codeSettings(section).image) : walk(section.componentTree).some((n) => n.type === "image" && n.props.src);

describe.each([
  ["its own content", PURE],
  ["the skincare pack", applyEdition(PURE, SKINCARE)],
] as const)("the home does not repeat itself, with %s", (_name, template) => {
  const sections = homeOf(template);
  const ids = sections.map(local);
  const byId = (id: string) => sections.find((section) => local(section) === id)!;

  it("puts a section with a photo between any two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at.length).toBeGreaterThanOrEqual(2);
    for (let n = 1; n < at.length; n++) expect(sections.slice(at[n - 1]! + 1, at[n]).some(hasPhoto), `${ids[at[n - 1]!]} then ${ids[at[n]!]}`).toBe(true);
  });

  it("the main grid and the library grid show four products each, none twice", () => {
    const main = shownProducts(template, byId("products"));
    const grid = shownProducts(template, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(grid.filter((title) => main.includes(title))).toEqual([]);
  });

  it("the category rail never opens with one of the main grid's products", () => {
    const rail = shownProducts(template, byId("products-category-carousel"));
    expect(rail.length).toBeGreaterThanOrEqual(3);
    expect(shownProducts(template, byId("products"))).not.toContain(rail[0]);
  });

  it("no two adjacent sections share a title", () => {
    const titles = sections.map((section) => titleOf(template, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });

  it("numbers four routine steps", () => {
    const settings = codeSettings(byId("steps"));
    for (const n of [1, 2, 3, 4]) expect((settings[`title_${n}`] as { en: string }).en, `step ${n}`).not.toBe("");
  });
});

describe("with the skincare pack", () => {
  const applied = applyEdition(PURE, SKINCARE);
  const text = siteText(applied);

  it("shows a different product in each list but one: the rail's best seller (each category holds one)", () => {
    const lists = ["products", "products-category-carousel", "products-grid"].map((id) => shownProducts(applied, homeOf(applied).find((s) => local(s) === id)!));
    const [main, rail, grid] = [lists[0]!, lists[1]!, lists[2]!];
    expect(rail).toHaveLength(3);
    expect(rail.filter((title) => grid.includes(title))).toEqual([]);
    expect(rail.filter((title) => main.includes(title))).toHaveLength(1);
  });

  it("shows the pack's shop, copy and photos, its banner photo over the routine", () => {
    expect(applied.edition).toBe("skincare");
    for (const word of ["Lamsa", "لمسة", "Where to start?", "من أين تبدأ؟", SKINCARE.photos.story, SKINCARE.photos.hero.tall]) expect(text, word).toContain(word);
    expect(codeSettings(homeOf(applied).find((s) => local(s) === "steps")!).image).toBe(SKINCARE.photos.banner);
    expect(applied.config().designSystem.spacing.productStage).toEqual(SKINCARE.productStage);
  });

  it("leaves none of the theme's own demo store", () => {
    expect(/(^|[^؀-ۿ])نبتة([^؀-ۿ]|$)/.test(text)).toBe(false);
    for (const word of ["Nabta", "Zamalek", "8101534", "4857813", "7796455", "8049849", "6690232", "6167398", "7691162", "8054400"]) expect(text.includes(word), word).toBe(false);
  });

  it("leaves no other niche's shop", () => {
    for (const pack of EDITIONS.filter((edition) => edition.niche !== "skincare")) {
      for (const name of [pack.demo.store.name.en, pack.demo.store.name.ar]) expect(text.includes(`"${name}`) || text.includes(` ${name} `), `${pack.niche}: ${name}`).toBe(false);
    }
  });

  it("carries no offer or discount copy, and every bound text in both languages", () => {
    for (const template of [PURE, applied]) {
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
});
