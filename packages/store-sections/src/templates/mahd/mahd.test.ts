/**
 * Mahd (`mahd`, the second alternate template of the `kidswear` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("mahd")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the split
 * hero on the oat panel, the first list signature (kept on apply), the
 * refined motion level, the demo catalogue and photos, and the six axes of
 * spec §3.1 on which it differs from every fashion theme (Fashion warm and
 * Burum, the niche's primary and first alternate, included) and every kids
 * theme.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { BAMBINO } from "../bambino";
import { BURUM } from "../burum";
import { getCodeTemplate } from "../catalog";
import { DAFA } from "../dafa";
import { DOODLE } from "../doodle";
import { DUHA } from "../duha";
import { FARHA } from "../farha";
import { FASHION_BOLD } from "../fashion-bold";
import { FASHION_LUXE } from "../fashion-luxe";
import { FASHION_WARM } from "../fashion-warm";
import { HADAYA } from "../hadaya";
import { HAFFA } from "../haffa";
import { HEKAYA } from "../hekaya";
import { HIBR } from "../hibr";
import { HINDAM } from "../hindam";
import { JOURI } from "../jouri";
import { KHUZAMA } from "../khuzama";
import { KIDS_BOLD } from "../kids-bold";
import { KIDS_LUXE } from "../kids-luxe";
import { KIDS_WARM } from "../kids-warm";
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
import { MAHD } from "./index";
import { LIST_ROWS } from "./sections/first-list";
import { STAGE_LINEN, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "list", "products-category-carousel", "banner", "products-grid", "newsletter"];

// The first list is kept on apply: it lists the store's own categories (a list setting), so its rows link to them.
testLiquidTemplate(MAHD, { homeEssentials: ["hero", "collections", "products", "list", "products-category-carousel", "products-grid"] });
testThemeHome(MAHD, { home: HOME });

const local = localOf("mahd");
const byId = (id: string) => homeOf(MAHD).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;
const slugOf = (title: string) => DEMO.products.find((p) => p.title.en === title)?.slug;
const categoryOf = (title: string) => DEMO.products.find((p) => p.title.en === title)?.categoryId;

describe("mahd is a kidswear alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(MAHD.key).toBe("mahd");
    expect(MAHD.category).toBe("fashion");
    expect(MAHD.name).toEqual({ ar: "مهد", en: "Mahd" });
    expect(getCodeTemplate("mahd")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(MAHD).map(local)).toEqual(HOME);
    expect(homeOf(MAHD).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on the oat panel: a split hero, the photo on a stage at the end with a moon behind it, a tall crop for phones", () => {
    expect(source(byId("hero"))).toContain("hr--split");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ media_side: "end", frame: "panel", tone: "shelf", image_shape: "stage", accent_shape: true });
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_tall).toContain("scene-hero-tall");
    expect(hero.image_alt).toBeTruthy();
    expect(ds(MAHD).typography).toMatchObject({ headingFont: "Tajawal", bodyFont: "Markazi Text" });
  });

  it("rings its six kinds, and shows the newest on shelf cards around the 4:5 linen stage", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid-rail", shape: "ring", label: "below", categories: { source: "all", limit: 6 } });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "shelf", photo_ratio: "stage", wishlist: true });
    expect(ds(MAHD).spacing.productStage).toMatchObject({ ratio: "4:5", fit: "contain", background: STAGE_LINEN });
  });

  it("has its signature: the first list, its rows the content's and its categories the store's own", () => {
    const list = byId("list");
    expect(source(list)).toContain('class="ck ck--{{ s.tone }} ck--media-{{ s.media_side }}"');
    const s = codeSettings(list);
    expect(s).toMatchObject({ tone: "shelf", media_side: "start", link: "/products", categories: { source: "all", limit: LIST_ROWS } });
    expect(s.heading).toEqual(CONTENT.features!.title);
    expect(s.item_1_title).toEqual(CONTENT.features!.items![0]!.title);
    expect(s.item_4_note).toEqual(CONTENT.features!.items![3]!.line);
    expect(s.item_6_title).toEqual(CONTENT.custom!["list-6-title"]);
    expect(s.cta).toEqual({ ar: "تسوّق", en: "Shop" });
    expect(s.image).toContain("scene-list");
    expect(s.image_alt).toEqual(CONTENT.custom!["list-alt"]);
  });

  it("breaks between the row and the grid on a card over the peg rail photo", () => {
    const s = codeSettings(byId("banner"));
    expect(s).toMatchObject({ layout: "overlap", tone: "page" });
    expect(s.image).toContain("scene-rail");
  });

  it("ends on a letter on the oat card, then its own peg-rail footer under the minimal header", () => {
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "letter", tone: "shelf", frame: "card", form: "newsletter" });
    expect(themeKitParts("mahd")).toMatchObject({ header: "minimal", footer: "pegs" });
    expect(source(MAHD.config().footer!)).toContain('class="ft ft--pegs"');
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of MAHD.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero's words on screen at load and fades them as it leaves", () => {
    expect(motion("hero")).toBe("none/fade-exit");
  });

  it("raises the list's heading word by word and lets its photo drift; nothing pins", () => {
    expect(motion("list")).toBe("words/parallax");
    expect(source(byId("list"))).toContain("data-sf-frame");
    for (const section of homeOf(MAHD).filter(isLiquidSection)) expect(source(section)).not.toContain("data-sf-steps");
  });

  it("unmasks the photo sections and blurs in the rest", () => {
    expect(motion("banner").split("/")[0]).toBe("reveal");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("leaves the header and footer still", () => {
    const config = MAHD.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every fashion theme of the catalog (Fashion warm, the
 * niche's primary, and Burum, its first alternate, first), the fashion
 * alternates of the waves in the repo, registered or not (Hindam, Riwaq,
 * Hibr, Khuzama, Burum, Duha, Haffa, Siyyan), and every kids
 * theme (the catalog's `kids` category and the older kids looks now filed
 * under books and pets).
 */
