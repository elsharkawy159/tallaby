/**
 * Safi (`safi`, water filters) as a Liquid theme on the kit: the Liquid
 * template checks, the home order of the quality bar, the split hero in its
 * panel, the calm motion level, the demo catalogue and photos, the copy rules
 * of the niche (no health, purity or performance claims), and what makes it a
 * different theme from its kitchen siblings. Written as registered: the
 * catalogue checks (`testLiquidTemplate`'s release check and `getCodeTemplate`)
 * pass once the lead registers the theme; everything else runs standalone.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import { BEITY } from "../beity";
import { MATBAKH } from "../matbakh";
import { QAHWA } from "../qahwa";
import { SUFRA } from "../sufra";
import type { TemplateDefinition } from "../types";
import { CONTENT } from "./demo";
import { SAFI } from "./index";
import { THEME } from "./theme";

testLiquidTemplate(SAFI, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });

const local = localOf("safi");
const byId = (id: string) => homeOf(SAFI).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ids = homeOf(SAFI).map(local);

describe("safi is the water filters niche's Liquid theme", () => {
  it("is a kitchen theme with its own key and motion level, registered in the catalogue", () => {
    expect(SAFI.key).toBe("safi");
    expect(SAFI.category).toBe("kitchen");
    expect(SAFI.name).toEqual({ ar: "صافي", en: "Safi" });
    expect(getCodeTemplate("safi")?.key).toBe("safi");
  });

  it("builds its home as Liquid: header, footer and kit sections, the library designs between them", () => {
    const config = SAFI.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(ids).toEqual(["hero", "collections", "products", "banner", "products-category-carousel", "story", "products-grid", "promises", "newsletter"]);
    expect(homeOf(SAFI).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the still glass: the split hero in a rounded panel on the soft band, the tall photo at the end", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hr--split");
    expect(hero).toMatchObject({ media_side: "end", frame: "panel", tone: "shelf", image_shape: "fill" });
    expect(hero.image).toContain("scene-hero-tall");
    expect(hero.image_tall).toBeUndefined();
    expect(hero.image_alt).toBeTruthy();
  });

  it("shows the spare cartridges (the 4th category) in the carousel, three across", () => {
    const node = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList")!;
    expect(node.style?.columns).toBe(3);
    expect(shownProducts(SAFI, byId("products-category-carousel")).length).toBe(3);
  });

  it("frames the category tiles at their photos' own 3:4, so the kit's last (fill) tile is as tall as the rest", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid", columns: 4, shape: "portrait", label: "below" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of SAFI.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the calm motion level", () => {
  it("writes motion settings on every kit body section: each rises once, nothing moves on scroll", () => {
    for (const section of homeOf(SAFI).filter(isLiquidSection)) {
      const s = codeSettings(section);
      expect(s.motion_entrance, local(section)).toBe("rise");
      expect(s.motion_scroll ?? "none", local(section)).toBe("none");
    }
  });

  it("leaves the header and footer still", () => {
    const config = SAFI.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it is none of its kitchen siblings in other colours", () => {
  const siblings: TemplateDefinition[] = [MATBAKH, SUFRA, QAHWA, BEITY];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.tone, s.frame, s.image_shape, s.height].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    return ["card_style", "tone", "photo_ratio", "links"].map((key) => String(s[key] ?? "")).join("/");
  };
  const ds = (template: TemplateDefinition) => template.config().designSystem;

  it("has its own header and footer pair, hero look, card, home order, type, colour and library card", () => {
    const parts = themeKitParts("safi")!;
    expect(parts).toEqual({ header: "minimal", footer: "line", hero: "split" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("minimal+line");
      expect(heroLook(other), other.key).not.toBe(heroLook(SAFI));
      expect(cardLook(other), other.key).not.toBe(cardLook(SAFI));
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(ids.join(" "));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(SAFI).typography.headingFont);
      expect(ds(other).colors.primary, other.key).not.toBe(ds(SAFI).colors.primary);
      expect(other.config().designSystem.typography.headingFont, other.key).not.toBe("IBM Plex Sans Arabic");
    }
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

  it("puts a section with a photo between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(SAFI).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("the main grid and the library grid show four products each, none twice", () => {
    const main = shownProducts(SAFI, byId("products"));
    const grid = shownProducts(SAFI, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(grid.filter((title) => main.includes(title))).toEqual([]);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(SAFI).map((section) => titleOf(SAFI, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  const demo = SAFI.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses no photo twice, and only its niche's generated photos", () => {
    const content = SAFI.config();
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(content.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/water-filters\/[a-z0-9-]+\.webp$/);
  });

  it("keeps the button text legible on the water blue (white on primary ≥ 4.5:1) and the slate text readable", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.secondary)).toBeGreaterThanOrEqual(7);
  });

  it("makes no health, purity or performance claim, and never writes the theme's name (a common word) in its copy", () => {
    const claims = /صح[يةّ]|نق[يا]ء|نقي|بكتيري|ميكروب|جراثيم|كلور|أملاح|شوائب|يزيل|تزيل|%|٪|مراحل|مرحلة|شهاد|معتمد|TDS|NSF|health|pure|purif|bacteri|germ|chlorine|remov|stage|certif|%/i;
    const copy = JSON.stringify([CONTENT, demo.store.description, demo.categories.map((c) => c.name), demo.products.map((p) => [p.title, p.description])]);
    expect(copy.match(claims)?.[0] ?? null).toBeNull();
    expect(JSON.stringify(CONTENT)).not.toContain("صافي");
    expect(JSON.stringify(CONTENT)).not.toContain("Safi");
  });

  it("carries no offer or discount copy, and every bound text in both languages", () => {
    const config = SAFI.config();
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
