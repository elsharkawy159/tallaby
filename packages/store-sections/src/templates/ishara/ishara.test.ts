/**
 * Ishara (`ishara`, an alternate template of the `mobiles` niche) as a Liquid
 * theme on the kit: the Liquid template checks (written as registered: the
 * catalogue checks, `getCodeTemplate("ishara")` included, fail until the lead
 * adds it to the catalog), the home order of the quality bar, the violet split
 * hero, the spec-sheet signature, the refined motion level, the demo catalogue
 * and photos, and the six axes of spec §3.1 on which it differs from every
 * electronics and mobile-accessories theme (TechHub, the niche's primary,
 * included).
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { ARENA } from "../arena";
import { getCodeTemplate } from "../catalog";
import { ELECTRONICS_LUXE } from "../electronics-luxe";
import { KABL } from "../kabl";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import { SAA } from "../saa";
import { SHASHA } from "../shasha";
import { TECHHUB } from "../techhub";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { VOLT } from "../volt";
import { WASLA } from "../wasla";
import { ZAKI } from "../zaki";
import { COMPARED, CONTENT, DEMO, PHOTO_FOLDER, SPEC_ROW_NAMES } from "./demo";
import { SHEET_OFFSET, SHEET_PHONES } from "./home";
import { ISHARA } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "compare", "story", "products-category-carousel", "banner", "products-grid", "newsletter"];

testLiquidTemplate(ISHARA, { homeEssentials: ["hero", "collections", "products", "compare", "products-category-carousel", "products-grid"] });
testThemeHome(ISHARA, { home: HOME });

const local = localOf("ishara");
const byId = (id: string) => homeOf(ISHARA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const blocks = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { blocks: { type: string; settings: Record<string, unknown> }[] }).blocks;
const ds = (template: TemplateDefinition) => template.config().designSystem;

describe("ishara is a mobiles alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(ISHARA.key).toBe("ishara");
    expect(ISHARA.category).toBe("electronics");
    expect(ISHARA.name).toEqual({ ar: "إشارة", en: "Ishara" });
    expect(getCodeTemplate("ishara")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(ISHARA).map(local)).toEqual(HOME);
    expect(homeOf(ISHARA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the device as the picture: the split hero on the violet band, the phone on a stage", () => {
    expect(source(byId("hero"))).toContain("hr--split");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ tone: "brand", frame: "bleed", image_shape: "stage", media_side: "end" });
    expect(hero.image).toContain("scene-hero-tall");
    expect(hero.image_alt).toBeTruthy();
    expect(ds(ISHARA).typography).toMatchObject({ headingFont: "Almarai", bodyFont: "Noto Sans Arabic" });
  });

  it("shows the categories as huge names, the first one's photo beside them", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ style: "big", lead: "photo" });
  });

  it("has its signature after the newest: the spec sheet, the demo phones' own rows", () => {
    const sheet = byId("compare");
    expect(source(sheet)).toContain('class="ss ss--n');
    const settings = codeSettings(sheet);
    expect(settings.items).toMatchObject({ source: "category", category_index: 1, offset: SHEET_OFFSET, limit: SHEET_PHONES });
    SPEC_ROW_NAMES.forEach((name, i) => expect(settings[`row_${i + 1}`]).toEqual(name));
    const phones = blocks(sheet).filter((block) => block.type === "phone");
    expect(phones.map((block) => block.settings.match)).toEqual(COMPARED.map((phone) => phone.match));
    // Each block names its demo phone in full, so it matches nothing in a real store's catalogue by chance.
    for (const { slug, match } of COMPARED) expect(DEMO.products.find((p) => p.slug === slug)!.title).toEqual(match);
    expect(shownProducts(ISHARA, sheet).slice(SHEET_OFFSET, SHEET_OFFSET + SHEET_PHONES)).toEqual(COMPARED.map(({ slug }) => DEMO.products.find((p) => p.slug === slug)!.title.en));
  });

  it("shows the newest on framed cards over the 3:4 white stage", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "framed", photo_ratio: "portrait" });
    expect(ds(ISHARA).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "contain", background: STAGE_PAPER });
  });

  it("sets the story as a violet half beside its photo, the banner wide, the huge letter last", () => {
    expect(codeSettings(byId("story"))).toMatchObject({ layout: "two-tone", tone: "brand" });
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "wide", tone: "page" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "big", tone: "brand", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of ISHARA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero still and on screen at load; the rest reveal once, the sheet unmasks", () => {
    expect(motion("hero").split("/")[0]).toBe("none");
    expect(motion("hero").split("/")[1]).not.toBe("fade-exit");
    expect(motion("collections").split("/")[0]).not.toBe("none");
    expect(motion("products").split("/")[0]).not.toBe("none");
    expect(motion("compare")).toBe("reveal/");
    expect(motion("banner").split("/")[0]).not.toBe("none");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("leaves the header and footer still", () => {
    const config = ISHARA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

describe("it differs from every electronics and mobile-accessories theme on the six axes (spec §3.1)", () => {
  // Every theme of the electronics and mobile-accessories industries (`category` in catalog.ts), TechHub (the niche's primary) first.
  const siblings: TemplateDefinition[] = [TECHHUB, VOLT, KABL, WASLA, ARENA, ELECTRONICS_LUXE, SAA, SHASHA, ZAKI];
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
  const mine = ds(ISHARA);

  it("covers every electronics and mobile-accessories theme of the catalogue", () => {
    expect(siblings.every((other) => ["electronics", "mobile-accessories"].includes(other.category))).toBe(true);
  });

  it("1. its header and footer pair", () => {
    expect(themeKitParts("ishara")).toEqual({ header: "bar", footer: "line", hero: "split" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("bar+line");
    }
  });

  it("2. its hero composition", () => {
    for (const other of siblings) expect(heroLook(other), other.key).not.toBe(heroLook(ISHARA));
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(ISHARA));
  });

  it("4. its type pairing (and faces no electronics or mobile theme sets)", () => {
    for (const other of siblings) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(theirs.bodyFont, other.key).not.toBe(mine.typography.bodyFont);
    }
  });

  it("5. its palette family: the primary's hue at least 30° from every other, and its own page colour", () => {
    for (const other of siblings) {
      const theirs = ds(other).colors;
      expect(hueGap(hue(theirs.primary!.toLowerCase()), hue(mine.colors.primary!)), other.key).toBeGreaterThanOrEqual(30);
      expect(theirs.background?.toLowerCase(), other.key).not.toBe(mine.colors.background);
    }
  });

  it("6. its home rhythm: order and kinds of sections, and a spec sheet only it has", () => {
    for (const other of siblings) {
      expect(homeOf(other).map(localOf(other.key)).join(" "), other.key).not.toBe(HOME.join(" "));
      for (const section of homeOf(other).filter(isLiquidSection)) expect(source(section), other.key).not.toContain('class="ss ss--n');
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(ISHARA).map(local);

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
      const between = homeOf(ISHARA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some((section) => isLiquidSection(section) && Boolean(codeSettings(section).image))).toBe(true);
    }
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(ISHARA, byId("products"));
    const grid = shownProducts(ISHARA, byId("products-grid"));
    const row = shownProducts(ISHARA, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
    // The sheet's phones are in neither grid.
    const sheet = COMPARED.map(({ slug }) => DEMO.products.find((p) => p.slug === slug)!.title.en);
    for (const title of sheet) expect([...main, ...grid, ...row]).not.toContain(title);
  });

  it("never sets two brand-coloured or dark bands side by side", () => {
    const dark = homeOf(ISHARA).map((section) => (isLiquidSection(section) ? (codeSettings(section).section_tone === "dark" || codeSettings(section).tone === "brand") : false));
    for (let i = 1; i < dark.length; i++) expect(dark[i] && dark[i - 1], `${ids[i - 1]} then ${ids[i]}`).toBe(false);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(ISHARA).map((section) => titleOf(ISHARA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(6);
  });
});

describe("the demo catalogue, copy and photos", () => {
  it("has four categories, phones first with six, every other with three or four", () => {
    expect(DEMO.categories.map((c) => c.id)).toEqual(["demo-phones", "demo-tablets", "demo-watches", "demo-accessories"]);
    const count = (id: string) => DEMO.products.filter((p) => p.categoryId === id).length;
    expect(count("demo-phones")).toBe(6);
    for (const id of ["demo-tablets", "demo-watches", "demo-accessories"]) expect(count(id), id).toBeGreaterThanOrEqual(3);
  });

  it("names no brand and gives every phone a generic name", () => {
    const brands = /apple|iphone|ipad|samsung|galaxy|xiaomi|redmi|huawei|oppo|vivo|realme|honor|nokia|pixel|google|oneplus|motorola|infinix|tecno|sony|lenovo|آيفون|ايفون|سامسونج|شاومي|هواوي|أوبو|ريلمي|هونر|نوكيا/i;
    const text = JSON.stringify({ demo: DEMO, content: CONTENT });
    expect(brands.test(text)).toBe(false);
  });

  it("uses each of its twenty-five planned photos once, all from its own folder (never TechHub's)", () => {
    const config = ISHARA.config();
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(25);
    expect(new Set(photos).size).toBe(25);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps every text legible: white on the violet, the violet, ink and muted on the page, the shelf and white", () => {
    const { primary, foreground, muted, background, secondary } = THEME.colors;
    expect(contrastRatio("#ffffff", primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [primary, foreground, muted]) {
      for (const paper of [background, secondary, STAGE_PAPER]) expect(contrastRatio(ink, paper), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the hero title within six words in both languages", () => {
    for (const locale of ["ar", "en"] as const) expect(CONTENT.hero!.title![locale].split(/\s+/).length).toBeLessThanOrEqual(6);
  });

  it("carries no offer, no warranty or origin claim, no banned word, and every bound text in both languages", () => {
    const config = ISHARA.config();
    const claims = /ضمان|warrant|guarantee|أصلي|original|authentic|genuine|وكيل|official|agent|مختوم|sealed|متبرشم|جديد بالكرتونة|الأفضل|the best|أقوى|موبايل|جوال|mobile|إيميل|براند|إشارة/i;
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
