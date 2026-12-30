/**
 * Duha (`duha`) as a Liquid theme on the kit: the Liquid template checks, the
 * home order of the quality bar, the morning hero, the fabric tiles and the
 * piped footer, the refined motion level, the demo catalogue and photos, and
 * the six uniqueness axes of spec §3.1 against every fashion theme (the
 * lingerie-sleepwear niche's primary, Vella, among them). The registration
 * check (`getCodeTemplate`) passes once Duha is in `CODE_TEMPLATES`;
 * everything else runs standalone.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { BURUM } from "../burum";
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
import { FABRICS } from "./home";
import { DUHA } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "fabrics", "story", "products-category-carousel", "banner", "products-grid", "newsletter"];

testLiquidTemplate(DUHA, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(DUHA, { home: HOME });

const local = localOf("duha");
const byId = (id: string) => homeOf(DUHA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocksOf = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;

describe("duha is an alternate lingerie-sleepwear theme for modest home wear", () => {
  it("keeps its key, industry and name, and is registered", () => {
    expect(DUHA.key).toBe("duha");
    expect(DUHA.category).toBe("fashion");
    expect(DUHA.name).toEqual({ ar: "الضحى", en: "Duha" });
    expect(getCodeTemplate("duha")).toBe(DUHA);
  });

  it("builds its home as Liquid, the two library designs between the kit and bespoke sections", () => {
    expect(homeOf(DUHA).map(local)).toEqual(HOME);
    expect(homeOf(DUHA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on the morning hero: the window light on, both crops, a second link to the newest pieces", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hr--morning");
    expect(hero).toMatchObject({ light: "on", link: "/products", link2: "/products?sort=newest" });
    expect(hero.button2).toEqual({ ar: "وصل حديثًا", en: "New in" });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_tall).toContain("scene-hero-tall");
  });

  it("shows the newest four with centred names under tall photos on the linen band", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "centered", photo_ratio: "portrait", tone: "shelf", link: "/products?sort=newest" });
    expect(shownProducts(DUHA, byId("products"))).toEqual(DUHA.demo.products.slice(0, 4).map((p) => p.title.en));
  });

  it("puts four drawn fabric tiles after the main grid, each its own texture and colour, each searching the shop", () => {
    expect(source(byId("fabrics"))).toContain('class="fb fb--tags-');
    const blocks = blocksOf(byId("fabrics"));
    expect(blocks).toHaveLength(FABRICS.length);
    expect(new Set(blocks.map((b) => b.settings.pattern)).size).toBe(FABRICS.length);
    expect(new Set(blocks.map((b) => b.settings.color)).size).toBe(FABRICS.length);
    blocks.forEach((block, i) => {
      expect(block.settings.name).toEqual(FABRICS[i]!.name);
      expect(decodeURIComponent(String(block.settings.link))).toBe(`/products?search=${FABRICS[i]!.name.ar}`);
      // Every fabric the tiles name is in a demo product's Arabic title, so its search finds something.
      expect(DUHA.demo.products.some((p) => p.title.ar.includes(FABRICS[i]!.name.ar)), FABRICS[i]!.name.en).toBe(true);
    });
    expect(codeSettings(byId("fabrics")).heading).toEqual({ ar: "تسوّق حسب الخامة", en: "Shop by fabric" });
  });

  it("closes on its own piped footer under the centred header, and shows no rating or other invented figure in its demo", () => {
    expect(themeKitParts("duha")).toEqual({ header: "centered", footer: "piping", hero: "morning" });
    for (const product of DUHA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("lets the hero's photo drift with its words on screen, raises the fabric tiles, unmasks the photo bands (both drift) and the newsletter, blurs the rest", () => {
    expect(Object.fromEntries(["hero", "collections", "products", "fabrics", "story", "banner", "newsletter"].map((id) => [id, motion(id)]))).toEqual({
      hero: "none/parallax",
      collections: "blur/",
      products: "blur/",
      fabrics: "rise/",
      story: "reveal/parallax",
      banner: "reveal/parallax",
      newsletter: "reveal/",
    });
  });

  it("leaves the header and footer still", () => {
    const config = DUHA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/** Spec §3.1: six axes, each different from every template of the niche (Vella) and the industry. */
