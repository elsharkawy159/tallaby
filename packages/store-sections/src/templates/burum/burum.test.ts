/**
 * Burum (`burum`) as a Liquid theme on the kit: the Liquid template checks,
 * the home order of the quality bar, the age strip and the hem footer, the
 * refined motion level, the demo catalogue and photos, and the six uniqueness
 * axes of spec §3.1 against every fashion theme (the kidswear niche's primary,
 * Fashion warm, among them). The registration check (`getCodeTemplate`)
 * passes once the lead registers it; everything else runs standalone.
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
import { SIBGHA } from "../sibgha";
import { SITARA } from "../retired/sitara";
import { SPORTS_LUXE } from "../sports-luxe";
import { STREETWEAR } from "../streetwear";
import { testThemeHome } from "../theme-home.test-lib";
import { TIRAZ } from "../tiraz";
import type { TemplateDefinition } from "../types";
import { VELLA } from "../vella";
import { ZAY } from "../zay";
import { AGES } from "./home";
import { BURUM } from "./index";
import { THEME } from "./theme";

const HOME = ["hero", "collections", "products", "ages", "banner", "products-category-carousel", "story", "products-grid", "newsletter"];

testLiquidTemplate(BURUM, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(BURUM, { home: HOME });

const local = localOf("burum");
const byId = (id: string) => homeOf(BURUM).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocksOf = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;

describe("burum is an alternate kidswear theme", () => {
  it("keeps its key, industry and name, and is registered", () => {
    expect(BURUM.key).toBe("burum");
    expect(BURUM.category).toBe("fashion");
    expect(BURUM.name).toEqual({ ar: "برعم", en: "Burum" });
    expect(getCodeTemplate("burum")).toBe(BURUM);
  });

  it("builds its home as Liquid, the two library designs between the kit and bespoke sections", () => {
    expect(homeOf(BURUM).map(local)).toEqual(HOME);
    expect(homeOf(BURUM).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on its words: the editorial hero inline, two small photos in the headline and the kinds as quick links", () => {
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ layout: "inline", tone: "page", link: "/products" });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_2).toContain("scene-hero-pill");
    expect(hero.heading_mid).toEqual({ ar: "وفساتين", en: "and dresses" });
    expect(blocksOf(byId("hero")).filter((block) => block.type === "chip")).toHaveLength(4);
  });

  it("shows the newest four on butter shelf panels with tall white frames", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "shelf", photo_ratio: "portrait", wishlist: true, link: "/products?sort=newest" });
    expect(shownProducts(BURUM, byId("products"))).toEqual(BURUM.demo.products.slice(0, 4).map((p) => p.title.en));
  });

  it("places the age strip after the main grid: four groups, smallest first, every tile its own colour and drawing", () => {
    expect(source(byId("ages"))).toContain('class="ag ag--align-');
    const blocks = blocksOf(byId("ages"));
    expect(blocks.map((b) => b.settings.label)).toEqual(AGES.map((age) => age.label));
    expect(new Set(blocks.map((b) => b.settings.color)).size).toBe(AGES.length);
    expect(new Set(blocks.map((b) => b.settings.figure)).size).toBe(AGES.length);
    // Labels only: no age range or size is written for the seller.
    for (const block of blocks) expect(block.settings.note).toEqual({ ar: "", en: "" });
    for (const age of AGES) expect(`${age.label.ar} ${age.label.en}`).not.toMatch(/[0-9٠-٩]/);
  });

  it("closes on its own hem footer under the centred header, and shows no rating or other invented figure in its demo", () => {
    expect(themeKitParts("burum")).toEqual({ header: "centered", footer: "hem", hero: "editorial" });
    for (const product of BURUM.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("fades the hero's words out on exit, scales the age tiles in, unmasks the photo bands (both drift) and the newsletter, blurs the rest", () => {
    expect(Object.fromEntries(["hero", "collections", "products", "ages", "banner", "story", "newsletter"].map((id) => [id, motion(id)]))).toEqual({
      hero: "none/fade-exit",
      collections: "blur/",
      products: "blur/",
      ages: "scale/",
      banner: "reveal/parallax",
      story: "reveal/parallax",
      newsletter: "reveal/",
    });
  });

  it("leaves the header and footer still", () => {
    const config = BURUM.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/** Spec §3.1: six axes, each different from every template of the niche (Fashion warm) and the industry. */
