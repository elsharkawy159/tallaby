/**
 * Nazafa (`nazafa`) as a Liquid theme on the kit: the Liquid template checks
 * (as registered: `getCodeTemplate("nazafa")` fails until the catalog lists
 * it), the home order of the quality bar, the room-by-room slideshow, the
 * restock list, the refined motion level, the demo catalogue and photos, and
 * what makes it a different theme from its home siblings.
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
import { FURNITURE_LUXE } from "../furniture-luxe";
import { IDDA } from "../idda";
import { MAFRASH } from "../mafrash";
import { ROKN } from "../rokn";
import { SAKINA } from "../sakina";
import { TANZIM } from "../tanzim";
import { ZAREA } from "../zarea";
import type { TemplateDefinition } from "../types";
import { CONTENT } from "./demo";
import { NAZAFA } from "./index";
import { THEME } from "./theme";

testLiquidTemplate(NAZAFA, { homeEssentials: ["hero", "collections", "products", "restock", "products-category-carousel", "products-grid"] });

const local = localOf("nazafa");
const byId = (id: string) => homeOf(NAZAFA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocksOf = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;

describe("nazafa is the home cleaning niche's Liquid theme", () => {
  it("keeps its key, industry and motion level", () => {
    expect(NAZAFA.key).toBe("nazafa");
    expect(NAZAFA.category).toBe("home");
    expect(NAZAFA.name).toEqual({ ar: "نضافة", en: "Nazafa" });
  });

  it("is in the code catalog (fails until the lead registers it)", () => {
    expect(getCodeTemplate("nazafa")).toBeDefined();
  });

  it("builds its home as Liquid: header, footer and kit sections, the library designs between them", () => {
    const config = NAZAFA.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(homeOf(NAZAFA).map(local)).toEqual(["hero", "collections", "products", "restock", "products-category-carousel", "story", "products-grid", "promises", "newsletter"]);
    expect(homeOf(NAZAFA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the room-by-room slideshow: three rooms, each with its own photo, words and link", () => {
    const hero = byId("hero");
    expect(source(hero)).toContain("hs--");
    expect(codeSettings(hero)).toMatchObject({ style: "panel", height: "screen", controls: "bar" });
    const slides = blocksOf(hero).filter((block) => block.type === "slide");
    expect(slides).toHaveLength(3);
    expect(slides.map((slide) => String(slide.settings.image).match(/scene-[a-z0-9-]+/)![0])).toEqual(["scene-hero-wide", "scene-slide-1", "scene-slide-2"]);
    for (const slide of slides) {
      expect(slide.settings.heading).toBeTruthy();
      expect(String(slide.settings.link)).toMatch(/^\/products\?search=/);
    }
  });

  it("puts the best sellers in a restock list: slim rows with their cart buttons beside the shelf photo; the main grid hides its buttons", () => {
    expect(codeSettings(byId("restock"))).toMatchObject({ panel: "photo", list_style: "rows", items: { source: "best-sellers", limit: 4 } });
    expect(codeSettings(byId("restock")).image).toContain("scene-banner");
    expect(codeSettings(byId("restock")).actions ?? "show").toBe("show");
    expect(codeSettings(byId("products")).actions).toBe("hide");
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of NAZAFA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("writes motion settings on every kit body section: the slideshow on screen at load, photo sections unmasked, tiles and rows rising, the rest blurred in", () => {
    expect(motion("hero")).toBe("/fade-exit");
    expect(motion("collections")).toBe("rise/");
    expect(motion("products")).toBe("blur/");
    expect(motion("restock")).toBe("rise/");
    expect(motion("story")).toBe("reveal/parallax");
    expect(motion("promises")).toBe("blur/");
    expect(motion("newsletter")).toBe("blur/");
  });

  it("leaves the header and footer still", () => {
    const config = NAZAFA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it is none of its home siblings in other colours", () => {
  const siblings: TemplateDefinition[] = [FURNITURE_LUXE, MAFRASH, ROKN, ZAREA, TANZIM, SAKINA, IDDA];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.tone, s.frame, s.image_shape, s.height].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    return ["card_style", "tone", "photo_ratio", "links"].map((key) => String(s[key] ?? "")).join("/");
  };
  const ds = (template: TemplateDefinition) => template.config().designSystem;

  it("has its own header and footer pair, hero, card, home order, type and colour", () => {
    const parts = themeKitParts("nazafa")!;
    // The slideshow's kit file has no `hr--` variant, so `themeKitParts` names it "custom"; the hero look below tells it apart.
    expect(parts).toEqual({ header: "centered", footer: "line", hero: "custom" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+line");
      expect(source(homeOf(other)[0]!), other.key).not.toContain('class="hs hs--');
      expect(heroLook(other), other.key).not.toBe(heroLook(NAZAFA));
      expect(cardLook(other), other.key).not.toBe(cardLook(NAZAFA));
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(homeOf(NAZAFA).map(local).join(" "));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(NAZAFA).typography.headingFont);
      expect(ds(other).colors.primary, other.key).not.toBe(ds(NAZAFA).colors.primary);
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(NAZAFA).map(local);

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
      const between = homeOf(NAZAFA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("the main grid, the restock list and the library grid show four products each, none of the restock list's twice", () => {
    const main = shownProducts(NAZAFA, byId("products"));
    const restock = shownProducts(NAZAFA, byId("restock"));
    const grid = shownProducts(NAZAFA, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(restock).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(restock.filter((title) => main.includes(title))).toEqual([]);
    expect(grid.filter((title) => main.includes(title) || restock.includes(title))).toEqual([]);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(NAZAFA).map((section) => titleOf(NAZAFA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  const demo = NAZAFA.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses no photo twice, and only its niche's generated photos", () => {
    const content = NAZAFA.config();
    const slides = blocksOf(byId("hero")).map((block) => block.settings.image as string);
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      ...slides,
      codeSettings(byId("restock")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(content.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(22);
    expect(new Set(photos).size).toBe(22);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/home-cleaning\/[a-z0-9-]+\.webp$/);
  });

  it("keeps the button text legible on the teal (white on primary ≥ 4.5:1) and the muted text on the page and the mint", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
  });

  it("makes no cleaning, safety or eco claim in its copy", () => {
    const words = JSON.stringify({ CONTENT, products: NAZAFA.demo.products.map((p) => [p.title, p.description]) });
    expect(words).not.toMatch(/99|germ|bacteri|جراثيم|بكتيري|safe for|آمن|\beco|صديق للبيئة|organic|عضوي|certif|معتمد/i);
  });

  it("carries no offer or discount copy, and every bound text in both languages", () => {
    const config = NAZAFA.config();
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
