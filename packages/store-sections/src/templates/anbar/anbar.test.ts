/**
 * Anbar (`anbar`, an alternate template of the `perfumes` niche) as a Liquid
 * theme on the kit: the Liquid template checks (written as registered: the
 * catalogue checks, `getCodeTemplate("anbar")` included, fail until the lead
 * adds it to the catalog), the home order of the quality bar, the cognac
 * editorial hero, the scent-board signature, the cinematic motion level, the
 * demo catalogue and photos, and the six axes of spec §3.1 on which it differs
 * from every beauty and health theme (Shaza, the niche's primary, included).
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
import { CONTENT, DEMO, FAMILIES, PHOTO_FOLDER } from "./demo";
import { FAMILY_COUNT } from "./home";
import { ANBAR } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "story", "products-category-carousel", "banner", "products-grid", "newsletter"];

testLiquidTemplate(ANBAR, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(ANBAR, { home: HOME });

const local = localOf("anbar");
const byId = (id: string) => homeOf(ANBAR).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocks = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;
const ds = (template: TemplateDefinition) => template.config().designSystem;

describe("anbar is a perfumes alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(ANBAR.key).toBe("anbar");
    expect(ANBAR.category).toBe("beauty");
    expect(ANBAR.name).toEqual({ ar: "عنبر", en: "Anbar" });
    expect(getCodeTemplate("anbar")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(ANBAR).map(local)).toEqual(HOME);
    expect(homeOf(ANBAR).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the title as the picture: the editorial hero beside its framed bottle, on the cognac band", () => {
    expect(source(byId("hero"))).toContain("hr--editorial");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ layout: "beside", tone: "brand" });
    expect(hero.image).toContain("scene-hero-tall");
    expect(hero.image_alt).toBeTruthy();
    expect(ds(ANBAR).typography).toMatchObject({ headingFont: "Noto Kufi Arabic", bodyFont: "IBM Plex Sans Arabic" });
  });

  it("has its signature second: the scent board, every family with its notes", () => {
    const board = byId("collections");
    expect(source(board)).toContain('class="sb sb--cols-');
    expect(codeSettings(board)).toMatchObject({ columns: FAMILY_COUNT, categories: { source: "all", limit: FAMILY_COUNT } });
    const families = blocks(board).filter((block) => block.type === "family");
    expect(families.map((block) => block.settings.name)).toEqual(FAMILIES.map((family) => family.name));
    expect(families.map((block) => block.settings.notes)).toEqual(FAMILIES.map((family) => family.notes));
    // Each demo category holds its family's name, so the board matches every one.
    DEMO.categories.forEach((category, i) => {
      for (const locale of ["ar", "en"] as const) expect(category.name[locale], category.id).toContain(FAMILIES[i]!.name[locale]);
    });
  });

  it("shows the newest on shelf cards over the 3:4 alabaster stage", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "shelf", photo_ratio: "portrait", align: "center" });
    expect(ds(ANBAR).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "cover", background: STAGE_PAPER });
  });

  it("sets the story over its wide photo on the dark band, the banner rising from a cognac panel, the letter last", () => {
    expect(codeSettings(byId("story"))).toMatchObject({ layout: "overlap", section_tone: "dark" });
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "inset", tone: "brand" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "letter", tone: "shelf", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of ANBAR.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the cinematic motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load and lets its words fade on the way out; the rest reveal once", () => {
    expect(motion("hero")).toBe("none/fade-exit");
    expect(motion("collections").split("/")[0]).not.toBe("none");
    expect(motion("products").split("/")[0]).not.toBe("none");
    expect(motion("banner")).toMatch(/\/parallax$/);
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("leaves the header and footer still", () => {
    const config = ANBAR.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it differs from every beauty and health theme on the six axes (spec §3.1)", () => {
  // Every kit theme of the beauty and health industries (`category` in catalog.ts), Shaza (the niche's primary) first.
  const siblings: TemplateDefinition[] = [PERFUMES_BOLD, PURE, BOTANICA, BEAUTY_BOLD, BARBER, BEAUTY_LUXE, NADA, WARD];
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
  const mine = ds(ANBAR);

  it("covers every beauty and health theme of the catalogue", () => {
    expect(siblings.every((other) => ["beauty", "health"].includes(other.category))).toBe(true);
  });

  it("1. its header and footer pair", () => {
    expect(themeKitParts("anbar")).toEqual({ header: "centered", footer: "line", hero: "editorial" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+line");
    }
  });

  it("2. its hero composition", () => {
    for (const other of siblings) expect(heroLook(other), other.key).not.toBe(heroLook(ANBAR));
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(ANBAR));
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

  it("6. its home rhythm: order and kinds of sections, and a board only it has", () => {
    for (const other of siblings) {
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
      expect(source(homeOf(other)[1]!), other.key).not.toContain('class="sb sb--cols-');
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(ANBAR).map(local);

  it("has a real products grid: the library grid, 4 across on a computer, 2 on a phone", () => {
    const node = walk(byId("products-grid").componentTree).find((n) => n.type === "productList")!;
    expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
    expect(node.style?.columns).toBe(4);
    expect(node.breakpointStyles?.mobile?.columns).toBe(2);
  });

  it("puts a section with a photo between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(ANBAR).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Warm scents");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(ANBAR, byId("products"));
    const grid = shownProducts(ANBAR, byId("products-grid"));
    const row = shownProducts(ANBAR, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("never sets two dark bands side by side", () => {
    const dark = homeOf(ANBAR).map((section) => (isLiquidSection(section) ? (codeSettings(section).section_tone === "dark" || codeSettings(section).tone === "brand") : false));
    for (let i = 1; i < dark.length; i++) expect(dark[i] && dark[i - 1], `${ids[i - 1]} then ${ids[i]}`).toBe(false);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(ANBAR).map((section) => titleOf(ANBAR, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue, copy and photos", () => {
  it("has five families of three products each", () => {
    expect(DEMO.categories).toHaveLength(5);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its twenty-four planned photos once, all from its own folder (never Shaza's)", () => {
    const config = ANBAR.config();
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(24);
    expect(new Set(photos).size).toBe(24);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps every text legible: white on the cognac, the cognac, ink and muted on the page, the shelf and the stage", () => {
    const { primary, foreground, muted, background, secondary } = THEME.colors;
    expect(contrastRatio("#ffffff", primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [primary, foreground, muted]) {
      for (const paper of [background, secondary, STAGE_PAPER]) expect(contrastRatio(ink, paper), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the hero title within six words in both languages", () => {
    for (const locale of ["ar", "en"] as const) expect(CONTENT.hero!.title![locale].split(/\s+/).length).toBeLessThanOrEqual(6);
  });

  it("carries no offer and no claim about how a scent lasts, carries or acts, and every bound text in both languages", () => {
    const config = ANBAR.config();
    const claims = /يدوم|ثبات|فوّاح|فواح|ساعات|hours|long[- ]?lasting|lasts|sillage|projection|أصلي|original|authentic|100\s*%|١٠٠|guarantee|ضمان|فاخر|premium|علاج|يعالج|heal|treat|بشرة|skin|جسمك|your body/i;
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