describe("it is none of the fashion themes in other colours", () => {
  const kitSiblings: TemplateDefinition[] = [FASHION_WARM, STREETWEAR, FASHION_LUXE, VELLA, ZAY, FASHION_BOLD, SPORTS_LUXE, SITARA, MAWJA, SIBGHA, TIRAZ];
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

  it("1. has its own header and footer pair", () => {
    const pair = (key: string) => `${themeKitParts(key)!.header}+${themeKitParts(key)!.footer}`;
    for (const other of kitSiblings) expect(pair(other.key), other.key).not.toBe(pair("burum"));
    // Its footer is its own, not a kit variant.
    for (const other of kitSiblings) expect(themeKitParts(other.key)!.footer, other.key).not.toBe("hem");
  });

  it("2. has its own hero composition (no fashion theme uses the inline editorial hero)", () => {
    for (const other of kitSiblings) {
      expect(heroLook(other), other.key).not.toBe(heroLook(BURUM));
      expect(codeSettings(homeOf(other)[0]!).layout, other.key).not.toBe("inline");
    }
  });

  it("3. has its own main card", () => {
    for (const other of kitSiblings) expect(mainCard(other), other.key).not.toBe(mainCard(BURUM));
  });

  it("4. has its own type pairing and heading font", () => {
    const fonts = (t: TemplateDefinition) => `${ds(t).typography.headingFont}+${ds(t).typography.bodyFont}`;
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(fonts(other), other.key).not.toBe(fonts(BURUM));
      expect(ds(other).typography.headingFont, other.key).not.toBe(ds(BURUM).typography.headingFont);
    }
  });

  it("5. has its own palette family: the primary's hue and the page colour", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      expect(hue(ds(other).colors.primary!), other.key).not.toBe(hue(ds(BURUM).colors.primary!));
      expect(ds(other).colors.background?.toLowerCase(), other.key).not.toBe(ds(BURUM).colors.background);
    }
  });

  it("6. has its own home rhythm", () => {
    for (const other of kitSiblings) expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(BURUM).map(local);

  it("puts a section with a photo between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(BURUM).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("shows different products in the main grid, the library grid and the category row", () => {
    const main = shownProducts(BURUM, byId("products"));
    const grid = shownProducts(BURUM, byId("products-grid")).slice(0, 4);
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex)!;
    const category = BURUM.demo.categories[Number(row.props.categoryIndex) - 1]!;
    const inRow = BURUM.demo.products.filter((p) => p.categoryId === category.id).map((p) => p.title.en);
    expect(new Set([...main, ...grid, ...inRow]).size).toBe(main.length + grid.length + inRow.length);
  });
});

describe("the demo catalogue and photos", () => {
  const demo = BURUM.demo;

  it("has four categories of at least three products each", () => {
    expect(demo.categories).toHaveLength(4);
    for (const category of demo.categories) expect(demo.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses each of its twenty generated photos once, all its own (not Fashion warm's)", () => {
    const hero = codeSettings(byId("hero"));
    const photos = [
      ...demo.products.map((p) => p.image),
      ...demo.categories.map((c) => c.image),
      hero.image as string,
      hero.image_2 as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(byId("story")).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/library-media\/editions\/kidswear-burum\/[a-z0-9-]+\.webp$/);
  });

  it("keeps the button text legible on the eucalyptus (white on primary ≥ 4.5:1) and every text on the page and the shelf", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]) {
      for (const paper of [THEME.colors.background, THEME.colors.secondary]) expect(contrastRatio(ink, paper)).toBeGreaterThanOrEqual(4.5);
    }
    // The age tiles' words are the ink.
    for (const age of AGES) expect(contrastRatio(THEME.colors.foreground, age.color)).toBeGreaterThanOrEqual(4.5);
  });
});
