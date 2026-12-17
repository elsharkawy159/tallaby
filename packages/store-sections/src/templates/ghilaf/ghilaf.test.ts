/**
 * Ghilaf (`ghilaf`, an alternate template of the `phone-cases` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("ghilaf")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the poster
 * hero, the "Pick your phone" signature, the refined motion level, the demo
 * catalogue and photos, and the six axes of spec §3.1 on which it differs from
 * every electronics and mobile-accessories theme (Volt, the niche's primary,
 * included) and from this wave's Ishara and Taqa.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { ARENA } from "../arena";
import { CODE_TEMPLATES, getCodeTemplate } from "../catalog";
import { ELECTRONICS_LUXE } from "../electronics-luxe";
import { ISHARA } from "../ishara";
import { KABL } from "../kabl";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import { SAA } from "../saa";
import { WAMDA } from "../wamda";
import { SHASHA } from "../shasha";
import { TECHHUB } from "../techhub";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { VOLT } from "../volt";
import { WASLA } from "../wasla";
import { ZAKI } from "../zaki";
import { CONTENT, DEMO, PHOTO_FOLDER } from "./demo";
import { GHILAF } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "finder", "products-category-carousel", "banner", "products-grid", "newsletter"];

// The finder is kept on apply: it lists the store's own categories (a list setting), so its tiles link to them.
testLiquidTemplate(GHILAF, { homeEssentials: ["hero", "collections", "products", "finder", "products-category-carousel", "products-grid"] });
testThemeHome(GHILAF, { home: HOME });

const local = localOf("ghilaf");
const byId = (id: string) => homeOf(GHILAF).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

/**
 * No fit, protection, drop or "original" claim, no warranty, no brand or model name, and «هاتف» never «جوال» or
 * «موبايل» (template-copywriter §1, §3, §4).
 */
const CLAIMS =
  /ضد الصدمات|ضد الكسر|السقوط|حماية كاملة|عسكري|أصلي|ضمان|مضمون|فاخر|يناسب كل|كل الموديلات المتاحة|100\s*%|١٠٠|shock|drop|military|original|genuine|warrant|guarantee|premium|luxur|fits (every|all)|iphone|galaxy|samsung|apple|xiaomi|oppo|huawei|realme|magsafe|آيفون|ايفون|سامسونج|جالاكسي|شاومي|أوبو|هواوي|ريلمي|جوال|موبايل/i;

