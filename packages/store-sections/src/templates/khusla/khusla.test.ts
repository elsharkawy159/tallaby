/**
 * Khusla (`khusla`, an alternate template of the `haircare` niche) as a Liquid
 * theme on the kit: the Liquid template checks (written as registered: the
 * catalogue checks, `getCodeTemplate("khusla")` included, fail until the lead
 * adds it to the catalog), the home order of the quality bar, the ticket hero,
 * the routine signature, the refined motion level, the demo catalogue and
 * photos, and the six axes of spec §3.1 on which it differs from every beauty
 * and health theme (Sage, the niche's primary, included).
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { BARBER } from "../barber";
import { BEAUTY_BOLD } from "../beauty-bold";
import { BEAUTY_LUXE } from "../beauty-luxe";
import { BOTANICA } from "../botanica";
import { getCodeTemplate } from "../catalog";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { NADA } from "../nada";
import { OFFER_COPY } from "../no-discounts";
import { PERFUMES_BOLD } from "../perfumes-bold";
import { PURE } from "../pure";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { WARD } from "../ward";
import { CONTENT, DEMO, PHOTO_FOLDER } from "./demo";
import { KHUSLA } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "routine", "products-category-carousel", "banner", "products-grid", "newsletter"];

// The routine is kept on apply: it lists the store's own categories (a list setting), so its steps link to them.
testLiquidTemplate(KHUSLA, { homeEssentials: ["hero", "collections", "products", "routine", "products-category-carousel", "products-grid"] });
testThemeHome(KHUSLA, { home: HOME });

const local = localOf("khusla");
const byId = (id: string) => homeOf(KHUSLA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocks = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;
const ds = (template: TemplateDefinition) => template.config().designSystem;

/** No medical, growth or result claim, no ingredient benefit, no "original" or guarantee (template-copywriter §3). */
const CLAIMS =
  /تساقط|إنبات|نمو|يعالج|علاج|يصلح|إصلاح|يقوّي|تقوية|يمنع|نتائج|مضمون|ضمان|طبي|أصلي|فاخر|100\s*%|١٠٠|hair loss|growth|grow|repair|treat|cure|strengthen|prevent|results?\b|guarantee|clinical|medical|original|premium|luxur/i;

