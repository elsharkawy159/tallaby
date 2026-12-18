/**
 * Hibr (`hibr`, the second alternate template of the `tshirts` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("hibr")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the split
 * hero on the print red panel, the drop line signature (kept on apply), the
 * cinematic motion level, the demo catalogue and photos, and the six axes of
 * spec §3.1 on which it differs from every fashion theme (Streetwear and
 * Sibgha, the niche's primary and first alternate, included).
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
import { CONTENT, DEMO, DROP_SLUGS, PHOTO_FOLDER } from "./demo";
import { HIBR } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "drop", "products-category-carousel", "gallery", "products-grid", "newsletter"];

// The drop line is kept on apply: it lists the store's own products (a list setting), so it shows the store's drop.
testLiquidTemplate(HIBR, { homeEssentials: ["hero", "collections", "products", "drop", "products-category-carousel", "products-grid"] });
testThemeHome(HIBR, { home: HOME });

const local = localOf("hibr");
const byId = (id: string) => homeOf(HIBR).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;
const slugOf = (title: string) => DEMO.products.find((p) => p.title.en === title)?.slug;

describe("hibr is a t-shirts alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(HIBR.key).toBe("hibr");
    expect(HIBR.category).toBe("fashion");
    expect(HIBR.name).toEqual({ ar: "حبر", en: "Hibr" });
    expect(getCodeTemplate("hibr")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(HIBR).map(local)).toEqual(HOME);
    expect(homeOf(HIBR).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on the print red panel: a split hero, the photo at the start in a rounded panel, a tall crop for phones", () => {
    expect(source(byId("hero"))).toContain("hr--split");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ media_side: "start", frame: "panel", tone: "brand", image_shape: "fill" });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_tall).toContain("scene-hero-tall");
    expect(hero.image_alt).toBeTruthy();
    expect(ds(HIBR).typography).toMatchObject({ headingFont: "Marhey", bodyFont: "Noto Kufi Arabic" });
  });

  it("labels its square category tiles, and shows the newest on plain cards over the pale paper", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid-rail", shape: "square", label: "on", categories: { source: "all", limit: 5 } });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "plain", photo_ratio: "square" });
    expect(ds(HIBR).spacing.productStage).toMatchObject({ ratio: "1:1", fit: "contain", background: STAGE_PAPER });
  });

  it("has its signature: the drop's name, its stamped date line, the marked wide photo and the featured pieces on a cord", () => {
    const drop = byId("drop");
    expect(source(drop)).toContain('class="pl pl--{{ s.tone }}"');
    const s = codeSettings(drop);
    expect(s).toMatchObject({ tone: "ink", link: "/products?sort=newest", items: { source: "featured", limit: 4 } });
    expect(s.heading).toEqual(CONTENT.banner!.title);
    expect(s.date).toEqual({ ar: "إصدار الشتاء", en: "Winter drop" });
    expect(s.image).toContain("scene-line");
    expect(s.image_alt).toEqual(CONTENT.banner!.alt);
    // The demo's featured four: a tee, a long-sleeve tee, a hoodie and a sweatshirt, none in either grid.
    expect(shownProducts(HIBR, drop).map(slugOf)).toEqual([...DROP_SLUGS]);
  });

  it("pins the studio up as staggered instant prints on the proof-grey band, with no account to follow", () => {
    const s = codeSettings(byId("gallery"));
    expect(s).toMatchObject({ layout: "grid", frame: "print", stagger: true, tone: "shelf", network: "none" });
    expect(s.heading).toEqual(CONTENT.lookbook!.line);
  });

  it("ends on a strip on the print red band, then its own proof footer under the centred header", () => {
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "strip", tone: "brand", form: "newsletter" });
    expect(themeKitParts("hibr")).toMatchObject({ header: "centered", footer: "proof" });
    expect(source(HIBR.config().footer!)).toContain('class="ft ft--proof"');
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of HIBR.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the cinematic motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero's words on screen at load and fades them as it leaves", () => {
    expect(motion("hero")).toBe("none/fade-exit");
  });

  it("spends the bold moment on the drop line: its photo drifts, its heading rises word by word", () => {
    expect(motion("drop")).toBe("words/parallax");
    expect(source(byId("drop"))).toContain("data-sf-frame");
    expect(source(byId("drop"))).not.toContain("data-sf-steps");
  });

  it("unmasks the gallery and blurs in the rest", () => {
    expect(motion("gallery").split("/")[0]).not.toBe("none");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("leaves the header and footer still", () => {
    const config = HIBR.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every fashion theme of the catalog (Streetwear, the
 * niche's primary, and Sibgha, its first alternate, first) and the fashion
 * alternates of the waves in the repo, registered or not (Hindam, Riwaq,
 * Burum, Duha, Haffa, Siyyan).
 */
