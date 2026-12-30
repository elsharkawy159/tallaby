/**
 * Sibgha (`sibgha`) as a Liquid theme on the kit: the Liquid template checks,
 * the home order of the quality bar, the drop, the colour wall and the label
 * footer, the cinematic motion level, the demo catalogue and photos, and the
 * six uniqueness axes of spec §3.1 against every fashion theme (the t-shirts
 * niche's primary, Streetwear, among them). The registration checks
 * (`getCodeTemplate`, "in the catalogue") pass once the lead registers it;
 * everything else runs standalone.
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
import { codeSettings, homeOf, localOf, shownProducts, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MAWJA } from "../mawja";
import { MIHNA } from "../mihna";
import { NOURA } from "../noura";
import { SITARA } from "../retired/sitara";
import { SPORTS_LUXE } from "../sports-luxe";
import { STREETWEAR } from "../streetwear";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { VELLA } from "../vella";
import { ZAY } from "../zay";
import { SWATCHES } from "./home";
import { SIBGHA } from "./index";
import { THEME } from "./theme";

const HOME = ["hero", "collections", "products", "colours", "products-category-carousel", "story", "products-grid", "newsletter"];

testLiquidTemplate(SIBGHA, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(SIBGHA, { home: HOME });

const local = localOf("sibgha");
const byId = (id: string) => homeOf(SIBGHA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocksOf = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;

describe("sibgha is an alternate t-shirts theme", () => {
  it("keeps its key, industry and name, and is registered", () => {
    expect(SIBGHA.key).toBe("sibgha");
    expect(SIBGHA.category).toBe("fashion");
    expect(SIBGHA.name).toEqual({ ar: "صبغة", en: "Sibgha" });
    expect(getCodeTemplate("sibgha")).toBe(SIBGHA);
  });

  it("builds its home as Liquid, the two library designs between the kit and bespoke sections", () => {
    expect(homeOf(SIBGHA).map(local)).toEqual(HOME);
    expect(homeOf(SIBGHA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on the rail of hoodies: the full hero as a wide banner, the words at the start, its tall phone crop", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hr--full");
    expect(hero).toMatchObject({ align: "start", height: "banner", frame: "bleed" });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_tall).toContain("scene-hero-tall");
  });

  it("places the drop as its main products section, on the violet band, showing the newest four", () => {
    expect(source(byId("products"))).toContain('class="dp dp--tone-');
    expect(codeSettings(byId("products"))).toMatchObject({ tone: "brand", link: "/products?sort=newest", items: { source: "newest", limit: 4 } });
    expect(shownProducts(SIBGHA, byId("products"))).toEqual(SIBGHA.demo.products.slice(0, 4).map((p) => p.title.en));
  });

  it("puts ten dye swatches under the colour wall, each searching the shop for its colour", () => {
    const blocks = blocksOf(byId("colours"));
    expect(blocks).toHaveLength(SWATCHES.length);
    blocks.forEach((block, i) => {
      expect(block.settings.color).toBe(SWATCHES[i]!.color);
      expect(block.settings.name).toEqual(SWATCHES[i]!.name);
      expect(decodeURIComponent(String(block.settings.link))).toBe(`/products?search=${SWATCHES[i]!.name.ar}`);
    });
    expect(codeSettings(byId("colours")).image).toContain("scene-banner");
  });

  it("closes on its own label footer, and shows no rating or other invented figure in its demo", () => {
    expect(themeKitParts("sibgha")).toEqual({ header: "minimal", footer: "label", hero: "full" });
    for (const product of SIBGHA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the cinematic motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("pushes into the hero, raises the drop's heading word by word, unmasks the colour wall, the story and the newsletter (the first two drift), blurs the categories", () => {
    expect(Object.fromEntries(["hero", "collections", "products", "colours", "story", "newsletter"].map((id) => [id, motion(id)]))).toEqual({
      hero: "none/zoom",
      collections: "blur/",
      products: "words/",
      colours: "reveal/parallax",
      story: "reveal/parallax",
      newsletter: "reveal/",
    });
  });

  it("leaves the header and footer still", () => {
    const config = SIBGHA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/** Spec §3.1: six axes, each different from every template of the niche (Streetwear) and the industry. */
describe("it is none of the fashion themes in other colours", () => {
  const kitSiblings: TemplateDefinition[] = [STREETWEAR, FASHION_LUXE, VELLA, ZAY, FASHION_BOLD, SPORTS_LUXE, SITARA, FASHION_WARM, MAWJA];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
  const ds = (template: TemplateDefinition) => template.config().designSystem;
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.tone, s.frame, s.image_shape, s.height, s.align].map((v) => String(v ?? "")).join(":");
  };
  const mainCard = (template: TemplateDefinition) => {
    const main = homeOf(template).find((section) => localOf(template.key)(section) === "products")!;
    const s = codeSettings(main);
    // A bespoke products section draws its own card: its root class names it.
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

  it("1. has its own header and footer pair", () => {
    const pair = (key: string) => `${themeKitParts(key)!.header}+${themeKitParts(key)!.footer}`;
    for (const other of kitSiblings) expect(pair(other.key), other.key).not.toBe(pair("sibgha"));
  });

  it("2. has its own hero composition", () => {
    for (const other of kitSiblings) expect(heroLook(other), other.key).not.toBe(heroLook(SIBGHA));
  });

  it("3. has its own main card", () => {
    for (const other of kitSiblings) expect(mainCard(other), other.key).not.toBe(mainCard(SIBGHA));
  });

  it("4. has its own type pairing and heading font", () => {
    const fonts = (t: TemplateDefinition) => `${ds(t).typography.headingFont}+${ds(t).typography.bodyFont}`;
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(fonts(other), other.key).not.toBe(fonts(SIBGHA));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(SIBGHA).typography.headingFont);
    }
  });

  it("5. has its own palette family: the primary's hue and the page colour", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(hue(ds(other).colors.primary!), other.key).not.toBe(hue(ds(SIBGHA).colors.primary!));
      expect(ds(other).colors.background?.toLowerCase(), other.key).not.toBe(ds(SIBGHA).colors.background);
    }
  });

  it("6. has its own home rhythm", () => {
    for (const other of kitSiblings) expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(SIBGHA).map(local);

  it("puts a section with a photo between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(SIBGHA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("shows four different products in the drop, the grid and the category row", () => {
    const drop = shownProducts(SIBGHA, byId("products"));
    const grid = shownProducts(SIBGHA, byId("products-grid")).slice(0, 4);
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex)!;
    const category = SIBGHA.demo.categories[Number(row.props.categoryIndex) - 1]!;
    const inRow = SIBGHA.demo.products.filter((p) => p.categoryId === category.id).map((p) => p.title.en);
    expect(new Set([...drop, ...grid, ...inRow]).size).toBe(drop.length + grid.length + inRow.length);
  });
});

describe("the demo catalogue and photos", () => {
  const demo = SIBGHA.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses each of its twenty generated photos once, all its own (not Streetwear's)", () => {
    const hero = codeSettings(byId("hero"));
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      hero.image as string,
      hero.image_tall as string,
      codeSettings(byId("colours")).image as string,
      codeSettings(byId("story")).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/tshirts-sibgha\/[a-z0-9-]+\.webp$/);
  });

  it("keeps the button text legible on the violet (white on primary ≥ 4.5:1) and every text on the page and the shelf", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]) {
      for (const paper of [THEME.colors.background, THEME.colors.secondary]) expect(contrastRatio(ink, paper)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