describe("ghilaf is a phone-cases alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(GHILAF.key).toBe("ghilaf");
    expect(GHILAF.category).toBe("mobile-accessories");
    expect(GHILAF.name).toEqual({ ar: "غلاف", en: "Ghilaf" });
    expect(getCodeTemplate("ghilaf")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(GHILAF).map(local)).toEqual(HOME);
    expect(homeOf(GHILAF).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on the poster: the eyebrow, the wide flat lay with its sticker, then the giant heading", () => {
    const hero = byId("hero");
    expect(source(hero)).toContain("hr--poster");
    const s = codeSettings(hero);
    expect(s).toMatchObject({ layout: "poster", tone: "page", link: "/products?sort=newest" });
    expect(s.image).toContain("scene-hero-wide");
    expect(s.image_tall).toBeUndefined();
    expect(s.image_alt).toBeTruthy();
    expect(s.eyebrow).toEqual(CONTENT.hero!.eyebrow);
    expect(s.sticker_big).toEqual({ ar: "نقشات", en: "Prints" });
    expect(ds(GHILAF).typography).toMatchObject({ headingFont: "Baloo Bhaijaan 2", bodyFont: "Tajawal" });
  });

  it("shows the seven categories as tall tiles on cards, and the newest on centred cards with a 3:4 window", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid-rail", columns: 4, shape: "tall", label: "card", categories: { source: "all", limit: 8 } });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "centered", photo_ratio: "portrait", wishlist: true });
    expect(ds(GHILAF).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "contain", background: STAGE_PAPER });
  });

  it("has its signature: Pick your phone, three phone shapes linked to the store's first three categories", () => {
    const finder = byId("finder");
    expect(source(finder)).toContain('class="fd fd--{{ s.tone }}');
    const s = codeSettings(finder);
    expect(s).toMatchObject({ tone: "page", categories: { source: "all", limit: 3 } });
    expect(s.heading).toEqual({ ar: "اختر هاتفك", en: "Pick your phone" });
    expect([1, 2, 3].map((n) => (s[`tile_${n}_label`] as { en: string }).en)).toEqual(["Large phone", "Compact phone", "Foldable phone"]);
    expect([1, 2, 3].map((n) => s[`tile_${n}_shape`])).toEqual(["tall", "compact", "fold"]);
    expect(s.image).toContain("scene-finder");
    expect(s.cta).toEqual({ ar: "تسوّق", en: "Shop" });
    // The tile categories are the store's first three: the case categories, by phone shape, in the tiles' order.
    expect(DEMO.categories.slice(0, 3).map((c) => c.name.en)).toEqual(["Cases for large phones", "Cases for compact phones", "Cases for foldable phones"]);
    // No model list by default: the chips show only once the seller picks such categories.
    expect(s.models).toBeUndefined();
  });

  it("sets the banner as a berry panel with the photo rising, and the sign-up beside its form on a light card", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "inset", tone: "page", button_style: "solid" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "split", tone: "tint", frame: "card", form: "newsletter" });
  });

  it("closes on its own sticker footer under the centred header", () => {
    expect(themeKitParts("ghilaf")).toEqual({ header: "centered", footer: "sticker", hero: "editorial" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of GHILAF.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the finder's heading word by word, drifts only the hero and the banner", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("finder")).toBe("words/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
    for (const id of ["collections", "products", "finder", "newsletter"]) expect(codeSettings(byId(id)).motion_scroll ?? "none", id).toBe("none");
  });

  it("never pins the finder (sticky steps are the cinematic level's)", () => {
    expect(source(byId("finder"))).not.toContain("data-sf-steps");
  });

  it("leaves the header and footer still", () => {
    const config = GHILAF.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every theme of the electronics and mobile-accessories
 * industries in the catalog (Volt, the niche's primary, first), and Ishara and
 * Taqa, this wave's other themes (in the repo before they are registered).
 */
describe("it differs from every electronics and mobile-accessories theme on the six axes (spec §3.1)", () => {
  const industry: TemplateDefinition[] = [VOLT, TECHHUB, KABL, WASLA, ARENA, ELECTRONICS_LUXE, SAA, SHASHA, ZAKI];
  const wave: TemplateDefinition[] = [ISHARA, WAMDA];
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
  const mine = ds(GHILAF);

  it("covers every electronics and mobile-accessories theme of the catalog", () => {
    const listed = new Set(siblings.map((t) => t.key));
    for (const template of CODE_TEMPLATES.filter((t) => ["electronics", "mobile-accessories"].includes(String(t.category)) && t.key !== "ghilaf")) {
      expect(listed.has(template.key), template.key).toBe(true);
    }
  });

  it("1. its header and footer pair (and a footer no other theme has)", () => {
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+sticker");
      expect(theirs.footer, other.key).not.toBe("sticker");
    }
  });

  it("2. its hero composition (and a hero kit file none of the catalog's siblings uses)", () => {
    for (const other of siblings) expect(heroLook(other), other.key).not.toBe(heroLook(GHILAF));
    for (const other of industry) expect(themeKitParts(other.key)!.hero, other.key).not.toBe("editorial");
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(GHILAF));
  });

  it("4. its type pairing (a heading face no electronics or mobile theme sets; a body face other than the niche's and the wave's)", () => {
    for (const other of siblings) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(`${theirs.headingFont}+${theirs.bodyFont}`, other.key).not.toBe(`${mine.typography.headingFont}+${mine.typography.bodyFont}`);
    }
    for (const other of [VOLT, ...wave]) expect([ds(other).typography.headingFont, ds(other).typography.bodyFont], other.key).not.toContain(mine.typography.bodyFont);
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
      expect(theirs, other.key).not.toContain("finder");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(GHILAF).map(local);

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
      const between = homeOf(GHILAF).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Straps and charms");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(GHILAF, byId("products"));
    const grid = shownProducts(GHILAF, byId("products-grid"));
    const row = shownProducts(GHILAF, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(GHILAF).map((section) => titleOf(GHILAF, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has seven categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(7);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its generated photos once on the home, all from its own folder (never Volt's)", () => {
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("finder")).image as string,
      codeSettings(byId("banner")).image as string,
    ];
    expect(photos).toHaveLength(21 + 7 + 3);
    expect(new Set(photos).size).toBe(photos.length);
    const about = codeSettings(GHILAF.config().pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string;
    expect(photos).not.toContain(about);
    for (const url of [...photos, about]) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the button text legible on the berry and the muted text on the page, the candy and the stage", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
    // The hero sticker and the first phone outline: ink on the lemon accent.
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer and no fit or protection claim, and every bound text in both languages", () => {
    const config = GHILAF.config();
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
