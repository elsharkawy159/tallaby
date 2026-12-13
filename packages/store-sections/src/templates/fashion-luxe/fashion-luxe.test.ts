/**
 * Hareer (`fashion-luxe`) as a Liquid theme on the kit (plan task 8): the
 * Liquid template checks, the home order of the quality bar, the products
 * grid rule and the dresses pack through its binds.
 */
import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { collectCatalogQueries } from "../../core/registry";
import { storeSectionRegistry } from "../../render";
import { resolveDemoCatalog } from "../demo-catalog";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { EDITIONS, getEdition, themeShopName } from "../editions/index";
import { TSHIRTS } from "../editions/tshirts.fixture";
import { validateEdition } from "../editions/validate";
import { nicheTemplateFor } from "../editions/niche-templates";
import { OFFER_COPY } from "../no-discounts";
import type { TemplateDefinition } from "../types";
import { FASHION_LUXE } from "./index";

testLiquidTemplate(FASHION_LUXE);

const DRESSES = getEdition("dresses")!;
const home = (template: TemplateDefinition): SectionInstance[] => template.config().pages.find((page) => page.isHome)!.content.sections;
const local = (section: SectionInstance) => section.id.replace(/^fashion-luxe-/, "");
/** Every string a visitor may read in a built site: the Liquid settings and blocks and the library trees, both languages. */
const siteText = (template: TemplateDefinition) => JSON.stringify({ config: template.config(), demo: template.demo, pageNames: template.pageNames });

describe("fashion-luxe is the dresses niche's Liquid theme", () => {
  it("keeps its key, industry and niche row, and takes the dresses pack", () => {
    expect(getCodeTemplate("fashion-luxe")).toBe(FASHION_LUXE);
    expect(FASHION_LUXE.key).toBe("fashion-luxe");
    expect(FASHION_LUXE.category).toBe("fashion");
    expect(isEditionReady("fashion-luxe")).toBe(true);
    expect(nicheTemplateFor("dresses")).toMatchObject({ template: "fashion-luxe", edition: "dresses", status: "ready" });
    expect(DRESSES.looks).toContain("fashion-luxe");
  });

  it("builds its home as Liquid: header, footer and every kit section", () => {
    const config = FASHION_LUXE.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(home(FASHION_LUXE).filter(isLiquidSection).map(local)).toEqual(["hero", "collections", "products", "story", "banner", "promises", "newsletter"]);
  });
});

describe("other packs through the kit's edition path", () => {
  it("validates the dresses pack and the t-shirt fixture pack (the other packages' tests build it on fashion-luxe)", () => {
    for (const pack of [DRESSES, TSHIRTS]) expect(validateEdition(pack, FASHION_LUXE), pack.niche).toEqual([]);
  });

  it("swaps the demo shop's name only in the footer line and the about text", () => {
    expect(themeShopName("fashion-luxe", "dresses")).toEqual({
      demo: DRESSES.demo.store.name,
      targets: [
        { section: "fashion-luxe-footer", setting: "about" },
        { section: "fashion-luxe-about", setting: "text" },
      ],
    });
  });
});

describe("the home follows the quality bar", () => {
  const sections = home(FASHION_LUXE);
  const ids = sections.map(local);

  it("has at most 9 sections: one hero first, the categories second, the newsletter last", () => {
    expect(sections.length).toBeLessThanOrEqual(9);
    expect(ids[0]).toBe("hero");
    expect(ids.filter((id) => id.startsWith("hero"))).toEqual(["hero"]);
    expect(ids[1]).toBe("collections");
    expect(ids.at(-1)).toBe("newsletter");
  });

  it("puts a photo-led section between any two product sections", () => {
    const isProducts = (id: string) => id === "products" || id.startsWith("products-");
    for (let i = 1; i < ids.length; i++) expect(isProducts(ids[i]!) && isProducts(ids[i - 1]!), `${ids[i - 1]} then ${ids[i]}`).toBe(false);
  });

  it("has a real products grid: the library grid, 4 across on a computer and 2 on a phone", () => {
    const grid = sections.find((section) => local(section) === "products-grid")!;
    const list = JSON.stringify(grid.componentTree);
    expect(list).toContain('"type":"productList"');
    const node = (function find(nodes: readonly NonNullable<SectionInstance["componentTree"]>[number][]): NonNullable<SectionInstance["componentTree"]>[number] | undefined {
      for (const n of nodes) {
        if (n.type === "productList") return n;
        const hit = find(n.children ?? []);
        if (hit) return hit;
      }
    })(grid.componentTree!)!;
    expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
    expect(node.style?.columns).toBe(4);
    expect(node.breakpointStyles?.mobile?.columns).toBe(2);
  });
});