describe("khusla is a haircare alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(KHUSLA.key).toBe("khusla");
    expect(KHUSLA.category).toBe("beauty");
    expect(KHUSLA.name).toEqual({ ar: "خصلة", en: "Khusla" });
    expect(getCodeTemplate("khusla")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(KHUSLA).map(local)).toEqual(HOME);
    expect(homeOf(KHUSLA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on a ticket over the tile-ledge photo, with two mood photos beside it and no numbers", () => {
    const hero = byId("hero");
    expect(source(hero)).toContain("hm--ticket");
    expect(codeSettings(hero)).toMatchObject({ layout: "ticket", numbered: false, link: "/products?sort=newest" });
    expect(codeSettings(hero).image).toContain("scene-hero-wide");
    expect(codeSettings(hero).image_alt).toBeTruthy();
    const tiles = blocks(hero).filter((b) => b.type === "tile");
    expect(tiles.map((t) => String(t.settings.image))).toEqual([expect.stringContaining("scene-hero-tile-1"), expect.stringContaining("scene-hero-tile-2")]);
    for (const tile of tiles) expect((tile.settings.image_alt as { ar: string }).ar).toBeTruthy();
    expect(ds(KHUSLA).typography).toMatchObject({ headingFont: "IBM Plex Sans Arabic", bodyFont: "Tajawal" });
  });

  it("shows the six kinds as a bento with names on tags, and the newest on framed white cards on the 3:4 stage", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "bento", columns: 3, shape: "square", label: "on", categories: { source: "all", limit: 6 } });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "framed", photo_ratio: "stage" });
    expect(ds(KHUSLA).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "contain", background: STAGE_PAPER });
  });

  it("has its signature: the four-step routine on the brand band, each step its texture photo and its category", () => {
    const routine = byId("routine");
    expect(source(routine)).toContain('class="rt rt--{{ s.tone }}"');
    const s = codeSettings(routine);
    expect(s).toMatchObject({ tone: "brand", categories: { source: "all", limit: 4 } });
    expect(s.heading).toEqual(CONTENT.features!.title);
    expect([1, 2, 3, 4].map((n) => (s[`step_${n}_title`] as { en: string }).en)).toEqual(["Wash", "Condition", "Mask", "Style"]);
    [1, 2, 3, 4].forEach((n) => expect(s[`step_${n}_image`], `step ${n}`).toContain(`scene-step-${n}`));
    expect(s.cta).toEqual({ ar: "تسوّق", en: "Shop" });
    // The step categories are the store's first four: shampoo, conditioner, masks, styling, in the routine's order.
    expect(DEMO.categories.slice(0, 4).map((c) => c.name.en)).toEqual(["Shampoo", "Conditioner", "Hair masks", "Styling"]);
    // No hair-type list by default: the chips show only once the seller picks such categories.
    expect(s.types).toBeUndefined();
  });

  it("sets the banner wide on the mist band and the sign-up as a big headline over a ruled row", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "wide", tone: "shelf", button_style: "link" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "big", tone: "page", frame: "ruled", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of KHUSLA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the routine's heading word by word, drifts only the banner", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("routine")).toBe("words/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("never pins the routine (sticky steps are the cinematic level's)", () => {
    expect(source(byId("routine"))).not.toContain("data-sf-steps");
  });

  it("leaves the header and footer still", () => {
    const config = KHUSLA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every theme of the beauty and health industries in the
 * catalog (Sage, the niche's primary, first), and Anbar, another theme of this
 * wave (Ghasool, the third, joins the list when it lands).
 */
describe("it differs from every beauty and health theme on the six axes (spec §3.1)", () => {
  const industry: TemplateDefinition[] = [BOTANICA, PURE, PERFUMES_BOLD, BEAUTY_BOLD, BARBER, BEAUTY_LUXE, NADA, WARD];
  /** This wave's other themes check themselves against Khusla in their own tests (Anbar, Ghasool, Mirah), so they need not be listed here. */
  const wave: TemplateDefinition[] = [];
  const siblings = [...industry, ...wave];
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
  const mine = ds(KHUSLA);

  it("covers every beauty and health theme of the catalog", () => {
    const listed = new Set(industry.map((t) => t.key));
    for (const key of ["botanica", "pure", "perfumes-bold", "beauty-bold", "barber", "beauty-luxe", "nada", "ward"]) {
      expect(getCodeTemplate(key)?.category, key).toMatch(/^(beauty|health)$/);
      expect(listed.has(key), key).toBe(true);
    }
  });

  it("1. its header and footer pair", () => {
    expect(themeKitParts("khusla")).toMatchObject({ header: "bar", footer: "tile" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("bar+tile");
      expect(theirs.footer, other.key).not.toBe("tile");
    }
  });

  it("2. its hero composition", () => {
    for (const other of siblings) expect(heroLook(other), other.key).not.toBe(heroLook(KHUSLA));
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(KHUSLA));
  });

  it("4. its type pairing (and a heading face no beauty or health theme sets)", () => {
    for (const other of siblings) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(`${theirs.headingFont}+${theirs.bodyFont}`, other.key).not.toBe(`${mine.typography.headingFont}+${mine.typography.bodyFont}`);
    }
  });

  it("5. its palette family: the primary's hue at least 30° from every other, and its own page colour", () => {
    for (const other of siblings) {
      const theirs = ds(other).colors;
      expect(hueGap(hue(theirs.primary!.toLowerCase()), hue(mine.colors.primary!)), other.key).toBeGreaterThanOrEqual(30);
      expect(theirs.background?.toLowerCase(), other.key).not.toBe(mine.colors.background);
    }
  });

  it("6. its home rhythm: order and kinds of sections", () => {
    for (const other of siblings) {
      const theirs = homeOf(other).map(localOf(other.key));
      expect(theirs.join(" "), other.key).not.toBe(HOME.join(" "));
      expect(theirs, other.key).not.toContain("routine");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(KHUSLA).map(local);

  it("has a real products grid: the library grid, 4 across on a computer, 2 on a tablet and a phone", () => {
    const node = walk(byId("products-grid").componentTree).find((n) => n.type === "productList")!;
    expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
    expect(node.style?.columns).toBe(4);
    expect(node.breakpointStyles?.tablet?.columns).toBe(2);
    expect(node.breakpointStyles?.mobile?.columns).toBe(2);
  });

  it("puts a section with photos between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    const hasPhoto = (section: SectionInstance) =>
      isLiquidSection(section) && Object.entries(codeSettings(section)).some(([key, value]) => /(^|_)image$/.test(key) && typeof value === "string" && value.length > 0);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(KHUSLA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Styling");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(KHUSLA, byId("products"));
    const grid = shownProducts(KHUSLA, byId("products-grid"));
    const row = shownProducts(KHUSLA, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(KHUSLA).map((section) => titleOf(KHUSLA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has six categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(6);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its generated photos once on the home, all from its own folder (never Sage's)", () => {
    const home = homeOf(KHUSLA);
    const hero = byId("hero");
    const routine = codeSettings(byId("routine"));
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(hero).image as string,
      ...blocks(hero).map((b) => b.settings.image as string),
      ...[1, 2, 3, 4].map((n) => routine[`step_${n}_image`] as string),
      codeSettings(byId("banner")).image as string,
    ];
    expect(photos).toHaveLength(18 + 6 + 1 + 2 + 4 + 1);
    expect(new Set(photos).size).toBe(photos.length);
    const about = codeSettings(KHUSLA.config().pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string;
    expect(photos).not.toContain(about);
    expect(home.length).toBe(HOME.length);
    for (const url of [...photos, about]) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the button text legible on the blue and the muted text on the page, the mist and the stage", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer and no result claim, and every bound text in both languages", () => {
    const config = KHUSLA.config();
    for (const section of [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
      const props = section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
      for (const value of [...Object.values(props.settings), ...props.blocks.flatMap((block) => Object.values(block.settings))]) {
        if (typeof value !== "object" || value === null || !("ar" in value)) continue;
        const { ar, en } = value as { ar: string; en: string };
        expect(OFFER_COPY.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
        expect(CLAIMS.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
        expect(!ar === !en, `${section.id}: ${ar} / ${en}`).toBe(true);
      }
    }
    for (const product of DEMO.products) expect(CLAIMS.test(JSON.stringify(product)), product.slug).toBe(false);
    expect(CLAIMS.test(JSON.stringify(CONTENT))).toBe(false);
  });
});
