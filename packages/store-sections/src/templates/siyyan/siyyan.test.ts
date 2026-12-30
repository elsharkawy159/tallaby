/**
 * Siyyan (`siyyan`) as a Liquid theme on the kit: the Liquid template checks,
 * the home order of the quality bar, the split hero on the brand colour, the
 * set section and the two-halves footer, the refined motion level, the demo
 * catalogue and photos, and the six uniqueness axes of spec §3.1 against every
 * fashion theme (the womens-boutique niche's primary, Jouri, among them, and
 * the W2 siblings Burum and Duha). The registration checks
 * (`getCodeTemplate`, and `testLiquidTemplate`'s "is in the catalogue") pass
 * once Siyyan is in `CODE_TEMPLATES`; everything else runs standalone.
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
import { SPORTS_LUXE } from "../sports-luxe";
import { STREETWEAR } from "../streetwear";
import { testThemeHome } from "../theme-home.test-lib";
import { TIRAZ } from "../tiraz";
import type { TemplateDefinition } from "../types";
import { VELLA } from "../vella";
import { ZAY } from "../zay";
import { CONTENT } from "./demo";
import { SIYYAN } from "./index";
import { THEME } from "./theme";

const HOME = ["hero", "collections", "products", "set", "products-category-carousel", "banner", "products-grid", "newsletter"];

testLiquidTemplate(SIYYAN, { homeEssentials: ["hero", "collections", "products", "set", "products-category-carousel", "products-grid"] });
testThemeHome(SIYYAN, { home: HOME });

const local = localOf("siyyan");
const byId = (id: string) => homeOf(SIYYAN).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);

describe("siyyan is an alternate womens-boutique theme for matching sets", () => {
  it("keeps its key, industry and name", () => {
    expect(SIYYAN.key).toBe("siyyan");
    expect(SIYYAN.category).toBe("fashion");
    expect(SIYYAN.name).toEqual({ ar: "سيّان", en: "Siyyan" });
  });

  it("is registered", () => {
    expect(getCodeTemplate("siyyan")).toBe(SIYYAN);
  });

  it("builds its home as Liquid, the one library grid between the kit and bespoke sections", () => {
    expect(homeOf(SIYYAN).map(local)).toEqual(HOME);
    expect(homeOf(SIYYAN).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on a split hero on the brand colour, edge to edge, the photo filling its half, with both crops", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hr--split");
    expect(hero).toMatchObject({ tone: "brand", frame: "bleed", image_shape: "fill", media_side: "end", link: "/products" });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_tall).toContain("scene-hero-tall");
  });

  it("shows the newest four in shelf cards with square frames on the soft band", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "shelf", photo_ratio: "square", tone: "shelf", link: "/products?sort=newest" });
    expect(shownProducts(SIYYAN, byId("products"))).toEqual(SIYYAN.demo.products.slice(0, 4).map((p) => p.title.en));
  });

  it("shows one set and its two pieces after the main grid: the set, a top and a bottom of the same colour", () => {
    expect(source(byId("set"))).toContain('class="cs cs--tone-');
    const set = codeSettings(byId("set"));
    expect(set.image).toContain("scene-story");
    expect(set.heading).toEqual(CONTENT.story!.title);
    expect(set.button).toEqual(CONTENT.story!.cta);
    expect(shownProducts(SIYYAN, byId("set")).sort()).toEqual(["Sage linen shirt", "Sage linen shirt and trousers set", "Sage linen wide trousers"]);
  });

  it("closes on its own two-halves footer under the bar header, and shows no rating or other invented figure in its demo", () => {
    expect(themeKitParts("siyyan")).toEqual({ header: "bar", footer: "pair", hero: "split" });
    for (const product of SIYYAN.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("lets the hero's photo drift with its words on screen, unmasks the photo sections (both drift) and the newsletter, blurs the rest", () => {
    expect(Object.fromEntries(["hero", "collections", "products", "set", "banner", "newsletter"].map((id) => [id, motion(id)]))).toEqual({
      hero: "none/parallax",
      collections: "blur/",
      products: "blur/",
      set: "reveal/parallax",
      banner: "reveal/parallax",
      newsletter: "reveal/",
    });
  });

  it("leaves the header and footer still", () => {
    const config = SIYYAN.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/** Spec §3.1: six axes, each different from every template of the niche (Jouri) and the industry. */
describe("it is none of the fashion themes in other colours", () => {
  const kitSiblings: TemplateDefinition[] = [VELLA, STREETWEAR, FASHION_LUXE, ZAY, FASHION_BOLD, SPORTS_LUXE, SITARA, FASHION_WARM, MAWJA, TIRAZ, SIBGHA, BURUM, DUHA];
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
      expect(pair(other.key), other.key).not.toBe(pair("siyyan"));
      expect(themeKitParts(other.key)!.footer, other.key).not.toBe("pair");
    }
  });

  it("2. has its own hero composition", () => {
    for (const other of kitSiblings) expect(heroLook(other), other.key).not.toBe(heroLook(SIYYAN));
  });

  it("3. has its own main card", () => {
    for (const other of kitSiblings) expect(mainCard(other), other.key).not.toBe(mainCard(SIYYAN));
  });

  it("4. has its own type pairing and heading font", () => {
    const fonts = (t: TemplateDefinition) => `${ds(t).typography.headingFont}+${ds(t).typography.bodyFont}`;
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(fonts(other), other.key).not.toBe(fonts(SIYYAN));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(SIYYAN).typography.headingFont);
    }
  });

  it("5. has its own palette family: the primary's hue and the page colour", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(hue(ds(other).colors.primary!), other.key).not.toBe(hue(ds(SIYYAN).colors.primary!));
      expect(ds(other).colors.background?.toLowerCase(), other.key).not.toBe(ds(SIYYAN).colors.background);
    }
  });

  it("6. has its own home rhythm", () => {
    for (const other of kitSiblings) expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(SIYYAN).map(local);

  it("puts a section with a photo between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(SIYYAN).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("shows different products in the main grid, the set and the library grid", () => {
    const main = shownProducts(SIYYAN, byId("products"));
    const set = shownProducts(SIYYAN, byId("set"));
    const grid = shownProducts(SIYYAN, byId("products-grid")).slice(0, 4);
    expect(set).toHaveLength(3);
    expect(new Set([...main, ...set, ...grid]).size).toBe(main.length + set.length + grid.length);
  });
});

describe("the demo catalogue, copy and photos", () => {
  const demo = SIYYAN.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses each of its twenty photos once, all its own (not Jouri's)", () => {
    const hero = codeSettings(byId("hero"));
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      hero.image as string,
      hero.image_tall as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(byId("set")).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/womens-boutique-siyyan\/[a-z0-9-]+\.webp$/);
  });

  it("never names the body in its copy (template-copywriter §3)", () => {
    // Every word of the demo and the content, without the photo URLs.
    const text = JSON.stringify([demo, CONTENT], (_, v: unknown) => (typeof v === "string" && v.startsWith("http") ? "" : v));
    for (const word of ["جلد", "جسم", "قوام", "skin", "body", "figure", "curves"]) expect(text.toLowerCase(), word).not.toContain(word);
  });

  it("keeps the button text legible on the saffron (white on primary ≥ 4.5:1) and every text on the page, the shelf and white", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]) {
      for (const paper of [THEME.colors.background, THEME.colors.secondary, "#ffffff"]) expect(contrastRatio(ink, paper)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
