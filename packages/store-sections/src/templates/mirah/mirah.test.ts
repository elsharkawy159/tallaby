/**
 * Mirah (`mirah`, an alternate template of the `makeup` niche) as a Liquid
 * theme on the kit: the Liquid template checks (written as registered: the
 * catalogue checks, `getCodeTemplate("mirah")` included, fail until the lead
 * adds it to the catalog), the home order of the quality bar, the split hero
 * on its stage, the shade wall signature, the refined motion level, the demo
 * catalogue and photos, and the six axes of spec §3.1 on which it differs
 * from every beauty and health theme (Beauty Bold, the niche's primary,
 * included) and the other new beauty themes (Anbar, Khusla, Ghasool).
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { ANBAR } from "../anbar";
import { BARBER } from "../barber";
import { BEAUTY_BOLD } from "../beauty-bold";
import { BEAUTY_LUXE } from "../beauty-luxe";
import { BOTANICA } from "../botanica";
import { getCodeTemplate } from "../catalog";
import { GHASOOL } from "../ghasool";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { KHUSLA } from "../khusla";
import { NADA } from "../nada";
import { OFFER_COPY } from "../no-discounts";
import { PERFUMES_BOLD } from "../perfumes-bold";
import { PURE } from "../pure";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { WARD } from "../ward";
import { CONTENT, DEMO, PHOTO_FOLDER } from "./demo";
import { MIRAH } from "./index";
import { SHADE_DEFAULTS } from "./sections/shade-wall";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "shades", "story", "products-category-carousel", "banner", "products-grid", "newsletter"];

// The shade wall is kept on apply: it lists the store's own categories (a list setting), so its families link to them.
testLiquidTemplate(MIRAH, { homeEssentials: ["hero", "collections", "products", "shades", "products-category-carousel", "products-grid"] });
testThemeHome(MIRAH, { home: HOME });

const local = localOf("mirah");
const byId = (id: string) => homeOf(MIRAH).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

/**
 * No wear-time, water, skin or result claim, no "original" or guarantee
 * (template-copywriter §3), and never the theme's own name in its copy.
 */
const CLAIMS =
  /يدوم|طويل الأمد|ثابت|مقاوم للماء|ضد الماء|بشرة|جلد|يعالج|علاج|نتائج|مضمون|ضمان|طبي|أصلي|فاخر|100\s*%|١٠٠|long[- ]?lasting|all[- ]day|waterproof|water[- ]resistant|smudge|transfer[- ]proof|skin|treat|cure|results?\b|guarantee|clinical|medical|original|premium|luxur|مرآة/i;

