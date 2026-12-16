/**
 * Khayt (`khayt`, fabrics and sewing supplies) as a Liquid theme on the kit:
 * the Liquid template checks (as registered), the home order of the quality
 * bar, the swatch-page hero, the refined motion level, the demo catalogue and
 * photos, and what makes it none of its handmade siblings. The registration
 * checks (`getCodeTemplate`, the catalogue membership in `testLiquidTemplate`)
 * fail until the theme is in the catalogue; everything else runs standalone.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { FOKHAR } from "../fokhar";
import { GIFTS_LUXE } from "../gifts-luxe";
import { GIFTS_WARM } from "../gifts-warm";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import { TAWLA } from "../tawla";
import type { TemplateDefinition } from "../types";
import { KHAYT } from "./index";
import { THEME } from "./theme";

testLiquidTemplate(KHAYT, { homeEssentials: ["hero", "collections", "products", "products-grid", "products-category-carousel"] });

const local = localOf("khayt");
const byId = (id: string) => homeOf(KHAYT).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const ids = homeOf(KHAYT).map(local);

describe("khayt is the fabrics and sewing niche's Liquid theme", () => {
  it("is a handmade theme with its own key, registered in the catalogue", () => {
    expect(KHAYT.key).toBe("khayt");
    expect(KHAYT.category).toBe("handmade");
    expect(KHAYT.name).toEqual({ ar: "خيط", en: "Khayt" });
    expect(getCodeTemplate("khayt")?.key).toBe("khayt");
  });

  it("builds its home as Liquid: header, footer and kit sections, the library designs between them", () => {
    const config = KHAYT.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(ids).toEqual(["hero", "collections", "products", "steps", "products-grid", "story", "products-category-carousel", "newsletter"]);
    expect(homeOf(KHAYT).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-grid", "products-category-carousel"]);
  });

  it("opens with the swatch page: the unnumbered collage, the table photo and the pinned swatch board", () => {
    expect(themeKitParts("khayt")).toMatchObject({ header: "bar", footer: "columns" });
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ layout: "collage", numbered: false });
    expect(hero.image).toContain("scene-hero-tall");
    expect(hero.image_alt).toBeTruthy();
    const tiles = (byId("hero").componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;
    expect(tiles.map((block) => block.type)).toEqual(["tile"]);
    expect(tiles[0]!.settings.image).toContain("scene-swatches");
  });

  it("lists the materials as large names, and draws the newest on overlay cards", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ style: "big", lead: "none" });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "overlay", photo_ratio: "square" });
  });

  it("says how to order fabric in four steps, neutral about the unit, under the cutting table", () => {
    const settings = codeSettings(byId("steps"));
    for (const n of [1, 2, 3, 4]) {
      const title = settings[`title_${n}`] as { ar: string; en: string };
      expect(title.ar && title.en, `step ${n}`).toBeTruthy();
    }
    expect((settings.line_2 as { en: string }).en).toBe("By the metre or by the piece, as its page says.");
    expect(settings.image).toContain("scene-banner");
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of KHAYT.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("writes motion settings on every kit body section: the hero on screen at load, photo sections unmasked, the rest blurred in", () => {
    expect(motion("hero")).toBe("none/");
    expect(motion("collections")).toBe("reveal/");
    expect(motion("products")).toBe("blur/");
    expect(motion("steps")).toBe("reveal/");
    expect(motion("story")).toBe("reveal/parallax");
    expect(motion("newsletter")).toBe("blur/");
  });

  it("leaves the header and footer still", () => {
    const config = KHAYT.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it is none of its handmade siblings in other colours", () => {
  const siblings: TemplateDefinition[] = [GIFTS_WARM, FOKHAR, GIFTS_LUXE, TAWLA];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  const mainCard = (template: TemplateDefinition) =>
    `${themeKitParts(template.key)!.hero}:${String(codeSettings(homeOf(template).find((s) => localOf(template.key)(s) === "products")!).card_style)}`;
  const ds = (template: TemplateDefinition) => template.config().designSystem;

  it("has its own header and footer pair, hero look, hero and card, home order, type and colour", () => {
    const pair = (key: string) => `${themeKitParts(key)!.header}+${themeKitParts(key)!.footer}`;
    for (const other of siblings) {
      expect(pair(other.key), other.key).not.toBe(pair("khayt"));
      expect(heroLook(other), other.key).not.toBe(heroLook(KHAYT));
      expect(mainCard(other), other.key).not.toBe(mainCard(KHAYT));
      expect(codeSettings(homeOf(other)[0]!).layout, other.key).not.toBe("collage");
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(ids.join(" "));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(KHAYT).typography.headingFont);
      expect(ds(other).colors.primary, other.key).not.toBe(ds(KHAYT).colors.primary);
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
      const between = homeOf(KHAYT).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section: SectionInstance) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("the main grid and the library grid show four products each, none twice", () => {
    const main = shownProducts(KHAYT, byId("products"));
    const grid = shownProducts(KHAYT, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(grid.filter((title) => main.includes(title))).toEqual([]);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(KHAYT).map((section) => titleOf(KHAYT, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  const demo = KHAYT.demo;

  it("has four categories of three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id), category.id).toHaveLength(3);
  });

  it("uses no photo twice, and only its niche's generated photos", () => {
    const config = KHAYT.config();
    const hero = byId("hero").componentTree![0]!.children[0]!.props as { blocks: { settings: Record<string, unknown> }[] };
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      hero.blocks[0]!.settings.image as string,
      codeSettings(byId("steps")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(21);
    expect(new Set(photos).size).toBe(21);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/fabrics-sewing\/[a-z0-9-]+\.webp$/);
  });

  it("keeps the button text legible on the chalk blue (white on primary ≥ 4.5:1) and the muted text on the page and the band", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer or discount copy, and every bound text in both languages", () => {
    const config = KHAYT.config();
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
