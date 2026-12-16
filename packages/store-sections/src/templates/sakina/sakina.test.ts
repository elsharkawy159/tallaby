/**
 * Sakina (`sakina`) as a Liquid theme on the kit: the Liquid template checks
 * (not registered yet: `released: false`), the home order of the quality bar,
 * the arch hero, the refined motion level, the demo catalogue and photos, and
 * what makes it a different theme from its home siblings. Standalone: it
 * reads no registry (catalog, niches), so it runs before registration.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import { FURNITURE_LUXE } from "../furniture-luxe";
import { MAFRASH } from "../mafrash";
import { ROKN } from "../rokn";
import { TANZIM } from "../tanzim";
import { ZAREA } from "../zarea";
import type { TemplateDefinition } from "../types";
import { SAKINA } from "./index";
import { THEME } from "./theme";

testLiquidTemplate(SAKINA, { homeEssentials: ["hero", "collections", "products", "products-grid", "products-category-carousel"] });

const local = localOf("sakina");
const byId = (id: string) => homeOf(SAKINA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);

describe("sakina is the prayer essentials niche's Liquid theme", () => {
  it("keeps its key, industry and motion level", () => {
    expect(SAKINA.key).toBe("sakina");
    expect(SAKINA.category).toBe("home");
    expect(SAKINA.name).toEqual({ ar: "سكينة", en: "Sakina" });
  });

  it("builds its home as Liquid: header, footer and kit sections, the library grid between them", () => {
    const config = SAKINA.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(homeOf(SAKINA).map(local)).toEqual(["hero", "collections", "products", "banner", "products-grid", "story", "products-category-carousel", "promises", "newsletter"]);
    expect(homeOf(SAKINA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-grid", "products-category-carousel"]);
  });

  it("opens with the arch: the split hero, the photo in a tall arch at the start", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hr--split");
    expect(hero).toMatchObject({ image_shape: "arch", media_side: "start" });
    expect(hero.image).toContain("scene-hero-tall");
    expect(hero.image_tall).toBeUndefined();
  });

  it("has one dark emerald band, and generous space on two sections", () => {
    const tones = homeOf(SAKINA).filter(isLiquidSection).map((s) => codeSettings(s).section_tone);
    expect(tones.filter((tone) => tone === "dark")).toHaveLength(1);
    expect(codeSettings(byId("banner")).section_tone).toBe("dark");
    expect(homeOf(SAKINA).filter(isLiquidSection).filter((s) => codeSettings(s).section_space === "large").map(local)).toEqual(["collections", "story"]);
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of SAKINA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("writes motion settings on every kit body section: the hero on screen at load, photo bands revealed, the rest blurred in, text-only headings word by word", () => {
    expect(motion("hero")).toBe("none/parallax");
    expect(motion("collections")).toBe("blur/");
    expect(motion("products")).toBe("blur/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("story")).toBe("reveal/parallax");
    expect(motion("promises")).toBe("words/");
    expect(motion("newsletter")).toBe("words/");
  });

  it("leaves the header and footer still", () => {
    const config = SAKINA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it is none of its home siblings in other colours", () => {
  const siblings: TemplateDefinition[] = [FURNITURE_LUXE, MAFRASH, ROKN, ZAREA, TANZIM];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.tone, s.frame, s.image_shape, s.height].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    return ["card_style", "tone", "photo_ratio", "links"].map((key) => String(s[key] ?? "")).join("/");
  };
  const ds = (template: TemplateDefinition) => template.config().designSystem;

  it("has its own header and footer pair, hero look, card, home order, type and colour", () => {
    const parts = themeKitParts("sakina")!;
    expect(parts).toEqual({ header: "centered", footer: "columns", hero: "split" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+columns");
      expect(heroLook(other), other.key).not.toBe(heroLook(SAKINA));
      expect(cardLook(other), other.key).not.toBe(cardLook(SAKINA));
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(homeOf(SAKINA).map(local).join(" "));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(SAKINA).typography.headingFont);
      expect(ds(other).colors.primary, other.key).not.toBe(ds(SAKINA).colors.primary);
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(SAKINA).map(local);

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
      const between = homeOf(SAKINA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("the main grid and the library grid show four products each, none twice", () => {
    const main = shownProducts(SAKINA, byId("products"));
    const grid = shownProducts(SAKINA, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(grid.filter((title) => main.includes(title))).toEqual([]);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(SAKINA).map((section) => titleOf(SAKINA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  const demo = SAKINA.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses no photo twice, and only its niche's generated photos", () => {
    const content = SAKINA.config();
    const hero = codeSettings(homeOf(SAKINA)[0]!).image as string;
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      hero,
      codeSettings(byId("banner")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(content.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/prayer-essentials\/[a-z0-9-]+\.webp$/);
  });

  it("keeps the button text legible on the emerald (white on primary ≥ 4.5:1) and the gold off text", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer or discount copy, and every bound text in both languages", () => {
    const config = SAKINA.config();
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
