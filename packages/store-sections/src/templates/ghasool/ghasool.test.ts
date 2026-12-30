/**
 * Ghasool (`ghasool`, an alternate template of the `skincare` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("ghasool")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the poster
 * hero with its seal, the ingredient-press signature, the refined motion
 * level, the demo catalogue and photos, the contrast of its surfaces, no claim
 * or offer in its copy, and the six axes of spec §3.1 on which it differs from
 * every beauty and health theme (Pure, the niche's primary, included), from
 * Gifts Luxe (the candles-and-soap primary) and from Anbar (the perfume
 * alternate built beside it).
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { ANBAR } from "../retired/anbar";
import { BARBER } from "../barber";
import { BEAUTY_BOLD } from "../beauty-bold";
import { BEAUTY_LUXE } from "../beauty-luxe";
import { BOTANICA } from "../botanica";
import { CODE_TEMPLATES, getCodeTemplate } from "../catalog";
import { GIFTS_LUXE } from "../gifts-luxe";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { NADA } from "../nada";
import { OFFER_COPY } from "../no-discounts";
import { PERFUMES_BOLD } from "../perfumes-bold";
import { PURE } from "../pure";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { WARD } from "../ward";
import { DEMO, INGREDIENTS, PHOTO_FOLDER } from "./demo";
import { PRESS_LIST } from "./home";
import { GHASOOL } from "./index";
import { THEME } from "./theme";

const HOME = ["hero", "collections", "products", "press", "products-category-carousel", "banner", "products-grid", "newsletter"];

// The press is kept on apply: it lists the store's own categories (a list setting), so its tiles link to them.
testLiquidTemplate(GHASOOL, { homeEssentials: ["hero", "collections", "products", "press", "products-category-carousel", "products-grid"] });
testThemeHome(GHASOOL, { home: HOME });

const local = localOf("ghasool");
const byId = (id: string) => homeOf(GHASOOL).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;
const hasPhoto = (section: SectionInstance) =>
  isLiquidSection(section) && Object.entries(codeSettings(section)).some(([id, value]) => /(^|_)image$/.test(id) && typeof value === "string" && value.length > 0);

describe("ghasool is a skincare alternate for soap, oils and scrubs, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(GHASOOL.key).toBe("ghasool");
    expect(GHASOOL.category).toBe("beauty");
    expect(GHASOOL.name).toEqual({ ar: "غسول", en: "Ghasool" });
    expect(getCodeTemplate("ghasool")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(GHASOOL).map(local)).toEqual(HOME);
    expect(homeOf(GHASOOL).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the rack as a poster: the wide photo, its gold seal, the title under it", () => {
    expect(source(byId("hero"))).toContain("hr--poster");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ layout: "poster", tone: "page" });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_alt).toBeTruthy();
    expect([hero.sticker_top, hero.sticker_big, hero.sticker_bottom].map((v) => (v as { en: string }).en)).toEqual(["Oils", "Soap", "Scrubs"]);
    expect(ds(GHASOOL).typography).toMatchObject({ headingFont: "Cairo", bodyFont: "Noto Sans Arabic" });
  });

  it("shows the kinds as tinted panels, and the newest on shelf cards with a square white photo", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "panels" });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "shelf", photo_ratio: "square" });
    expect(ds(GHASOOL).spacing.productStage).toMatchObject({ ratio: "1:1", fit: "contain", background: "#ffffff" });
  });

  it("has its signature: four stamped ingredients, each opening the store's category in its place, and three steps", () => {
    const press = byId("press");
    expect(source(press)).toContain("ip__press");
    const s = codeSettings(press);
    expect(s.categories).toEqual(PRESS_LIST);
    expect(s.heading).toEqual({ ar: "تسوّق حسب المكوّن", en: "Shop by ingredient" });
    INGREDIENTS.forEach((name, i) => {
      const n = i + 1;
      expect(s[`ing_${n}_image`], name).toContain(`ingredient-${name}`);
      expect((s[`ing_${n}_title`] as { ar: string }).ar, name).toBeTruthy();
      expect((s[`ing_${n}_line`] as { ar: string }).ar, name).toBeTruthy();
      // Tile N opens the Nth category: the demo has one for every ingredient.
      expect(DEMO.categories[i], name).toBeDefined();
    });
    expect(s.ing_5_title).toEqual({ ar: "", en: "" });
    expect([1, 2, 3].map((n) => (s[`step_${n}_title`] as { en: string }).en)).toEqual(["Cut", "Cure", "Wrap"]);
  });

  it("sets the banner as a card over the wide rack, and the sign-up as a strip on a rose-clay card", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "overlap", tone: "page" });
    expect(codeSettings(byId("banner")).image).toContain("scene-banner");
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "strip", tone: "shelf", frame: "card", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of GHASOOL.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, unmasks the press, blurs in the grid, drifts the banner", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("press")).toBe("reveal/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("leaves the header and footer still", () => {
    const config = GHASOOL.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it differs from every beauty and health theme on the six axes (spec §3.1)", () => {
  // Every other template of category "beauty" or "health" in the catalog (so the perfume and haircare alternates
  // built beside it join once registered), and Gifts Luxe (the candles-and-soap primary).
  const siblings: TemplateDefinition[] = [
    ...CODE_TEMPLATES.filter((t) => (t.category === "beauty" || t.category === "health") && t.key !== "ghasool"),
    GIFTS_LUXE,
    ANBAR,
  ].filter((t, i, all) => all.findIndex((o) => o.key === t.key) === i);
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
  const mine = ds(GHASOOL);

  it("checks every beauty and health theme, all of them Liquid", () => {
    const keys = siblings.map((t) => t.key);
    for (const known of [PURE, BOTANICA, PERFUMES_BOLD, BEAUTY_BOLD, BARBER, BEAUTY_LUXE, NADA, WARD, GIFTS_LUXE, ANBAR]) expect(keys, known.key).toContain(known.key);
    for (const template of siblings) expect(themeKitParts(template.key), template.key).toBeDefined();
  });

  it("1. its header and footer pair", () => {
    expect(themeKitParts("ghasool")).toEqual({ header: "centered", footer: "bar", hero: "editorial" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+bar");
      // The stamp footer is its own: no other theme of the industry closes on it.
      expect(theirs.footer, other.key).not.toBe("bar");
    }
  });

  it("2. its hero composition (and no other sets the poster)", () => {
    for (const other of siblings) {
      expect(heroLook(other), other.key).not.toBe(heroLook(GHASOOL));
      expect(codeSettings(homeOf(other)[0]!).layout, other.key).not.toBe("poster");
    }
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(GHASOOL));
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
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
      expect(homeOf(other).map(localOf(other.key)), other.key).not.toContain("press");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(GHASOOL).map(local);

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
      const between = homeOf(GHASOOL).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(GHASOOL, byId("products"));
    const grid = shownProducts(GHASOOL, byId("products-grid"));
    const row = shownProducts(GHASOOL, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(GHASOOL).map((section) => titleOf(GHASOOL, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has four categories of at least three products each", () => {
    expect(DEMO.categories).toHaveLength(4);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses each of its twenty-three planned photos once, all from its own folder (never Pure's)", () => {
    const config = GHASOOL.config();
    const press = codeSettings(byId("press"));
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
      ...INGREDIENTS.map((_, i) => press[`ing_${i + 1}_image`] as string),
    ];
    expect(photos).toHaveLength(23);
    expect(new Set(photos).size).toBe(23);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps every text legible: white on the plum, the plum, ink and muted on the page and the rose clay, ink on the gold seal", () => {
    const { primary, background, secondary, foreground, muted, accent } = THEME.colors;
    expect(contrastRatio("#ffffff", primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [primary, foreground, muted]) {
      expect(contrastRatio(ink, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(ink, secondary)).toBeGreaterThanOrEqual(4.5);
    }
    // Muted text also sits on the white product stage, and the ink on the seal (the accent).
    expect(contrastRatio(muted, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(foreground, accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer, no effect or health claim, no certification, and every bound text in both languages", () => {
    const config = GHASOOL.config();
    const claims = /100\s*%|١٠٠|طبيعي|natural|organic|عضوي|يعالج|علاج|heal|treat|تفتيح|تبييض|whiten|brighten|نضار|تجاعيد|wrinkle|بشرة|skin|certif|شهادة|معتمد|مضمون|guarantee|ضمان|أصلي|original|premium|فاخر/i;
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
    for (const product of DEMO.products) expect(claims.test(JSON.stringify([product.title, product.description])), product.slug).toBe(false);
  });
});
