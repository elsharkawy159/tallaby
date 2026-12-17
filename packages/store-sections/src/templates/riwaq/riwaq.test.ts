/**
 * Riwaq (`riwaq`, an alternate template of the `modest-wear` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("riwaq")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the
 * slideshow hero, the catalogue index, the cloth board signature and its
 * pinking, the rail footer, the refined motion level, the demo catalogue and
 * photos, and the six axes of spec §3.1 on which it differs from every fashion
 * theme (Sitara, the niche's primary, included).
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
import { FASHION_WARM } from "../fashion-warm";
import { HAFFA } from "../haffa";
import { JOURI } from "../jouri";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MAWJA } from "../mawja";
import { MIHNA } from "../mihna";
import { OFFER_COPY } from "../no-discounts";
import { NOURA } from "../noura";
import { SIBGHA } from "../sibgha";
import { SITARA } from "../sitara";
import { SIYYAN } from "../siyyan";
import { SPORTS_LUXE } from "../sports-luxe";
import { STREETWEAR } from "../streetwear";
import { testThemeHome } from "../theme-home.test-lib";
import { TIRAZ } from "../tiraz";
import type { TemplateDefinition } from "../types";
import { VELLA } from "../vella";
import { ZAY } from "../zay";
import { CONTENT, DEMO, PHOTO_FOLDER } from "./demo";
import { RIWAQ } from "./index";
import { pinkedPolygon, SWATCHES } from "./sections/swatches";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "swatches", "products-grid", "banner", "products-category-carousel", "newsletter"];

// The cloth board is kept on apply: it lists the store's own categories (a list setting), so its swatches link to them.
testLiquidTemplate(RIWAQ, { homeEssentials: ["hero", "collections", "products", "swatches", "products-grid", "products-category-carousel"] });
testThemeHome(RIWAQ, { home: HOME });

const local = localOf("riwaq");
const byId = (id: string) => homeOf(RIWAQ).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocks = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;
const ds = (template: TemplateDefinition) => template.config().designSystem;

/** No religious claim, no body or fit-on-body words, no fabric property or quality claim (template-copywriter §3–4). */
const CLAIMS =
  /شرعي|حلال|سنّة|سنة|جسم|الجسد|جسد|منحنيات|لا يشف|غير شفاف|شفاف|يمتص|مسامي|لا يتجعد|فاخر|أصلي|ضمان|مضمون|يدوي|100\s*%|١٠٠|sharia|halal|body|curves|opaque|see-through|sheer|breathable|wrinkle|premium|luxur|original|guarantee|hand-?made|hand-embroidered/i;

