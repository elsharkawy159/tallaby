/**
 * Haffa (`haffa`) as a Liquid theme on the kit: the Liquid template checks,
 * the home order of the quality bar, the bento hero with its featured pair,
 * the cut chart and the selvedge footer, the refined motion level, the demo
 * catalogue and photos, and the six uniqueness axes of spec §3.1 against every
 * fashion theme (the pants-jeans niche's primary, Alwan (`fashion-bold`),
 * among them, and the W2 siblings Burum, Duha and Siyyan). The registration
 * checks (`getCodeTemplate`, and `testLiquidTemplate`'s "is in the
 * catalogue") pass once Haffa is in `CODE_TEMPLATES`; everything else runs
 * standalone.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { BURUM } from "../burum";
import { getCodeTemplate } from "../catalog";
import { DAFA } from "../dafa";
import { DUHA } from "../duha";
import { FASHION_BOLD } from "../fashion-bold";
import { FASHION_LUXE } from "../fashion-luxe";
import { FASHION_WARM } from "../retired/fashion-warm";
import { JOURI } from "../jouri";
import { codeSettings, homeOf, localOf, shownProducts } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MAWJA } from "../mawja";
import { MIHNA } from "../mihna";
import { NOURA } from "../noura";
import { SIBGHA } from "../sibgha";
import { SITARA } from "../retired/sitara";
import { SIYYAN } from "../siyyan";
import { SPORTS_LUXE } from "../sports-luxe";
import { STREETWEAR } from "../streetwear";
import { testThemeHome } from "../theme-home.test-lib";
import { TIRAZ } from "../tiraz";
import type { TemplateDefinition } from "../types";
import { VELLA } from "../vella";
import { ZAY } from "../zay";
import { CONTENT } from "./demo";
import { CUTS } from "./home";
import { HAFFA } from "./index";
import { THEME } from "./theme";

const HOME = ["hero", "collections", "products", "cuts", "banner", "products-category-carousel", "story", "products-grid", "newsletter"];

// A store that applies the theme keeps the hero and the grids; the cut chart (block-level product lists) is a demo showcase.
testLiquidTemplate(HAFFA, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(HAFFA, { home: HOME });

const local = localOf("haffa");
const byId = (id: string) => homeOf(HAFFA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocks = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;

describe("haffa is an alternate pants-jeans theme for jeans and trousers", () => {
  it("keeps its key, industry and name", () => {
    expect(HAFFA.key).toBe("haffa");
    expect(HAFFA.category).toBe("fashion");
    expect(HAFFA.name).toEqual({ ar: "حافّة", en: "Haffa" });
  });

  it("is registered", () => {
    expect(getCodeTemplate("haffa")).toBe(HAFFA);
  });

  it("builds its home as Liquid, the one library grid between the kit and bespoke sections", () => {
    expect(homeOf(HAFFA).map(local)).toEqual(HOME);
    expect(homeOf(HAFFA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on a bento hero: the words, the tall photo, the featured pair and the green cell naming the cuts", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hm--bento");
    expect(hero).toMatchObject({ layout: "bento", link: "/products", numbered: false });
    expect(hero.image).toContain("scene-hero");
    expect(hero.note_value).toEqual(CONTENT.custom!["hero-note"]);
    expect(hero.note_line).toEqual(CONTENT.custom!["hero-note-line"]);
    expect(shownProducts(HAFFA, byId("hero"))).toEqual(["Black slim jeans"]);
  });

  it("shows the newest four in framed cards with square frames", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "framed", photo_ratio: "square", link: "/products?sort=newest" });
    expect(shownProducts(HAFFA, byId("products"))).toEqual(HAFFA.demo.products.slice(0, 4).map((p) => p.title.en));
  });

  it("draws the four cuts on its chart, each with a pair of that cut from its own category", () => {
    expect(source(byId("cuts"))).toContain('class="cc cc--tone-');
    expect(blocks(byId("cuts")).map((b) => b.settings.shape)).toEqual(["slim", "straight", "wide", "cargo"]);
    expect(blocks(byId("cuts")).map((b) => b.settings.name)).toEqual(CUTS.map((cut) => cut.name));
    expect(shownProducts(HAFFA, byId("cuts"))).toEqual(["Dark indigo slim jeans", "Raw indigo straight jeans", "Indigo wide-leg jeans", "Olive cargo trousers with side pockets"]);
  });

  it("closes on its own selvedge footer under the bar header, and shows no rating or other invented figure in its demo", () => {
    expect(themeKitParts("haffa")).toEqual({ header: "bar", footer: "selvedge", hero: "custom" });
    for (const product of HAFFA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero still at load, lets the cuts rise in turn, unmasks the photo sections (the banner drifts), blurs the rest", () => {
    expect(Object.fromEntries(["hero", "collections", "products", "cuts", "banner", "newsletter"].map((id) => [id, motion(id)]))).toEqual({
      hero: "none/",
      collections: "blur/",
      products: "blur/",
      cuts: "rise/",
      banner: "reveal/parallax",
      newsletter: "reveal/",
    });
  });

  it("leaves the header and footer still", () => {
    const config = HAFFA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/** Spec §3.1: six axes, each different from every template of the niche (Alwan) and the industry. */