const walk = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] => (nodes ?? []).flatMap((n) => [n, ...walk(n.children)]);
const codeSettings = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown> }).settings;

/** The products a home section shows, in order (by title): its lists resolved on the demo catalogue, offset and limit applied. */
function shownProducts(template: TemplateDefinition, section: SectionInstance): string[] {
  const catalog = resolveDemoCatalog(collectCatalogQueries([section], storeSectionRegistry, { codeSections: true }), template.demo, "en");
  const nodes = walk(section.componentTree);
  return Object.entries(catalog.products).flatMap(([id, list]) => {
    const node = nodes.find((n) => n.id === id && n.type === "productList");
    const offset = Number(node?.props.offset ?? 0);
    return list.slice(offset, offset + Number(node?.props.limit ?? list.length)).map((product) => product.title);
  });
}

/** What a section is titled: a kit section's heading, a category row's category. */
function titleOf(template: TemplateDefinition, section: SectionInstance): string | undefined {
  if (isLiquidSection(section)) return (codeSettings(section).heading as { en?: string } | undefined)?.en || undefined;
  const row = walk(section.componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
  return row ? template.demo.categories[Number(row.props.categoryIndex) - 1]?.name.en : undefined;
}

describe.each([
  ["its own content", FASHION_LUXE],
  ["the dresses pack", applyEdition(FASHION_LUXE, getEdition("dresses")!)],
] as const)("the home does not repeat itself, with %s", (_name, template) => {
  const sections = home(template);
  const byId = (id: string) => sections.find((section) => local(section) === id)!;

  it("the main grid and the library grid lead with different products", () => {
    const main = shownProducts(template, byId("products"));
    const grid = shownProducts(template, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(8);
    expect(grid.slice(0, 4).filter((slug) => main.includes(slug))).toEqual([]);
  });

  it("the category rail and the library grid two sections after it lead with different products", () => {
    const rail = shownProducts(template, byId("products-category-carousel"));
    const grid = shownProducts(template, byId("products-grid"));
    expect(rail.length).toBeGreaterThanOrEqual(4);
    expect(grid.slice(0, 4).filter((title) => rail.includes(title))).toEqual([]);
  });

  it("no two adjacent sections share a title", () => {
    const titles = sections.map((section) => titleOf(template, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${local(sections[i - 1]!)} then ${local(sections[i]!)}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the first screen", () => {
  it("sets the editorial photo beside the headline on a computer", () => {
    expect(String((home(FASHION_LUXE)[0]!.componentTree![0]!.children[0]!.props as { source: string }).source)).toContain("hr--editorial hr--beside");
  });
});

describe("with the dresses pack", () => {
  const applied = applyEdition(FASHION_LUXE, DRESSES);
  const text = siteText(applied);

  it("shows the pack's shop, copy and photos", () => {
    expect(applied.edition).toBe("dresses");
    for (const word of ["Dantella", "دانتيلا", "Most-loved dresses", "الفساتين الأكثر طلبًا", DRESSES.photos.story, DRESSES.photos.banner]) expect(text, word).toContain(word);
    expect(applied.config().designSystem.spacing.productStage).toEqual(DRESSES.productStage);
  });

  it("leaves none of the theme's own demo store", () => {
    // As a whole word: «حرير» is inside «تحريري» (editorial).
    expect(/(^|[^؀-ۿ])حرير([^؀-ۿ]|$)/.test(text)).toBe(false);
    for (const word of ["Hareer", "Quiet pieces", "قطع هادئة", "Most-loved pieces", "القطع الأكثر طلبًا", "Garden City", "atelier", "8580858", "7147454", "6461507"]) {
      expect(text.includes(word), word).toBe(false);
    }
  });

  it("leaves no other niche's shop", () => {
    for (const pack of EDITIONS.filter((edition) => edition.niche !== "dresses")) {
      for (const name of [pack.demo.store.name.en, pack.demo.store.name.ar]) expect(text.includes(`"${name}`) || text.includes(` ${name} `), `${pack.niche}: ${name}`).toBe(false);
    }
  });

  it("carries no offer or discount copy, and every bound text in both languages", () => {
    for (const template of [FASHION_LUXE, applied]) {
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
