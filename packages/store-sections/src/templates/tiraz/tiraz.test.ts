/**
 * Tiraz (`tiraz`, an alternate template of the `menswear` niche) as a Liquid
 * theme on the kit: the Liquid template checks (written as registered: the
 * catalogue checks, `getCodeTemplate("tiraz")` included, fail until the lead
 * adds it to the catalog), the home order of the quality bar, the olive
 * editorial hero, the fabric-and-fit signature, the refined motion level, the
 * demo catalogue and photos, and the six axes of spec §3.1 on which it differs
 * from every fashion theme (Zay, the niche's primary, included).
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
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MAWJA } from "../mawja";
import { MIHNA } from "../mihna";
import { OFFER_COPY } from "../no-discounts";
import { NOURA } from "../noura";
import { SITARA } from "../retired/sitara";
import { SPORTS_LUXE } from "../sports-luxe";
import { STREETWEAR } from "../streetwear";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { VELLA } from "../vella";
import { ZAY } from "../zay";
import { DEMO, PHOTO_FOLDER } from "./demo";
import { DOTS } from "./home";
import { TIRAZ } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "fabric", "products-category-carousel", "banner", "products-grid", "newsletter"];

testLiquidTemplate(TIRAZ, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(TIRAZ, { home: HOME });

const local = localOf("tiraz");
const byId = (id: string) => homeOf(TIRAZ).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

describe("tiraz is a menswear alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(TIRAZ.key).toBe("tiraz");
    expect(TIRAZ.category).toBe("fashion");
    expect(TIRAZ.name).toEqual({ ar: "طراز", en: "Tiraz" });
    expect(getCodeTemplate("tiraz")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(TIRAZ).map(local)).toEqual(HOME);
    expect(homeOf(TIRAZ).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the title as the picture: the editorial hero below it, on the olive band, the rail photo framed", () => {
    expect(source(byId("hero"))).toContain("hr--editorial");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ layout: "below", tone: "brand" });
    expect(hero.image).toContain("scene-hero-tall");
    expect(hero.image_alt).toBeTruthy();
    expect(ds(TIRAZ).typography).toMatchObject({ headingFont: "Noto Kufi Arabic", bodyFont: "Cairo" });
  });

  it("shows the kinds as tall tiles named on a card, and the newest on framed 3:4 cards over the stone paper", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid", shape: "portrait", label: "card" });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "framed", photo_ratio: "portrait", links: "categories", links_style: "chips" });
    expect(ds(TIRAZ).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "cover", background: STAGE_PAPER });
  });

  it("has its signature: the shirt laid flat, four dots on its notes, and three cuts", () => {
    const fabric = byId("fabric");
    expect(source(fabric)).toContain('data-sf-hotspot="text"');
    const s = codeSettings(fabric);
    expect(s.image).toContain("scene-story");
    expect(s.heading).toEqual({ ar: "الخامة والقصّة", en: "Cloth and cut" });
    DOTS.forEach(([x, y], i) => {
      expect(s[`note_${i + 1}_x`]).toBe(x);
      expect(s[`note_${i + 1}_y`]).toBe(y);
      expect((s[`note_${i + 1}_title`] as { ar: string }).ar, `note ${i + 1}`).toBeTruthy();
      expect((s[`note_${i + 1}_text`] as { ar: string }).ar, `note ${i + 1}`).toBeTruthy();
    });
    expect([1, 2, 3].map((n) => (s[`fit_${n}_title`] as { en: string }).en)).toEqual(["Slim", "Regular", "Relaxed"]);
  });

  it("sets the banner wide on the page and the sign-up beside its form on the olive band", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "wide", tone: "page" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "split", tone: "brand", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of TIRAZ.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, unmasks the photo sections, blurs in the rest; the flat-lay never drifts", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("fabric")).toBe("reveal/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("leaves the header and footer still", () => {
    const config = TIRAZ.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it differs from every fashion theme on the six axes (spec §3.1)", () => {
  const kitSiblings: TemplateDefinition[] = [ZAY, FASHION_LUXE, VELLA, STREETWEAR, FASHION_BOLD, SPORTS_LUXE, SITARA, FASHION_WARM, MAWJA];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.align, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    return [s.card_style ?? "", s.photo_ratio ?? ""].join("/");
  };
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d === 0) return -1;
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const hueGap = (a: number, b: number) => (a < 0 || b < 0 ? 180 : Math.min(Math.abs(a - b), 360 - Math.abs(a - b)));
  const mine = ds(TIRAZ);

  it("1. its header and footer pair", () => {
    expect(themeKitParts("tiraz")).toEqual({ header: "centered", footer: "columns", hero: "editorial" });
    for (const other of kitSiblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+columns");
    }
  });

  it("2. its hero composition", () => {
    for (const other of kitSiblings) expect(heroLook(other), other.key).not.toBe(heroLook(TIRAZ));
  });

  it("3. its main card and photo ratio", () => {
    for (const other of kitSiblings) expect(cardLook(other), other.key).not.toBe(cardLook(TIRAZ));
  });

  it("4. its type pairing (and a heading face no fashion theme sets)", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(`${theirs.headingFont}+${theirs.bodyFont}`, other.key).not.toBe(`${mine.typography.headingFont}+${mine.typography.bodyFont}`);
    }
  });

  it("5. its palette family: the primary's hue at least 30° from every other, and its own page colour", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      const theirs = ds(other).colors;
      expect(hueGap(hue(theirs.primary!.toLowerCase()), hue(mine.colors.primary!)), other.key).toBeGreaterThanOrEqual(30);
      expect(theirs.background?.toLowerCase(), other.key).not.toBe(mine.colors.background);
    }
  });

  it("6. its home rhythm: order and kinds of sections", () => {
    for (const other of kitSiblings) expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
    for (const other of [...kitSiblings, ...handWritten]) expect(homeOf(other).map(localOf(other.key)), other.key).not.toContain("fabric");
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(TIRAZ).map(local);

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
      const between = homeOf(TIRAZ).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(TIRAZ, byId("products"));
    const grid = shownProducts(TIRAZ, byId("products-grid"));
    const row = shownProducts(TIRAZ, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(TIRAZ).map((section) => titleOf(TIRAZ, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has four categories of at least three products each", () => {
    expect(DEMO.categories).toHaveLength(4);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses each of its twenty generated photos once, all from its own folder (never Zay's)", () => {
    const config = TIRAZ.config();
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("fabric")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the button text legible on the olive (white on primary ≥ 4.5:1) and the muted text on the page and the khaki", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer, no fabric or size claim, and every bound text in both languages", () => {
    const config = TIRAZ.config();
    const claims = /100\s*%|١٠٠|مصري|egyptian cotton|premium|فاخر|أصلي|original|guarantee|ضمان|مقاسات? حتى|xxl|\bs[–-]xl\b/i;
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
});
