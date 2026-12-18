/**
 * Buqja (`buqja`, an alternate template of the `handmade-gifts` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("buqja")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the split
 * hero on the brand colour, the occasion board signature, the ribbon footer,
 * the refined motion level, the demo catalogue and photos, and the six axes of
 * spec §3.1 on which it differs from every handmade and books theme (Sabat,
 * the niche's primary, included).
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { ALWAN } from "../alwan";
import { CODE_TEMPLATES, getCodeTemplate } from "../catalog";
import { DOODLE } from "../doodle";
import { FOKHAR } from "../fokhar";
import { GIFTS_LUXE } from "../gifts-luxe";
import { GIFTS_WARM } from "../gifts-warm";
import { HEKAYA } from "../hekaya";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { KHAYT } from "../khayt";
import { KIDS_LUXE } from "../kids-luxe";
import { OFFER_COPY } from "../no-discounts";
import { SINNARA } from "../sinnara";
import { TAWLA } from "../tawla";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { YASMIN } from "../yasmin";
import { CONTENT, DEMO, PHOTO_FOLDER } from "./demo";
import { BUQJA } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "occasions", "products-category-carousel", "banner", "products-grid", "newsletter"];

// The occasion board is kept on apply: it lists the store's own categories (a list setting), so its tiles link to them.
testLiquidTemplate(BUQJA, { homeEssentials: ["hero", "collections", "products", "occasions", "products-category-carousel", "products-grid"] });
testThemeHome(BUQJA, { home: HOME });

const local = localOf("buqja");
const byId = (id: string) => homeOf(BUQJA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

/** No promised service (wrapping, notes, names, delivery), no "original", "premium" or guarantee (template-copywriter §4). */
const PROMISES =
  /تغليف|نغلّف|نغلف|بطاقة إهداء|نكتب|مجان|خلال \d|ساعة|ضمان|مضمون|أصلي|فاخر|الأفضل|gift wrap|wrapping service|we wrap|we write|free|within \d|hours?\b|guarantee|original|premium|luxur|best\b/i;

