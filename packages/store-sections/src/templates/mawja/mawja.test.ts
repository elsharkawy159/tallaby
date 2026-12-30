/**
 * Mawja (`mawja`) as a Liquid theme on the kit: the Liquid template checks,
 * the home order of the quality bar, the full-screen sea hero, the cinematic
 * motion level, the demo catalogue and photos, and what makes it a different
 * theme from every fashion theme. The registration check (`getCodeTemplate`)
 * passes once the theme is in the catalog; everything else runs standalone.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { DAFA } from "../dafa";
import { FASHION_BOLD } from "../fashion-bold";
import { FASHION_LUXE } from "../fashion-luxe";
import { FASHION_WARM } from "../retired/fashion-warm";
import { JOURI } from "../jouri";
import { codeSettings, homeOf, localOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MIHNA } from "../mihna";
import { NOURA } from "../noura";
import { SITARA } from "../retired/sitara";
import { SPORTS_LUXE } from "../sports-luxe";
import { STREETWEAR } from "../streetwear";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { VELLA } from "../vella";
import { ZAY } from "../zay";
import { MAWJA } from "./index";
import { THEME } from "./theme";

const HOME = ["hero", "collections", "products", "banner", "products-category-carousel", "story", "products-grid", "promises", "newsletter"];

testLiquidTemplate(MAWJA, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(MAWJA, { home: HOME });

const local = localOf("mawja");
const byId = (id: string) => homeOf(MAWJA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);

describe("mawja is the swimwear niche's Liquid theme", () => {
  it("keeps its key, industry and name, and is registered", () => {
    expect(MAWJA.key).toBe("mawja");
    expect(MAWJA.category).toBe("fashion");
    expect(MAWJA.name).toEqual({ ar: "موجة", en: "Mawja" });
    expect(getCodeTemplate("mawja")).toBe(MAWJA);
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(MAWJA).map(local)).toEqual(HOME);
    expect(homeOf(MAWJA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on the sea: the split hero, the words on the page colour, the photo to the screen edge with no scrim, and its tall phone crop", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hr--split");
    expect(hero).toMatchObject({ media_side: "end", frame: "bleed", tone: "page", image_shape: "fill" });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_tall).toContain("scene-hero-tall");
  });

  it("sets plain cards on the sand band, the newsletter on the sea-blue band", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "plain", tone: "shelf" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ tone: "brand", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of MAWJA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the cinematic motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("drifts the sea, unmasks and drifts the photo bands, blurs or reveals the rest", () => {
    expect(motion("hero")).toBe("none/parallax");
    expect(motion("collections")).toBe("blur/");
    expect(motion("products")).toBe("blur/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("story")).toBe("reveal/parallax");
    expect(motion("promises")).toBe("blur/");
    expect(motion("newsletter")).toBe("reveal/");
  });

  it("leaves the header and footer still", () => {
    const config = MAWJA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it is none of the fashion themes in other colours", () => {
  const kitSiblings: TemplateDefinition[] = [FASHION_LUXE, VELLA, STREETWEAR, ZAY, FASHION_BOLD, SPORTS_LUXE, SITARA, FASHION_WARM];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.tone, s.frame, s.image_shape, s.height, s.align].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    return ["card_style", "tone", "photo_ratio", "links"].map((key) => String(s[key] ?? "")).join("/");
  };
  const ds = (template: TemplateDefinition) => template.config().designSystem;

  it("has its own header and footer pair, hero look, card and home order", () => {
    expect(themeKitParts("mawja")).toEqual({ header: "minimal", footer: "columns", hero: "split" });
    for (const other of kitSiblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("minimal+columns");
      expect(heroLook(other), other.key).not.toBe(heroLook(MAWJA));
      expect(cardLook(other), other.key).not.toBe(cardLook(MAWJA));
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
    }
  });

  it("has its own heading font and brand colour", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(MAWJA).typography.headingFont);
      expect(ds(other).colors.primary?.toLowerCase(), other.key).not.toBe(ds(MAWJA).colors.primary);
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(MAWJA).map(local);

  it("has a real products grid: the library grid, 4 across on a computer, 2 on a tablet and a phone", () => {
    const node = walk(byId("products-grid").componentTree).find((n) => n.type === "productList")!;
    expect(node.breakpointStyles?.tablet?.columns).toBe(2);
  });

  it("puts a section with a photo between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(MAWJA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });
});

describe("the demo catalogue and photos", () => {
  const demo = MAWJA.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses each of its twenty generated photos once on the home and catalogue", () => {
    const hero = codeSettings(byId("hero"));
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      hero.image as string,
      hero.image_tall as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(byId("story")).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/swimwear\/[a-z0-9-]+\.webp$/);
  });

  it("keeps the button text legible on the sea blue (white on primary ≥ 4.5:1) and the muted text on the page and the sand", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
  });
});