describe("mirah is a makeup alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(MIRAH.key).toBe("mirah");
    expect(MIRAH.category).toBe("beauty");
    expect(MIRAH.name).toEqual({ ar: "مرآة", en: "Mirah" });
    expect(getCodeTemplate("mirah")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(MIRAH).map(local)).toEqual(HOME);
    expect(homeOf(MIRAH).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on a split ultraviolet panel with the photo on a stage and the compact circle", () => {
    const hero = byId("hero");
    expect(source(hero)).toContain("hr--split");
    expect(codeSettings(hero)).toMatchObject({ media_side: "end", frame: "panel", tone: "brand", image_shape: "stage", accent_shape: true, link: "/products?sort=newest" });
    expect(codeSettings(hero).image).toContain("scene-hero");
    expect(codeSettings(hero).image_tall).toBeUndefined();
    expect(codeSettings(hero).image_alt).toBeTruthy();
    expect(ds(MIRAH).typography).toMatchObject({ headingFont: "Readex Pro", bodyFont: "Almarai" });
  });

  it("shows the eight kinds as tall tiles beside the heading, and the newest on centred cards on a 3:4 frame", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid-rail", columns: 4, shape: "portrait", label: "below", head: "start", categories: { source: "all", limit: 8 } });
    expect(DEMO.categories).toHaveLength(8);
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "centered", photo_ratio: "portrait", links: "categories" });
    expect(ds(MIRAH).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "cover", background: STAGE_PAPER });
  });

  it("has its signature: the shade wall on the dark band, four families headed by the store's first four categories", () => {
    const shades = byId("shades");
    expect(source(shades)).toContain('class="sw"');
    const s = codeSettings(shades);
    expect(s).toMatchObject({ section_tone: "dark", families: { source: "all", limit: 4 } });
    expect(s.heading).toEqual(CONTENT.custom!["shades-title"]);
    SHADE_DEFAULTS.forEach((family, f) =>
      family.forEach(([ar, en, color], n) => {
        expect(s[`shade_${f + 1}_${n + 1}_name`], `${f + 1}.${n + 1}`).toEqual({ ar, en });
        expect(s[`shade_${f + 1}_${n + 1}_color`], `${f + 1}.${n + 1}`).toBe(color);
      }),
    );
    // The families are lips, cheeks, eyes and nails: the store's first four categories, in the wall's order.
    expect(DEMO.categories.slice(0, 4).map((c) => c.name.en)).toEqual(["Lipsticks", "Blush", "Eyeshadow", "Nail polish"]);
  });

  it("sets the story as a round photo in a ring, the banner as a split on the powder band, the sign-up as a card over a photo", () => {
    expect(codeSettings(byId("story"))).toMatchObject({ layout: "circle", tone: "page", link: "/about" });
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "split", ratio: "landscape", tone: "shelf", button_style: "link" });
    const nl = codeSettings(byId("newsletter"));
    expect(nl).toMatchObject({ layout: "banner", tone: "page", form: "newsletter" });
    expect(nl.image).toContain("scene-newsletter");
    expect((nl.image_alt as { ar: string }).ar).toBeTruthy();
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of MIRAH.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the shade wall's heading word by word, drifts only the photo breaks", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("shades")).toBe("words/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("never pins the shade wall", () => {
    expect(source(byId("shades"))).not.toContain("data-sf-steps");
  });

  it("leaves the header and footer still", () => {
    const config = MIRAH.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every theme of the beauty and health industries in the
 * catalog (Beauty Bold, the niche's primary, first), and the other new beauty
 * themes (Anbar, Khusla, Ghasool).
 */
describe("it differs from every beauty and health theme on the six axes (spec §3.1)", () => {
  const industry: TemplateDefinition[] = [BEAUTY_BOLD, PURE, BOTANICA, PERFUMES_BOLD, BARBER, BEAUTY_LUXE, NADA, WARD];
  const wave: TemplateDefinition[] = [ANBAR, KHUSLA, GHASOOL];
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
  const mine = ds(MIRAH);

  it("covers every beauty and health theme of the catalog", () => {
    const listed = new Set(siblings.map((t) => t.key));
    for (const key of ["beauty-bold", "pure", "botanica", "perfumes-bold", "barber", "beauty-luxe", "nada", "ward"]) {
      expect(getCodeTemplate(key)?.category, key).toMatch(/^(beauty|health)$/);
      expect(listed.has(key), key).toBe(true);
    }
  });

  it("1. its header and footer pair (and a footer no other theme has)", () => {
    expect(themeKitParts("mirah")).toMatchObject({ header: "centered", footer: "palette" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+palette");
      expect(theirs.footer, other.key).not.toBe("palette");
    }
  });

  it("2. its hero composition", () => {
    for (const other of siblings) expect(heroLook(other), other.key).not.toBe(heroLook(MIRAH));
    // No sibling stands its hero photo on a stage.
    for (const other of siblings) expect(codeSettings(homeOf(other)[0]!).image_shape, other.key).not.toBe("stage");
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(MIRAH));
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
      expect(theirs, other.key).not.toContain("shades");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(MIRAH).map(local);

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
      const between = homeOf(MIRAH).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Nail polish");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(MIRAH, byId("products"));
    const grid = shownProducts(MIRAH, byId("products-grid"));
    const row = shownProducts(MIRAH, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(MIRAH).map((section) => titleOf(MIRAH, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has eight categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(8);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its generated photos once on the home, all from its own folder (never Beauty Bold's)", () => {
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(byId("newsletter")).image as string,
    ];
    expect(photos).toHaveLength(24 + 8 + 4);
    expect(new Set(photos).size).toBe(photos.length);
    const about = codeSettings(MIRAH.config().pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string;
    expect(photos).not.toContain(about);
    for (const url of [...photos, about]) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the text legible: white on the ultraviolet, the ultraviolet and the muted text on the page and the powder band", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    // The shade wall's dark band: the page colour as its text on the ink.
    expect(contrastRatio(THEME.colors.background, THEME.colors.foreground)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer and no claim, and every bound text in both languages", () => {
    const config = MIRAH.config();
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
    for (const product of DEMO.products) expect(CLAIMS.test(JSON.stringify({ title: product.title, description: product.description })), product.slug).toBe(false);
    expect(CLAIMS.test(JSON.stringify(CONTENT))).toBe(false);
  });
});
