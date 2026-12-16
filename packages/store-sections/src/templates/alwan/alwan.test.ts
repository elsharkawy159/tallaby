/**
 * Alwan (`alwan`) as a Liquid theme on the kit: the Liquid template checks
 * (written as registered: `getCodeTemplate("alwan")` and the `released`
 * checks fail until the lead adds it to the catalog), the home order of the
 * quality bar, the script hero, the cinematic motion level, the demo
 * catalogue and photos, and what makes it a different theme from its books
 * siblings.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { DOODLE } from "../doodle";
import { HEKAYA } from "../hekaya";
import { KIDS_LUXE } from "../kids-luxe";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import type { TemplateDefinition } from "../types";
import { ALWAN } from "./index";
import { THEME } from "./theme";

testLiquidTemplate(ALWAN, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });

const local = localOf("alwan");
const byId = (id: string) => homeOf(ALWAN).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);

describe("alwan is the art supplies niche's Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(ALWAN.key).toBe("alwan");
    expect(ALWAN.category).toBe("books");
    expect(ALWAN.name).toEqual({ ar: "ألوان", en: "Alwan" });
    expect(getCodeTemplate("alwan")).toBeDefined();
  });

  it("builds its home as Liquid: header, footer and kit sections, the library designs between them", () => {
    const config = ALWAN.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(homeOf(ALWAN).map(local)).toEqual(["hero", "collections", "products", "story", "products-category-carousel", "banner", "products-grid", "newsletter"]);
    expect(homeOf(ALWAN).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the script headline beside one photo: the editorial hero, `beside`, the tall photo on every screen", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hr--editorial");
    expect(hero).toMatchObject({ layout: "beside", tone: "page" });
    expect(hero.image).toContain("scene-hero-tall");
    expect(hero.image_tall).toBeUndefined();
    expect(ALWAN.config().designSystem.typography.headingFont).toBe("Aref Ruqaa");
  });

  it("puts the products on centred cards, the swatch wall on the paper band and the sign-up on the cobalt", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "centered", photo_ratio: "square" });
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "wide", tone: "shelf" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ tone: "brand" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of ALWAN.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the cinematic motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("writes motion settings on every kit body section: the hero on screen at load, its words fading out, the story written in word by word", () => {
    expect(motion("hero")).toBe("none/fade-exit");
    expect(motion("collections")).toBe("reveal/");
    expect(motion("products")).toBe("blur/");
    expect(motion("story")).toBe("words/parallax");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("newsletter")).toBe("words/");
  });

  it("leaves the header and footer still", () => {
    const config = ALWAN.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it is none of its books siblings in other colours", () => {
  const siblings: TemplateDefinition[] = [HEKAYA, DOODLE, KIDS_LUXE];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  const ds = (template: TemplateDefinition) => template.config().designSystem;

  it("has its own header and footer pair, hero look, hero and card, home order, type and colour", () => {
    const parts = themeKitParts("alwan")!;
    expect(parts).toEqual({ header: "centered", footer: "line", hero: "editorial" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+line");
      expect(heroLook(other), other.key).not.toBe(heroLook(ALWAN));
      expect(String(codeSettings(homeOf(other).find((s) => localOf(other.key)(s) === "products")!).card_style), other.key).not.toBe("centered");
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(homeOf(ALWAN).map(local).join(" "));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(ALWAN).typography.headingFont);
      expect(ds(other).colors.primary, other.key).not.toBe(ds(ALWAN).colors.primary);
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(ALWAN).map(local);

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
      const between = homeOf(ALWAN).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(ALWAN, byId("products"));
    const grid = shownProducts(ALWAN, byId("products-grid"));
    const row = shownProducts(ALWAN, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(ALWAN).map((section) => titleOf(ALWAN, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  const demo = ALWAN.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses no photo twice, and only its niche's generated photos", () => {
    const content = ALWAN.config();
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(content.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/art-supplies\/[a-z0-9-]+\.webp$/);
  });

  it("keeps the button text legible on the cobalt (white on primary ≥ 4.5:1) and the muted text on the page and the paper", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer, discount or quality claim, and every bound text in both languages", () => {
    const config = ALWAN.config();
    const claims = /احترافي|غير سام|آمن|professional|non-toxic|pigment/i;
    for (const section of [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
      const props = section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
      for (const value of [...Object.values(props.settings), ...props.blocks.flatMap((block) => Object.values(block.settings))]) {
        if (typeof value !== "object" || value === null || !("ar" in value)) continue;
        const { ar, en } = value as { ar: string; en: string };
        expect(OFFER_COPY.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
        expect(claims.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
        expect(!ar === !en, `${section.id}: ${ar} / ${en}`).toBe(true);
      }
    }
    for (const product of ALWAN.demo.products) expect(claims.test(JSON.stringify(product)), product.slug).toBe(false);
  });
});
