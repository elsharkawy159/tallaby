/**
 * Khuzama (`khuzama`, the second alternate template of the `womens-boutique`
 * niche) as a Liquid theme on the kit: the Liquid template checks (written as
 * registered: the catalogue checks, `getCodeTemplate("khuzama")` included,
 * fail until the lead adds it to the catalog), the home order of the quality
 * bar, the split hero on the soft colour with its photo on a stage, the week's
 * rail signature (kept on apply), the refined motion level, the demo
 * catalogue and photos, and the six axes of spec §3.1 on which it differs
 * from every fashion theme (Jouri, the niche's primary, and Siyyan, its first
 * alternate, included).
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { storeContext } from "../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../code/render-code.server";
import { collectCatalogQueries } from "../../core/registry";
import { contrastRatio } from "../../core/palette";
import { storeSectionRegistry } from "../../render";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { BURUM } from "../burum";
import { getCodeTemplate } from "../catalog";
import { DAFA } from "../dafa";
import { resolveDemoCatalog } from "../demo-catalog";
import { DUHA } from "../duha";
import { FASHION_BOLD } from "../fashion-bold";
import { FASHION_LUXE } from "../fashion-luxe";
import { FASHION_WARM } from "../fashion-warm";
import { HAFFA } from "../haffa";
import { HIBR } from "../hibr";
import { HINDAM } from "../hindam";
import { JOURI } from "../jouri";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MAWJA } from "../mawja";
import { MIHNA } from "../mihna";
import { OFFER_COPY } from "../no-discounts";
import { NOURA } from "../noura";
import { RIWAQ } from "../riwaq";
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
import { KHUZAMA } from "./index";
import { RAIL_CHIPS } from "./sections/week-rail";
import { THEME } from "./theme";

const HOME = ["hero", "collections", "products", "rail", "story", "products-category-carousel", "banner", "products-grid", "newsletter"];

// The week's rail is kept on apply: it lists the store's own products and categories (list settings).
testLiquidTemplate(KHUZAMA, { homeEssentials: ["hero", "collections", "products", "rail", "products-category-carousel", "products-grid"] });
testThemeHome(KHUZAMA, { home: HOME });

const local = localOf("khuzama");
const byId = (id: string) => homeOf(KHUZAMA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

/** The products the rail draws on the demo store (its list skips the first four newest), by English title. */
function railProducts(): string[] {
  const rail = byId("rail");
  const ctx = storeContext("en", "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([rail], storeSectionRegistry, { codeSections: true }), DEMO, "en");
  const html = renderCodeHtml(rail.componentTree![0]!.children[0]!, ctx);
  return [...html.matchAll(/<span class="wk__name">([^<]*)<\/span>/g)].map((m) => m[1]!);
}

describe("khuzama is a womens-boutique alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(KHUZAMA.key).toBe("khuzama");
    expect(KHUZAMA.category).toBe("fashion");
    expect(KHUZAMA.name).toEqual({ ar: "خُزامى", en: "Khuzama" });
    expect(getCodeTemplate("khuzama")).toBe(KHUZAMA);
  });

  it("builds its home as Liquid, the two library designs between the kit and bespoke sections", () => {
    expect(homeOf(KHUZAMA).map(local)).toEqual(HOME);
    expect(homeOf(KHUZAMA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on Romana's split: the words on the soft half, one photo on a square stage, edge to edge", () => {
    expect(source(byId("hero"))).toContain("hr--split");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ tone: "shelf", frame: "bleed", image_shape: "stage", media_side: "end", link: "/products" });
    expect(hero.image).toContain("scene-hero");
    expect(hero.image_alt).toEqual(CONTENT.hero!.alt);
    expect(ds(KHUZAMA).typography).toMatchObject({ headingFont: "Almarai", bodyFont: "Noto Sans Arabic" });
  });

  it("shows five tall category tiles with their names on cards, and the newest four on overlay cards with square photos", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid-rail", shape: "portrait", label: "card", categories: { source: "all", limit: 5 } });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "overlay", photo_ratio: "square", link: "/products?sort=newest" });
    expect(shownProducts(KHUZAMA, byId("products"))).toEqual(DEMO.products.slice(0, 4).map((p) => p.title.en));
    expect(ds(KHUZAMA).spacing.productStage).toMatchObject({ ratio: "1:1", fit: "cover", background: "#ffffff" });
  });

  it("has its signature: the week's rail with its title, the seller's note and signature, the tall photo and the occasion chips", () => {
    const rail = byId("rail");
    expect(source(rail)).toContain('class="wk wk--{{ s.tone }}"');
    const s = codeSettings(rail);
    expect(s).toMatchObject({ tone: "page", link: "/products?sort=newest", items: { source: "newest", offset: 4, limit: 6 }, categories: { source: "all", limit: RAIL_CHIPS } });
    expect(s.heading).toEqual(CONTENT.custom!["rail-title"]);
    expect(s.note).toEqual(CONTENT.lookbook!.line);
    expect(s.sign).toEqual(CONTENT.custom!["rail-sign"]);
    expect(s.image).toContain("scene-rail");
    for (let n = 1; n <= RAIL_CHIPS; n++) expect(s[`chip_${n}`], `chip ${n}`).toEqual(CONTENT.custom![`occasion-${n}`]);
    expect(railProducts()).toEqual(DEMO.products.slice(4, 10).map((p) => p.title.en));
  });

  it("tells the founder's story on the soft band, then the window rail as a banner, and ends on the huge newsletter on the brand tint", () => {
    expect(codeSettings(byId("story"))).toMatchObject({ layout: "split", tone: "shelf", link: "/about" });
    expect(codeSettings(byId("story")).heading).toEqual(CONTENT.story!.title);
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "overlap" });
    expect(codeSettings(byId("banner")).image).toContain("scene-banner");
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "big", tone: "tint", form: "newsletter" });
  });

  it("closes on its own arched footer under the centred header, and shows no rating or other invented figure in its demo", () => {
    expect(themeKitParts("khuzama")).toEqual({ header: "centered", footer: "arch", hero: "split" });
    expect(source(KHUZAMA.config().footer!)).toContain('class="ft ft--arch"');
    for (const product of DEMO.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero's words on screen and lets its photo drift, spends the bold moment on the rail, unmasks the photo sections and blurs the rest", () => {
    expect(Object.fromEntries(["hero", "collections", "products", "rail", "story", "banner", "newsletter"].map((id) => [id, motion(id)]))).toEqual({
      hero: "none/parallax",
      collections: "blur/",
      products: "blur/",
      rail: "words/parallax",
      story: "reveal/parallax",
      banner: "reveal/parallax",
      newsletter: "reveal/",
    });
  });

  it("leaves the header and footer still", () => {
    const config = KHUZAMA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every fashion theme of the catalog (Jouri, the niche's
 * primary, and Siyyan, its first alternate, first) and the fashion alternates
 * of the waves in the repo, registered or not (Hindam, Riwaq, Hibr, Burum,
 * Duha, Haffa).
 */
describe("it differs from every fashion theme on the six axes (spec §3.1)", () => {
  const kitSiblings: TemplateDefinition[] = [SIYYAN, ZAY, TIRAZ, HINDAM, RIWAQ, HIBR, SIBGHA, STREETWEAR, FASHION_LUXE, FASHION_BOLD, FASHION_WARM, MAWJA, SITARA, VELLA, SPORTS_LUXE, BURUM, DUHA, HAFFA];
  const handWritten: TemplateDefinition[] = [JOURI, DAFA, MIHNA, NOURA];
  const all = [...kitSiblings, ...handWritten];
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
    const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [x, y, z] = [(r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, r * 0.2126 + g * 0.7152 + b * 0.0722, (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883].map(f) as [number, number, number];
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const;
  };
  const deltaE = (a: string, b: string) => {
    const [p, q] = [lab(a.toLowerCase()), lab(b.toLowerCase())];
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  };
  const mine = ds(KHUZAMA);

  it("covers every fashion theme of the catalog", () => {
    const listed = new Set(all.map((t) => t.key));
    for (const key of ["jouri", "siyyan", "zay", "tiraz", "hindam", "riwaq", "hibr", "sibgha", "streetwear", "fashion-luxe", "fashion-bold", "fashion-warm", "dafa", "mawja", "mihna", "noura", "sitara", "vella", "sports-luxe", "burum", "duha", "haffa"]) {
      expect(listed.has(key), key).toBe(true);
    }
    for (const template of all) expect(template.category, template.key).toBe("fashion");
  });

  it("1. its header and footer pair (every kit pair is taken in fashion, so the footer is its own)", () => {
    for (const other of kitSiblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+arch");
      expect(theirs.footer, other.key).not.toBe("arch");
    }
  });

  it("2. its hero composition (no fashion theme puts its hero photo on a stage)", () => {
    for (const other of kitSiblings) {
      expect(heroLook(other), other.key).not.toBe(heroLook(KHUZAMA));
      expect(codeSettings(homeOf(other)[0]!).image_shape, other.key).not.toBe("stage");
    }
  });

  it("3. its main card and photo ratio (a pair no fashion theme uses)", () => {
    for (const other of kitSiblings) expect(cardLook(other), other.key).not.toBe(cardLook(KHUZAMA));
  });

  it("4. its type pairing, and a heading face no fashion theme sets", () => {
    const fonts = (t: TemplateDefinition) => `${ds(t).typography.headingFont}+${ds(t).typography.bodyFont}`;
    for (const other of all) {
      expect(fonts(other), other.key).not.toBe(fonts(KHUZAMA));
      expect(ds(other).typography.headingFont, other.key).not.toBe(mine.typography.headingFont);
    }
  });

  // No hue is 30° from all the fashion primaries any more, so the family is measured as a colour distance:
  // the primary at least 20 ΔE (CIE76) from every other, and a page colour of its own.
  it("5. its palette family: the primary at least 20 ΔE from every other, and its own page colour", () => {
    for (const other of all) {
      const theirs = ds(other).colors;
      expect(deltaE(theirs.primary!, mine.colors.primary!), other.key).toBeGreaterThanOrEqual(20);
      expect(theirs.background?.toLowerCase(), other.key).not.toBe(mine.colors.background);
    }
  });

  it("6. its home rhythm: order and kinds of sections", () => {
    for (const other of all) {
      const theirs = homeOf(other).map(localOf(other.key));
      expect(theirs.join(" "), other.key).not.toBe(HOME.join(" "));
      expect(theirs, other.key).not.toContain("rail");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(KHUZAMA).map(local);
  const hasPhoto = (section: SectionInstance) => isLiquidSection(section) && typeof codeSettings(section).image === "string" && String(codeSettings(section).image).length > 0;

  it("puts a section with a photo between every two product sections, the rail counting as one (it opens on its photo)", () => {
    const productish = (id: string) => isProducts(id) || id === "rail";
    const at = ids.flatMap((id, i) => (productish(id) ? [i] : []));
    expect(at).toHaveLength(4);
    expect(hasPhoto(byId("rail"))).toBe(true);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(KHUZAMA).slice(at[k - 1]! + 1, at[k]);
      const railLeads = ids[at[k]!] === "rail";
      expect(railLeads || between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Skirts and trousers");
  });

  it("the main grid, the rail, the category row and the library grid never show the same product", () => {
    const main = shownProducts(KHUZAMA, byId("products"));
    const rail = railProducts();
    const row = shownProducts(KHUZAMA, byId("products-category-carousel"));
    const grid = shownProducts(KHUZAMA, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(rail).toHaveLength(6);
    expect(row).toHaveLength(3);
    expect(grid).toHaveLength(4);
    expect(new Set([...main, ...rail, ...row, ...grid]).size).toBe(17);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(KHUZAMA).map((section) => titleOf(KHUZAMA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(6);
  });
});

describe("the demo catalogue, copy and photos", () => {
  it("has five categories of at least three products each", () => {
    expect(DEMO.categories).toHaveLength(5);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBeGreaterThanOrEqual(3);
  });

  it("uses each of its twenty-six photos once, all from its own folder (never Jouri's or Siyyan's)", () => {
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("rail")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(byId("banner")).image as string,
    ];
    expect(photos).toHaveLength(26);
    expect(new Set(photos).size).toBe(26);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the text legible: white on the berry, the berry, the ink and the muted on the page, the shelf and the white stage", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const ink of [THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]) {
      for (const paper of [THEME.colors.background, THEME.colors.secondary, "#ffffff"]) expect(contrastRatio(ink, paper), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("never names the body, makes no offer, scarcity or service claim, and keeps every bound text in both languages", () => {
    const config = KHUZAMA.config();
    const claims = /100\s*%|١٠٠|premium|فاخر|أصلي|original|guarantee|ضمان|limited|محدود|ينفد|نفاد|قطع قليلة|last chance|فرصة أخيرة|توصيل مجاني|free delivery|استرجاع خلال|يدوي|handmade/i;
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
    const text = JSON.stringify([DEMO, CONTENT], (_, v: unknown) => (typeof v === "string" && v.startsWith("http") ? "" : v));
    for (const word of ["جلد", "جسم", "قوام", "skin", "body", "figure", "curves"]) expect(text.toLowerCase(), word).not.toContain(word);
  });

  it("keeps the theme's name out of every bound text (the Liquid checks forbid it in section code)", () => {
    // The photo URLs name the theme's folder (`womens-boutique-khuzama`), never shown as text.
    const text = JSON.stringify({ ...CONTENT, photos: undefined });
    expect(text).not.toMatch(/خ[ً-ْ]*ز[ً-ْ]*ا[ً-ْ]*م[ً-ْ]*ى/);
    expect(text).not.toMatch(/\bkhuzama\b/i);
  });
});