describe("it is none of the fashion themes in other colours", () => {
  const kitSiblings: TemplateDefinition[] = [VELLA, STREETWEAR, FASHION_LUXE, ZAY, FASHION_BOLD, SPORTS_LUXE, SITARA, FASHION_WARM, MAWJA, TIRAZ, SIBGHA, BURUM, DUHA, SIYYAN];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
  const ds = (template: TemplateDefinition) => template.config().designSystem;
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.tone, s.frame, s.image_shape, s.height, s.align].map((v) => String(v ?? "")).join(":");
  };
  const mainCard = (template: TemplateDefinition) => {
    const main = homeOf(template).find((section) => localOf(template.key)(section) === "products")!;
    const s = codeSettings(main);
    const root = /class="([a-z]+) \1--/.exec(source(main))?.[1] ?? "";
    return [root, s.card_style, s.photo_ratio].map((v) => String(v ?? "")).join("/");
  };
  /** The hue family (30° wide) of a colour: what the eye reads as "another colour". */
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d < 0.08) return "neutral";
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return String(Math.floor(((h * 60 + 360) % 360) / 30));
  };

  it("1. has its own header and footer pair, its footer no kit variant or sibling's", () => {
    const pair = (key: string) => `${themeKitParts(key)!.header}+${themeKitParts(key)!.footer}`;
    for (const other of kitSiblings) {
      expect(pair(other.key), other.key).not.toBe(pair("haffa"));
      expect(themeKitParts(other.key)!.footer, other.key).not.toBe("selvedge");
    }
  });

  it("2. has its own hero composition", () => {
    for (const other of kitSiblings) expect(heroLook(other), other.key).not.toBe(heroLook(HAFFA));
  });

  it("3. has its own main card", () => {
    for (const other of kitSiblings) expect(mainCard(other), other.key).not.toBe(mainCard(HAFFA));
  });

  it("4. has its own type pairing and heading font", () => {
    const fonts = (t: TemplateDefinition) => `${ds(t).typography.headingFont}+${ds(t).typography.bodyFont}`;
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(fonts(other), other.key).not.toBe(fonts(HAFFA));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(HAFFA).typography.headingFont);
    }
  });

  it("5. has its own palette family: the primary's hue and the page colour", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(hue(ds(other).colors.primary!), other.key).not.toBe(hue(ds(HAFFA).colors.primary!));
      expect(ds(other).colors.background?.toLowerCase(), other.key).not.toBe(ds(HAFFA).colors.background);
    }
  });

  it("6. has its own home rhythm", () => {
    for (const other of kitSiblings) expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(HAFFA).map(local);

  it("puts a section with a photo between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(HAFFA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("shows different products in the main grid, the cut chart and the library grid", () => {
    const main = shownProducts(HAFFA, byId("products"));
    const cuts = shownProducts(HAFFA, byId("cuts"));
    const grid = shownProducts(HAFFA, byId("products-grid")).slice(0, 4);
    expect(cuts).toHaveLength(4);
    expect(new Set([...main, ...cuts, ...grid]).size).toBe(main.length + cuts.length + grid.length);
  });

  it("pairs every cut with a product of its own category", () => {
    const category = (title: string) => HAFFA.demo.products.find((p) => p.title.en === title)!.categoryId;
    expect(shownProducts(HAFFA, byId("cuts")).map(category)).toEqual(HAFFA.demo.categories.map((c) => c.id));
  });
});

describe("the demo catalogue, copy and photos", () => {
  const demo = HAFFA.demo;
  const about = () => HAFFA.config().pages.find((page) => page.slug === "about")!.content.sections[0]!;

  it("has four categories of three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id), category.id).toHaveLength(3);
  });

  it("uses each of its twenty photos once, all its own (not Alwan's)", () => {
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(byId("newsletter")).image as string,
      codeSettings(about()).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/pants-jeans-haffa\/[a-z0-9-]+\.webp$/);
  });

  it("never names the body in its copy (template-copywriter §3)", () => {
    // Every word of the demo, the content and the cut names, without the photo URLs.
    const text = JSON.stringify([demo, CONTENT, CUTS], (_, v: unknown) => (typeof v === "string" && v.startsWith("http") ? "" : v));
    for (const word of ["جلد", "جسم", "قوام", "ساق", "ركبة", "خصرك", "skin", "body", "figure", "curves", "thigh", "knee"]) expect(text.toLowerCase(), word).not.toContain(word);
  });

  it("keeps the button text legible on the green (white on primary ≥ 4.5:1) and every text on the page, the shelf and white", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]) {
      for (const paper of [THEME.colors.background, THEME.colors.secondary, "#ffffff"]) expect(contrastRatio(ink, paper)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