describe("buqja is a handmade-gifts alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(BUQJA.key).toBe("buqja");
    expect(BUQJA.category).toBe("handmade");
    expect(BUQJA.name).toEqual({ ar: "بُقجة", en: "Buqja" });
    expect(getCodeTemplate("buqja")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(BUQJA).map(local)).toEqual(HOME);
    expect(homeOf(BUQJA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on the brand colour with the box on a kraft stage at the start and a twine tag, no phone crop", () => {
    const hero = byId("hero");
    expect(source(hero)).toContain("hr--split");
    const s = codeSettings(hero);
    expect(s).toMatchObject({ media_side: "start", frame: "bleed", tone: "brand", image_shape: "stage", link: "/products?sort=newest" });
    expect(s.image).toContain("scene-hero-wide");
    expect(s.image_tall).toBeUndefined();
    expect((s.image_alt as { ar: string }).ar).toBeTruthy();
    expect(s.tag_title).toEqual(CONTENT.custom!["hero-tag-title"]);
    expect(ds(BUQJA).typography).toMatchObject({ headingFont: "Noto Kufi Arabic", bodyFont: "Tajawal" });
  });

  it("shows the six kinds beside a title column, and the newest on kraft shelf cards on the white 4:5 stage", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid", columns: 3, shape: "landscape", label: "row", head: "start", categories: { source: "all", limit: 6 } });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "shelf", photo_ratio: "stage" });
    expect(ds(BUQJA).spacing.productStage).toMatchObject({ ratio: "4:5", fit: "contain", background: STAGE_PAPER });
  });

  it("has its signature: the occasion board, five tagged scenes each linked to its category", () => {
    const board = byId("occasions");
    expect(source(board)).toContain('class="oc oc--{{ s.tone }}"');
    const s = codeSettings(board);
    expect(s).toMatchObject({ tone: "page", categories: { source: "all", limit: 5 }, cta: { ar: "تسوّق", en: "Shop" } });
    expect(s.heading).toEqual(CONTENT.custom!["occasions-title"]);
    expect([1, 2, 3, 4, 5].map((n) => (s[`occasion_${n}_title`] as { en: string }).en)).toEqual(["Birthday", "Wedding", "New baby", "Eid", "Thank you"]);
    [1, 2, 3, 4, 5].forEach((n) => expect(s[`occasion_${n}_image`], `occasion ${n}`).toContain(`scene-occasion-${n}`));
    // The occasions' categories are the store's first five, in an order that fits them.
    expect(DEMO.categories.slice(0, 5).map((c) => c.name.en)).toEqual(["Gift boxes", "Name pieces", "Wood and macramé decor", "Candles", "Resin and keychains"]);
  });

  it("closes with its own ribbon footer under a centred header", () => {
    const config = BUQJA.config();
    expect(source(config.footer!)).toContain('class="ft ft--ribbon"');
    expect(source(config.header!)).toContain("hd--centered");
  });

  it("sets the banner as a card over the worktable and the sign-up as a letter on the kraft shelf", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "overlap", tone: "page", button_style: "outline" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "letter", tone: "shelf", frame: "card", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of BUQJA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the occasion board's heading word by word, drifts the hero and the banner", () => {
    expect(motion("hero")).toBe("none/parallax");
    expect(motion("occasions")).toBe("words/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("never pins the board (sticky steps are the cinematic level's)", () => {
    expect(source(byId("occasions"))).not.toContain("data-sf-steps");
  });

  it("leaves the header and footer still", () => {
    const config = BUQJA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every theme of the handmade and books industries in the
 * catalog (Sabat, the niche's primary, first), and Sinnara, the crochet and
 * embroidery alternate built in the same wave (in the repo before it is
 * registered).
 */
describe("it differs from every handmade and books theme on the six axes (spec §3.1)", () => {
  const industry: TemplateDefinition[] = [GIFTS_WARM, GIFTS_LUXE, FOKHAR, KHAYT, TAWLA, YASMIN, ALWAN, DOODLE, HEKAYA, KIDS_LUXE, SINNARA];
  const siblings = industry;
  const parts = (template: TemplateDefinition) => themeKitParts(template.key) ?? { header: "custom", footer: "custom", hero: "custom" };
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [parts(template).hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.align, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const products = homeOf(template).find((section) => localOf(template.key)(section) === "products");
    const s = products ? codeSettings(products) : {};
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
  const mine = ds(BUQJA);

  it("covers every handmade and books theme of the catalog", () => {
    const listed = new Set(industry.map((t) => t.key));
    const catalogKeys = CODE_TEMPLATES.filter((t) => (t.category === "handmade" || t.category === "books") && t.key !== "buqja").map((t) => t.key);
    expect(catalogKeys.length).toBeGreaterThanOrEqual(10);
    for (const key of catalogKeys) expect(listed.has(key), key).toBe(true);
  });

  it("1. its header and footer pair (a footer no other theme has)", () => {
    expect(themeKitParts("buqja")).toMatchObject({ header: "centered", footer: "ribbon" });
    for (const other of siblings) {
      const theirs = parts(other);
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+ribbon");
      expect(theirs.footer, other.key).not.toBe("ribbon");
    }
    for (const other of CODE_TEMPLATES.filter((t) => t.key !== "buqja")) expect(themeKitParts(other.key)?.footer, other.key).not.toBe("ribbon");
  });

  it("2. its hero composition", () => {
    for (const other of siblings) expect(heroLook(other), other.key).not.toBe(heroLook(BUQJA));
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(BUQJA));
  });

  it("4. its type pairing (and a heading face no handmade or books theme sets)", () => {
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
      expect(theirs, other.key).not.toContain("occasions");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(BUQJA).map(local);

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
      const between = homeOf(BUQJA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Candles");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(BUQJA, byId("products"));
    const grid = shownProducts(BUQJA, byId("products-grid"));
    const row = shownProducts(BUQJA, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(BUQJA).map((section) => titleOf(BUQJA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has six categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(6);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its generated photos once on the home, all from its own folder (never Sabat's)", () => {
    const board = codeSettings(byId("occasions"));
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      ...[1, 2, 3, 4, 5].map((n) => board[`occasion_${n}_image`] as string),
      codeSettings(byId("banner")).image as string,
    ];
    expect(photos).toHaveLength(18 + 6 + 1 + 5 + 1);
    expect(new Set(photos).size).toBe(photos.length);
    const about = codeSettings(BUQJA.config().pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string;
    expect(photos).not.toContain(about);
    for (const url of [...photos, about]) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
    const sabat = JSON.stringify(GIFTS_WARM.demo);
    for (const url of photos) expect(sabat.includes(String(url)), String(url)).toBe(false);
  });

  it("keeps the button text legible on the plum and the text legible on the tissue page, the kraft and the stage", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const paper of [THEME.colors.background, THEME.colors.secondary]) {
      for (const ink of [THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]) expect(contrastRatio(ink, paper), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(THEME.colors.muted, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer and no promised service, and every bound text in both languages", () => {
    const config = BUQJA.config();
    for (const section of [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
      const props = section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
      for (const value of [...Object.values(props.settings), ...props.blocks.flatMap((block) => Object.values(block.settings))]) {
        if (typeof value !== "object" || value === null || !("ar" in value)) continue;
        const { ar, en } = value as { ar: string; en: string };
        expect(OFFER_COPY.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
        expect(PROMISES.test(`${ar} ${en}`), `${section.id}: ${ar} / ${en}`).toBe(false);
        expect(!ar === !en, `${section.id}: ${ar} / ${en}`).toBe(true);
      }
    }
    for (const product of DEMO.products) expect(PROMISES.test(JSON.stringify(product)), product.slug).toBe(false);
    expect(PROMISES.test(JSON.stringify(CONTENT))).toBe(false);
  });

  it("keeps every hero title at six words or fewer", () => {
    const title = CONTENT.hero!.title!;
    for (const text of [title.ar, title.en]) expect(text.split(/\s+/).length).toBeLessThanOrEqual(6);
  });
});