describe("it differs from every fashion and kids theme on the six axes (spec §3.1)", () => {
  const kitSiblings: TemplateDefinition[] = [
    FASHION_WARM, BURUM, ZAY, TIRAZ, HINDAM, RIWAQ, HIBR, SIBGHA, STREETWEAR, FASHION_LUXE, FASHION_BOLD, SIYYAN, MAWJA, SITARA, VELLA, SPORTS_LUXE, DUHA, HAFFA,
    KHUZAMA, KIDS_WARM, KIDS_LUXE, KIDS_BOLD, BAMBINO, DOODLE, HEKAYA, FARHA, HADAYA,
  ];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
  const all = [...kitSiblings, ...handWritten];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.align, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  /**
   * The main card as it draws: its style and the frame its photo gets. Every literal `card_style/photo_ratio` pair
   * is taken in fashion and kids, so `stage` resolves to what the card draws (`kit/snippets/product-card.ts`): the
   * overlay card its own 3:4, the plain card its own 4:5, and the framed, shelf and centred cards the site's product
   * stage (their own 4:5, 1:1 and 1:1 without one); `square` is 1:1 and `portrait` 3:4.
   */
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    const style = String(s.card_style ?? "plain");
    const own: Record<string, string> = { overlay: "3:4", plain: "4:5", framed: "4:5", shelf: "1:1", centered: "1:1" };
    const stage = ds(template).spacing.productStage?.ratio;
    const frame =
      s.photo_ratio === "square" ? "1:1"
      : s.photo_ratio === "portrait" ? "3:4"
      : style === "overlay" || style === "plain" ? own[style]
      : (stage ?? own[style]);
    return `${style}@${frame}`;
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
  const mine = ds(MAHD);

  it("covers every fashion and kids theme of the catalog", () => {
    const listed = new Set(all.map((t) => t.key));
    for (const key of ["fashion-warm", "streetwear", "sibgha", "zay", "tiraz", "sitara", "fashion-luxe", "fashion-bold", "jouri", "dafa", "mawja", "mihna", "noura", "vella", "sports-luxe"]) {
      expect(getCodeTemplate(key)?.category, key).toBe("fashion");
      expect(listed.has(key), key).toBe(true);
    }
    for (const key of ["bambino", "farha", "hadaya", "kids-bold"]) {
      expect(getCodeTemplate(key)?.category, key).toBe("kids");
      expect(listed.has(key), key).toBe(true);
    }
  });

  it("1. its header and footer pair (its footer is its own)", () => {
    expect(themeKitParts("mahd")).toEqual({ header: "minimal", footer: "pegs", hero: "split" });
    for (const other of kitSiblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("minimal+pegs");
      expect(theirs.footer, other.key).not.toBe("pegs");
    }
  });

  it("2. its hero composition", () => {
    for (const other of kitSiblings) expect(heroLook(other), other.key).not.toBe(heroLook(MAHD));
  });

  it("3. its main card and the frame it draws (shelf cards around a 4:5 stage: no fashion or kids theme draws that)", () => {
    expect(cardLook(MAHD)).toBe("shelf@4:5");
    for (const other of kitSiblings) expect(cardLook(other), other.key).not.toBe(cardLook(MAHD));
  });

  it("4. its type pairing (a heading and a body face no fashion or kids theme sets in those roles)", () => {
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
      expect(theirs, other.key).not.toContain("list");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(MAHD).map(local);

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
      const between = homeOf(MAHD).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Swaddles and muslins");
  });

  it("the main grid, the swaddle row and the library grid never show the same product", () => {
    const main = shownProducts(MAHD, byId("products"));
    const row = shownProducts(MAHD, byId("products-category-carousel"));
    const grid = shownProducts(MAHD, byId("products-grid"));
    expect(main).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(grid).toHaveLength(4);
    expect(new Set([...main, ...row, ...grid]).size).toBe(11);
    for (const title of row) expect(categoryOf(title), title).toBe("demo-swaddles");
    // The newest four: four different kinds.
    expect(new Set(main.map(categoryOf)).size).toBe(4);
    expect(main.map(slugOf).every(Boolean)).toBe(true);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(MAHD).map((section) => titleOf(MAHD, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has six categories of three products each, as many as the list's rows", () => {
    expect(DEMO.categories).toHaveLength(LIST_ROWS);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its twenty-nine photos once, all from its own folder (never Fashion warm's or Burum's)", () => {
    const config = MAHD.config();
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("hero")).image_tall as string,
      codeSettings(byId("list")).image as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(29);
    expect(new Set(photos).size).toBe(29);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the text legible: white on the heather, the heather and the muted on the page, the shelf and the stage, the ink everywhere", () => {
    const { primary, background, secondary, muted, foreground } = THEME.colors;
    expect(contrastRatio("#ffffff", primary)).toBeGreaterThanOrEqual(4.5);
    for (const surface of [background, secondary, STAGE_LINEN, "#ffffff"]) {
      expect(contrastRatio(primary, surface), surface).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(muted, surface), surface).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(foreground, surface), surface).toBeGreaterThanOrEqual(7);
    }
  });

  it("carries no offer, safety, material, age-range or certification claim, and every bound text in both languages", () => {
    const config = MAHD.config();
    const claims =
      /100\s*%|١٠٠|قطن|cotton|organic|عضوي|طبيعي|natural|hypoallergenic|حساسية|آمن|safe|certif|معتمد|شهادة|premium|فاخر|أصلي|original|guarantee|ضمان|limited|محدود|ينفد|نفاد|last chance|countdown|يدوي|handmade|حتى \d|حتى [٠-٩]|\d+\s*(?:months?|years?)|[٠-٩]+\s*(?:شهر|أشهر|سنة|سنوات)|0[–-]\d/i;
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

  it("keeps the theme's name out of every bound text (the Liquid checks forbid it in section code)", () => {
    // The photo URLs name the theme's folder (`kidswear-mahd`), never shown as text.
    const text = JSON.stringify({ ...CONTENT, photos: undefined });
    expect(text).not.toMatch(/م[ً-ْ]*ه[ً-ْ]*د/);
    expect(text).not.toMatch(/\bmahd\b/i);
  });
});