describe("it is none of the fashion themes in other colours", () => {
  const kitSiblings: TemplateDefinition[] = [VELLA, STREETWEAR, FASHION_LUXE, ZAY, FASHION_BOLD, SPORTS_LUXE, SITARA, FASHION_WARM, MAWJA, TIRAZ, SIBGHA, BURUM];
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
      expect(pair(other.key), other.key).not.toBe(pair("duha"));
      expect(themeKitParts(other.key)!.footer, other.key).not.toBe("piping");
    }
  });

  it("2. has its own hero composition (no fashion theme uses the morning hero)", () => {
    for (const other of kitSiblings) {
      expect(heroLook(other), other.key).not.toBe(heroLook(DUHA));
      expect(themeKitParts(other.key)!.hero, other.key).not.toBe("morning");
    }
  });

  it("3. has its own main card", () => {
    for (const other of kitSiblings) expect(mainCard(other), other.key).not.toBe(mainCard(DUHA));
  });

  it("4. has its own type pairing and heading font", () => {
    const fonts = (t: TemplateDefinition) => `${ds(t).typography.headingFont}+${ds(t).typography.bodyFont}`;
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(fonts(other), other.key).not.toBe(fonts(DUHA));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(DUHA).typography.headingFont);
    }
  });

  it("5. has its own palette family: the primary's hue and the page colour", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(hue(ds(other).colors.primary!), other.key).not.toBe(hue(ds(DUHA).colors.primary!));
      expect(ds(other).colors.background?.toLowerCase(), other.key).not.toBe(ds(DUHA).colors.background);
    }
  });

  it("6. has its own home rhythm", () => {
    for (const other of kitSiblings) expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(DUHA).map(local);

  it("puts a section with a photo between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(DUHA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("shows different products in the main grid, the library grid and the category row", () => {
    const main = shownProducts(DUHA, byId("products"));
    const grid = shownProducts(DUHA, byId("products-grid")).slice(0, 4);
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex)!;
    const category = DUHA.demo.categories[Number(row.props.categoryIndex) - 1]!;
    const inRow = DUHA.demo.products.filter((p) => p.categoryId === category.id).map((p) => p.title.en);
    expect(new Set([...main, ...grid, ...inRow]).size).toBe(main.length + grid.length + inRow.length);
  });
});

describe("the demo catalogue, copy and photos", () => {
  const demo = DUHA.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses each of its twenty generated photos once, all its own (not Vella's)", () => {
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
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/lingerie-sleepwear-duha\/[a-z0-9-]+\.webp$/);
  });

  it("never names sleep, the body or lingerie in its copy (template-copywriter §2, §3)", () => {
    // Every word of the demo and the content, without the photo URLs (their folder names the niche).
    const text = JSON.stringify([demo, CONTENT], (_, v: unknown) => (typeof v === "string" && v.startsWith("http") ? "" : v));
    for (const word of ["نوم", "جلد", "جسم", "لانجري", "sleep", "skin", "body", "lingerie", "bedtime"]) expect(text.toLowerCase(), word).not.toContain(word);
  });

  it("keeps the button text legible on the mauve (white on primary ≥ 4.5:1) and every text on the page, the shelf and the product paper", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]) {
      for (const paper of [THEME.colors.background, THEME.colors.secondary, STAGE_PAPER]) expect(contrastRatio(ink, paper)).toBeGreaterThanOrEqual(4.5);
    }
    // The fabric tags are paper on the cloth colours: their words are the ink on the page colour.
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.background)).toBeGreaterThanOrEqual(7);
  });
});
