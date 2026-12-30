/**
 * Hindam (`hindam`, the second alternate template of the `menswear` niche) as
 * a Liquid theme on the kit: the Liquid template checks (written as
 * registered: the catalogue checks, `getCodeTemplate("hindam")` included, fail
 * until the lead adds it to the catalog), the home order of the quality bar,
 * the full rail hero, the occasion board signature (kept on apply), the
 * refined motion level, the demo catalogue and photos, and the six axes of
 * spec §3.1 on which it differs from every fashion theme (Zay and Tiraz, the
 * niche's primary and first alternate, included).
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
import { HAFFA } from "../haffa";
import { JOURI } from "../jouri";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MAWJA } from "../mawja";
import { MIHNA } from "../mihna";
import { OFFER_COPY } from "../no-discounts";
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
import { CONTENT, DEMO, PHOTO_FOLDER } from "./demo";
import { HINDAM } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "occasions", "products-grid", "banner", "products-category-carousel", "newsletter"];

// The occasion board is kept on apply: it lists the store's own categories (a list setting), so its looks link to them.
testLiquidTemplate(HINDAM, { homeEssentials: ["hero", "collections", "products", "occasions", "products-grid", "products-category-carousel"] });
testThemeHome(HINDAM, { home: HOME });

const local = localOf("hindam");
const byId = (id: string) => homeOf(HINDAM).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

describe("hindam is a menswear alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(HINDAM.key).toBe("hindam");
    expect(HINDAM.category).toBe("fashion");
    expect(HINDAM.name).toEqual({ ar: "هندام", en: "Hindam" });
    expect(getCodeTemplate("hindam")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(HINDAM).map(local)).toEqual(HOME);
    expect(homeOf(HINDAM).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-grid", "products-category-carousel"]);
  });

  it("opens on the rail of suits: the full hero at screen height, the words at the start, a tall crop for phones", () => {
    expect(source(byId("hero"))).toContain("hr--full");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ media: "image", align: "start", height: "screen", frame: "bleed" });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_tall).toContain("scene-hero-tall");
    expect(hero.image_alt).toBeTruthy();
    expect(ds(HINDAM).typography).toMatchObject({ headingFont: "Lateef", bodyFont: "Almarai" });
  });

  it("lists the kinds as huge names beside the first one's tile, and the newest on overlay cards over the flannel paper", () => {
    expect(source(byId("collections"))).toContain("cl--");
    expect(codeSettings(byId("collections"))).toMatchObject({ style: "big", lead: "tile" });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "overlay", photo_ratio: "portrait" });
    expect(ds(HINDAM).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "cover", background: STAGE_PAPER });
  });

  it("has its signature: four looks on the charcoal band, each a tagged photo, its pieces and its category", () => {
    const board = byId("occasions");
    expect(source(board)).toContain('class="oc oc--{{ s.tone }}"');
    const s = codeSettings(board);
    expect(s).toMatchObject({ tone: "ink", categories: { source: "all", limit: 4 } });
    expect(s.heading).toEqual(CONTENT.features!.title);
    expect([1, 2, 3, 4].map((n) => (s[`look_${n}_title`] as { en: string }).en)).toEqual(["Wedding", "Eid", "Office", "Weekend"]);
    [1, 2, 3, 4].forEach((n) => {
      expect(s[`look_${n}_image`], `look ${n}`).toContain(`scene-look-${n}`);
      expect((s[`look_${n}_pieces`] as { ar: string }).ar, `look ${n}`).toContain("،");
      expect((s[`look_${n}_alt`] as { ar: string }).ar, `look ${n}`).toBeTruthy();
    });
    expect(s.cta).toEqual({ ar: "تسوّق", en: "Shop" });
    // Each look links to the store's Nth category: the wedding to suits, Eid to blazers, the office to shirts, the weekend to trousers.
    expect(DEMO.categories.slice(0, 4).map((c) => c.name.en)).toEqual(["Suits", "Blazers", "Formal shirts", "Dress trousers"]);
  });

  it("sets the banner as a card over the wide photo, and the sign-up as a letter on the canvas band", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "overlap", tone: "page" });
    expect(codeSettings(byId("banner")).image).toContain("scene-banner");
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "letter", tone: "shelf", form: "newsletter" });
  });

  it("closes on its own tape footer under the minimal header", () => {
    expect(themeKitParts("hindam")).toMatchObject({ header: "minimal" });
    expect(source(HINDAM.config().footer!)).toContain('class="ft ft--tape"');
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of HINDAM.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the board's heading word by word, unmasks the photo sections", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("occasions")).toBe("words/");
    expect(motion("banner").split("/")[0]).toBe("reveal");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("never pins the board (sticky steps are the cinematic level's)", () => {
    expect(source(byId("occasions"))).not.toContain("data-sf-steps");
  });

  it("leaves the header and footer still", () => {
    const config = HINDAM.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every fashion theme of the catalog (Zay, the niche's
 * primary, and Tiraz, its first alternate, first) and the fashion alternates of
 * the waves in the repo before they are registered (Burum, Duha, Haffa, Siyyan).
 */