describe("riwaq is a modest-wear alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(RIWAQ.key).toBe("riwaq");
    expect(RIWAQ.category).toBe("fashion");
    expect(RIWAQ.name).toEqual({ ar: "رِواق", en: "Riwaq" });
    expect(getCodeTemplate("riwaq")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(RIWAQ).map(local)).toEqual(HOME);
    expect(homeOf(RIWAQ).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-grid", "products-category-carousel"]);
  });

  it("opens on three slides with the words on the sand panel: the rail (with its phone crop), folded isdals, embroidery", () => {
    const hero = byId("hero");
    expect(source(hero)).toContain("hs hs--{{ s.style }}");
    expect(codeSettings(hero)).toMatchObject({ style: "panel", height: "screen", controls: "bar" });
    const slides = blocks(hero).filter((b) => b.type === "slide");
    expect(slides).toHaveLength(3);
    expect(slides.map((s) => String(s.settings.image))).toEqual([
      expect.stringContaining("scene-hero-wide"),
      expect.stringContaining("scene-slide-1"),
      expect.stringContaining("scene-slide-2"),
    ]);
    expect(String(slides[0]!.settings.image_tall)).toContain("scene-hero-tall");
    for (const slide of slides) {
      expect((slide.settings.image_alt as { ar: string }).ar).toBeTruthy();
      expect((slide.settings.heading as { ar: string }).ar).toBeTruthy();
      expect(String(slide.settings.link)).toMatch(/^\/products/);
    }
    expect(ds(RIWAQ).typography).toMatchObject({ headingFont: "IBM Plex Sans Arabic", bodyFont: "Noto Sans Arabic" });
  });

  it("lists the kinds as a catalogue index with the first as a big tile, and the newest centred under square folded flat-lays", () => {
    expect(source(byId("collections"))).toContain("cl cl--{{ s.style }}");
    expect(codeSettings(byId("collections"))).toMatchObject({ style: "big", lead: "tile", tone: "page", categories: { source: "all", limit: 6 } });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "centered", photo_ratio: "square" });
    expect(ds(RIWAQ).spacing.productStage).toMatchObject({ ratio: "1:1", fit: "cover", background: STAGE_PAPER });
  });

  it("has its signature: the cloth board, four pinked swatches each with its close-up, note and category", () => {
    const board = byId("swatches");
    expect(source(board)).toContain('class="sw sw--{{ s.tone }} sw--{{ s.edge }}"');
    const s = codeSettings(board);
    expect(s).toMatchObject({ tone: "shelf", edge: "pinked", categories: { source: "all", limit: SWATCHES } });
    expect(s.heading).toEqual(CONTENT.features!.title);
    expect([1, 2, 3, 4].map((n) => (s[`swatch_${n}_name`] as { en: string }).en)).toEqual(["Crepe", "Cotton", "Linen", "Satin"]);
    [1, 2, 3, 4].forEach((n) => {
      expect(s[`swatch_${n}_image`], `swatch ${n}`).toContain(`scene-swatch-${n}`);
      expect((s[`swatch_${n}_note`] as { ar: string }).ar, `swatch ${n}`).toBeTruthy();
    });
    expect(s.cta).toEqual({ ar: "تسوّق", en: "Shop" });
    // Each swatch links to the matching category: crepe abayas, cotton isdals, linen galabeyas, satin sets.
    expect(DEMO.categories.slice(0, 4).map((c) => c.name.en)).toEqual(["Abayas", "Isdals", "Galabeyas & kaftans", "Sets"]);
  });

  it("cuts the swatches with a symmetric zigzag that stays inside the square", () => {
    const points = [...pinkedPolygon().matchAll(/([\d.]+)% ([\d.]+)%/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
    expect(points.length).toBe(18 * 2 * 4);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
    // Mirrored left to right, the outline is the same set of points (so it reads the same in both directions).
    const key = ([x, y]: readonly [number, number]) => `${x.toFixed(1)}:${y.toFixed(1)}`;
    expect(new Set(points.map(([x, y]) => key([100 - x, y])))).toEqual(new Set(points.map(key)));
  });

  it("sets the banner as a card over the alcove photo, and the sign-up as a strip on the brand colour", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "overlap", tone: "page", button_style: "outline" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "strip", tone: "brand", form: "newsletter" });
  });

  it("closes on its own rail footer, under the bar header", () => {
    const config = RIWAQ.config();
    expect(source(config.footer!)).toContain('class="ft ft--rail"');
    expect(source(config.footer!)).toContain("ft__rail");
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of RIWAQ.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, unmasks the board's swatches, drifts only the banner", () => {
    // The slideshow moves its own slides: no entrance setting, and no scroll effect at this level.
    expect(motion("hero")).toBe("/none");
    expect(motion("swatches")).toBe("reveal/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("never pins the board (sticky steps are the cinematic level's)", () => {
    expect(source(byId("swatches"))).not.toContain("data-sf-steps");
  });

  it("leaves the header and footer still", () => {
    const config = RIWAQ.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it differs from every fashion theme on the six axes (spec §3.1)", () => {
  /** Kit themes of fashion in the catalog (Sitara, the niche's primary, first), and this wave's alternates in the repo. */
  const kitSiblings: TemplateDefinition[] = [SITARA, ZAY, TIRAZ, SIBGHA, STREETWEAR, FASHION_LUXE, FASHION_BOLD, FASHION_WARM, MAWJA, VELLA, SPORTS_LUXE, BURUM, DUHA, HAFFA, SIYYAN];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.align, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    return [s.card_style ?? "", s.photo_ratio ?? ""].join("/");
  };
  /** CIE L*a*b* of a hex colour (D65), for the colour distance of the palette axis. */
  const lab = (hex: string) => {
    const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047);
    const y = f(r * 0.2126 + g * 0.7152 + b * 0.0722);
    const z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const;
  };
  const deltaE = (a: string, b: string) => {
    const [p, q] = [lab(a.toLowerCase()), lab(b.toLowerCase())];
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  };
  const mine = ds(RIWAQ);

  it("covers every fashion theme of the catalog", () => {
    const listed = new Set([...kitSiblings, ...handWritten].map((t) => t.key));
    for (const key of ["sitara", "zay", "tiraz", "sibgha", "streetwear", "fashion-luxe", "fashion-bold", "fashion-warm", "jouri", "dafa", "mawja", "mihna", "noura", "vella", "sports-luxe"]) {
      expect(getCodeTemplate(key)?.category, key).toBe("fashion");
      expect(listed.has(key), key).toBe(true);
    }
  });

  it("1. its header and footer pair (its own rail footer)", () => {
    expect(themeKitParts("riwaq")).toEqual({ header: "bar", footer: "rail", hero: "custom" });
    for (const other of kitSiblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("bar+rail");
      expect(theirs.footer, other.key).not.toBe("rail");
    }
  });

  it("2. its hero composition (no fashion theme opens on a slideshow)", () => {
    for (const other of kitSiblings) {
      expect(heroLook(other), other.key).not.toBe(heroLook(RIWAQ));
      expect(source(homeOf(other)[0]!), other.key).not.toContain("hs hs--{{ s.style }}");
    }
  });

  it("3. its main card and photo ratio", () => {
    for (const other of kitSiblings) expect(cardLook(other), other.key).not.toBe(cardLook(RIWAQ));
  });

  it("4. its type pairing (a heading and a body face no fashion theme sets in those roles)", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(theirs.bodyFont, other.key).not.toBe(mine.typography.bodyFont);
    }
  });

  it("5. its palette family: the primary at least 20 ΔE from every other, and its own page colour", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      const theirs = ds(other).colors;
      expect(deltaE(theirs.primary!, mine.colors.primary!), other.key).toBeGreaterThanOrEqual(20);
      expect(theirs.background?.toLowerCase(), other.key).not.toBe(mine.colors.background);
    }
  });

  it("6. its home rhythm: order and kinds of sections", () => {
    for (const other of [...kitSiblings, ...handWritten]) {
      const theirs = homeOf(other).map(localOf(other.key));
      expect(theirs.join(" "), other.key).not.toBe(HOME.join(" "));
      expect(theirs, other.key).not.toContain("swatches");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(RIWAQ).map(local);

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
      const between = homeOf(RIWAQ).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Sets");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(RIWAQ, byId("products"));
    const grid = shownProducts(RIWAQ, byId("products-grid"));
    const row = shownProducts(RIWAQ, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(RIWAQ).map((section) => titleOf(RIWAQ, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has five categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(5);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its thirty generated photos once, all from its own folder (never Sitara's or Duha's)", () => {
    const hero = byId("hero");
    const board = codeSettings(byId("swatches"));
    const slides = blocks(hero).filter((b) => b.type === "slide");
    const about = codeSettings(RIWAQ.config().pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string;
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      ...slides.map((s) => s.settings.image as string),
      slides[0]!.settings.image_tall as string,
      ...[1, 2, 3, 4].map((n) => board[`swatch_${n}_image`] as string),
      codeSettings(byId("banner")).image as string,
      about,
    ];
    expect(photos).toHaveLength(15 + 5 + 3 + 1 + 4 + 1 + 1);
    expect(new Set(photos).size).toBe(photos.length);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the button text legible on the smoke and the muted text on the page, the sand and the chalk", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
    // The footer: the page colour on the ink.
    expect(contrastRatio(THEME.colors.background, THEME.colors.foreground)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer and no claim, and every bound text in both languages", () => {
    const config = RIWAQ.config();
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