describe("it differs from every fashion theme on the six axes (spec §3.1)", () => {
  const kitSiblings: TemplateDefinition[] = [STREETWEAR, SIBGHA, ZAY, TIRAZ, HINDAM, RIWAQ, FASHION_LUXE, FASHION_BOLD, FASHION_WARM, MAWJA, SITARA, VELLA, SPORTS_LUXE, BURUM, DUHA, HAFFA, SIYYAN];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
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
  const mine = ds(HIBR);

  it("covers every fashion theme of the catalog", () => {
    const listed = new Set(all.map((t) => t.key));
    for (const key of ["streetwear", "sibgha", "zay", "tiraz", "sitara", "fashion-luxe", "fashion-bold", "fashion-warm", "jouri", "dafa", "mawja", "mihna", "noura", "vella", "sports-luxe"]) {
      expect(getCodeTemplate(key)?.category, key).toBe("fashion");
      expect(listed.has(key), key).toBe(true);
    }
  });

  it("1. its header and footer pair (every kit pair is taken in fashion, so the footer is its own)", () => {
    expect(themeKitParts("hibr")).toEqual({ header: "centered", footer: "proof", hero: "split" });
    for (const other of kitSiblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+proof");
      expect(theirs.footer, other.key).not.toBe("proof");
    }
  });

  it("2. its hero composition", () => {
    for (const other of kitSiblings) expect(heroLook(other), other.key).not.toBe(heroLook(HIBR));
  });

  it("3. its main card and photo ratio (a pair no fashion theme uses)", () => {
    for (const other of kitSiblings) expect(cardLook(other), other.key).not.toBe(cardLook(HIBR));
  });

  it("4. its type pairing (a heading and a body face no fashion theme sets in those roles)", () => {
    for (const other of all) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(theirs.bodyFont, other.key).not.toBe(mine.typography.bodyFont);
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
      expect(theirs, other.key).not.toContain("drop");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(HIBR).map(local);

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
    const hasPhoto = (section: SectionInstance) => {
      if (!isLiquidSection(section)) return false;
      const props = section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
      return [props.settings, ...props.blocks.map((block) => block.settings)].some((s) => typeof s.image === "string" && s.image.length > 0);
    };
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(HIBR).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Tote bags");
  });

  it("the main grid, the drop line, the category row and the library grid never show the same product", () => {
    const main = shownProducts(HIBR, byId("products"));
    const drop = shownProducts(HIBR, byId("drop"));
    const row = shownProducts(HIBR, byId("products-category-carousel"));
    const grid = shownProducts(HIBR, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(drop).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(grid).toHaveLength(4);
    expect(new Set([...main, ...drop, ...row, ...grid]).size).toBe(15);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(HIBR).map((section) => titleOf(HIBR, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has five categories of three products each, and features the drop's four", () => {
    expect(DEMO.categories).toHaveLength(5);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
    expect(DEMO.products.filter((p) => p.isFeatured).map((p) => p.slug)).toEqual([...DROP_SLUGS]);
  });

  it("uses each of its twenty-eight photos once, all from its own folder (never Streetwear's or Sibgha's)", () => {
    const config = HIBR.config();
    const gallery = byId("gallery").componentTree![0]!.children[0]!.props as { blocks: { settings: { image?: string } }[] };
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("hero")).image_tall as string,
      codeSettings(byId("drop")).image as string,
      ...gallery.blocks.map((block) => block.settings.image!),
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(28);
    expect(new Set(photos).size).toBe(28);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("describes every gallery photo in both languages", () => {
    const gallery = byId("gallery").componentTree![0]!.children[0]!.props as { blocks: { settings: { image_alt?: { ar: string; en: string } } }[] };
    expect(gallery.blocks).toHaveLength(4);
    for (const block of gallery.blocks) expect(block.settings.image_alt?.ar && block.settings.image_alt.en).toBeTruthy();
  });

  it("keeps the text legible: white on the red, the red and the muted on the page, the shelf and the stage, the page on the press black", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.primary, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.muted, THEME.colors.secondary)).toBeGreaterThanOrEqual(4.5);
    // The drop line's band sets the page colour on the ink; its cards set the ink and the red on the page colour.
    expect(contrastRatio(THEME.colors.background, THEME.colors.foreground)).toBeGreaterThanOrEqual(7);
  });

  it("carries no offer, scarcity, fabric, print-method or size claim, and every bound text in both languages", () => {
    const config = HIBR.config();
    const claims =
      /100\s*%|١٠٠|قطن|cotton|organic|عضوي|premium|فاخر|أصلي|original|guarantee|ضمان|limited|محدود|محدودة|sold out soon|ينفد|نفاد|قطع قليلة|last chance|فرصة أخيرة|countdown|عدّاد|يدوي|handmade|hand-printed|silk.?screen|سلك ?سكرين|مقاسات? حتى|xxl|\bs[–-]xl\b/i;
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

  it("keeps the theme's name out of every bound text (the Liquid checks forbid it in section code)", () => {
    // The photo URLs name the theme's folder (`tshirts-hibr`), never shown as text.
    const text = JSON.stringify({ ...CONTENT, photos: undefined });
    expect(text).not.toMatch(/ح[ً-ْ]*ب[ً-ْ]*ر/);
    expect(text).not.toMatch(/\bhibr\b/i);
  });
});