describe("it differs from every fashion theme on the six axes (spec §3.1)", () => {
  const kitSiblings: TemplateDefinition[] = [ZAY, TIRAZ, SIBGHA, STREETWEAR, FASHION_LUXE, FASHION_BOLD, FASHION_WARM, MAWJA, SITARA, VELLA, SPORTS_LUXE];
  const wave: TemplateDefinition[] = [BURUM, DUHA, HAFFA, SIYYAN];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
  const themes = [...kitSiblings, ...wave];
  const all = [...themes, ...handWritten];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.align, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    return [s.card_style ?? "", s.photo_ratio ?? ""].join("/");
  };
  /** CIE L*a*b* (D65) of a hex colour, for the colour distance between two primaries. */
  const lab = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [x, y, z] = [(r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, r * 0.2126 + g * 0.7152 + b * 0.0722, (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883].map(f) as [number, number, number];
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const;
  };
  const deltaE = (a: string, b: string) => {
    const [p, q] = [lab(a), lab(b)];
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  };
  const mine = ds(HINDAM);

  it("1. its header and footer pair (every kit pair is taken in fashion, so the footer is its own)", () => {
    expect(themeKitParts("hindam")).toMatchObject({ header: "minimal", footer: "tape" });
    for (const other of themes) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("minimal+tape");
      expect(theirs.footer, other.key).not.toBe("tape");
    }
  });

  it("2. its hero composition", () => {
    for (const other of themes) expect(heroLook(other), other.key).not.toBe(heroLook(HINDAM));
  });

  it("3. its main card and photo ratio (and a card style no fashion theme uses)", () => {
    for (const other of themes) {
      expect(cardLook(other), other.key).not.toBe(cardLook(HINDAM));
      expect(cardLook(other).split("/")[0], other.key).not.toBe("overlay");
    }
  });

  it("4. its type pairing (and a heading face no fashion theme sets)", () => {
    for (const other of all) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(`${theirs.headingFont}+${theirs.bodyFont}`, other.key).not.toBe(`${mine.typography.headingFont}+${mine.typography.bodyFont}`);
    }
  });

  // Nineteen fashion primaries leave no hue 30° from all of them, so the family is measured as a colour distance:
  // the primary at least 20 ΔE (CIE76) from every other, and a page colour of its own.
  it("5. its palette family: the primary at least 20 ΔE from every other, and its own page colour", () => {
    for (const other of all) {
      const theirs = ds(other).colors;
      expect(deltaE(theirs.primary!.toLowerCase(), mine.colors.primary!), other.key).toBeGreaterThanOrEqual(20);
      expect(theirs.background?.toLowerCase(), other.key).not.toBe(mine.colors.background);
    }
  });

  it("6. its home rhythm: order and kinds of sections", () => {
    for (const other of themes) expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
    for (const other of all) expect(homeOf(other).map(localOf(other.key)), other.key).not.toContain("occasions");
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(HINDAM).map(local);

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
      const between = homeOf(HINDAM).slice(at[k - 1]! + 1, at[k]);
      const hasPhoto = (section: SectionInstance) => {
        if (!isLiquidSection(section)) return false;
        const s = codeSettings(section);
        return Boolean(s.image) || [1, 2, 3, 4].some((n) => Boolean(s[`look_${n}_image`]));
      };
      expect(between.some(hasPhoto)).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Dress trousers");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(HINDAM, byId("products"));
    const grid = shownProducts(HINDAM, byId("products-grid"));
    const row = shownProducts(HINDAM, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(HINDAM).map((section) => titleOf(HINDAM, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has five categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(5);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its twenty-eight photos once, all from its own folder (never Zay's or Tiraz's)", () => {
    const config = HINDAM.config();
    const board = codeSettings(byId("occasions"));
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("hero")).image_tall as string,
      ...[1, 2, 3, 4].map((n) => board[`look_${n}_image`] as string),
      codeSettings(byId("banner")).image as string,
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(28);
    expect(new Set(photos).size).toBe(28);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the text legible: white on the saddle, the saddle and the muted on the page and the canvas, the page on the charcoal band", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
    // The board and the footer set the page colour on the ink.
    expect(contrastRatio(THEME.colors.background, THEME.colors.foreground)).toBeGreaterThanOrEqual(7);
  });

  it("carries no offer, no fabric, size or tailoring claim, and every bound text in both languages", () => {
    const config = HINDAM.config();
    const claims = /100\s*%|١٠٠|مصري|egyptian|italian|إيطالي|wool|صوف|حرير|silk|جلد طبيعي|genuine|premium|فاخر|أصلي|original|guarantee|ضمان|تفصيل|خياطة|تعديل|alteration|tailor-made|made to measure|مقاسات? حتى|xxl|\bs[–-]xl\b/i;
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
    for (const product of DEMO.products) expect(claims.test(JSON.stringify(product)), product.slug).toBe(false);
  });

  it("keeps the theme's name out of every bound text (the Liquid checks forbid it in section code)", () => {
    const text = JSON.stringify(CONTENT);
    expect(text).not.toMatch(/ه[ً-ْ]*ن[ً-ْ]*د[ً-ْ]*ا[ً-ْ]*م/);
  });
});
