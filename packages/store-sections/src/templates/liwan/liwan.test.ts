/**
 * Liwan (`liwan`, the third alternate template of the `menswear` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("liwan")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the arched
 * split hero on the brass panel, the two signatures (the season board and the
 * cut and cloth guide, both kept on apply), the refined motion level, the demo
 * catalogue and photos, and the six axes of spec §3.1 on which it differs from
 * every fashion theme (Zay, Tiraz and Hindam, the niche's primary and first
 * two alternates, included).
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
import { HIBR } from "../hibr";
import { HINDAM } from "../hindam";
import { JOURI } from "../jouri";
import { KHUZAMA } from "../khuzama";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MAHD } from "../mahd";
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
import { LIWAN } from "./index";
import { STAGE_SAND, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "seasons", "products-grid", "banner", "products-category-carousel", "cut-guide", "newsletter"];

// The season board and the cut guide are kept on apply: they list the store's own categories (list settings), so their
// links go to them.
testLiquidTemplate(LIWAN, { homeEssentials: ["hero", "collections", "products", "seasons", "products-grid", "products-category-carousel", "cut-guide"] });
testThemeHome(LIWAN, { home: HOME });

const local = localOf("liwan");
const byId = (id: string) => homeOf(LIWAN).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;
const en = (value: unknown) => (value as { en: string }).en;

describe("liwan is a menswear alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(LIWAN.key).toBe("liwan");
    expect(LIWAN.category).toBe("fashion");
    expect(LIWAN.name).toEqual({ ar: "ليوان", en: "Liwan" });
    expect(getCodeTemplate("liwan")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(LIWAN).map(local)).toEqual(HOME);
    expect(homeOf(LIWAN).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-grid", "products-category-carousel"]);
  });

  it("opens on the brass panel, the courtyard rail in a tall arch at the start", () => {
    expect(source(byId("hero"))).toContain("split");
    const hero = codeSettings(byId("hero"));
    expect(hero).toMatchObject({ media_side: "start", frame: "panel", tone: "brand", image_shape: "arch" });
    expect(hero.image).toContain("scene-hero");
    expect(hero.image_alt).toBeTruthy();
    expect(ds(LIWAN).typography).toMatchObject({ headingFont: "Harmattan", bodyFont: "Vazirmatn" });
  });

  it("lists the kinds in tall photos three across, and the newest whole in framed cards on the sand stage", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid", columns: 3, shape: "tall", head: "start" });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "framed", photo_ratio: "stage" });
    expect(ds(LIWAN).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "contain", background: STAGE_SAND });
  });

  it("has its first signature: the season board, four arched looks, each with its pieces and its category", () => {
    const board = byId("seasons");
    expect(source(board)).toContain('class="sn sn--{{ s.tone }}"');
    const s = codeSettings(board);
    expect(s).toMatchObject({ tone: "shelf", categories: { source: "all", limit: 4 } });
    expect(s.heading).toEqual(CONTENT.features!.title);
    expect([1, 2, 3, 4].map((n) => en(s[`look_${n}_title`]))).toEqual(["Friday", "Eid", "Summer", "Winter"]);
    [1, 2, 3, 4].forEach((n) => {
      expect(s[`look_${n}_image`], `look ${n}`).toContain(`scene-look-${n}`);
      expect((s[`look_${n}_pieces`] as { ar: string }).ar, `look ${n}`).toBeTruthy();
      expect((s[`look_${n}_alt`] as { ar: string }).ar, `look ${n}`).toBeTruthy();
    });
    expect(s.cta).toEqual({ ar: "تسوّق", en: "Shop" });
    // Each look links to the store's Nth category: Friday to the Egyptian cut, Eid to the Gulf cut, summer to the
    // kaftans, winter to the shawls and caps.
    expect(DEMO.categories.slice(0, 4).map((c) => c.name.en)).toEqual(["Egyptian-cut galabeyas", "Gulf-cut galabeyas", "Kaftans", "Shawls and caps"]);
  });

  it("has its second signature: the cut and cloth guide, three drawn cuts linked to their categories and three weaves", () => {
    const guide = byId("cut-guide");
    expect(source(guide)).toContain('class="cg2 cg2--{{ s.tone }}"');
    const s = codeSettings(guide);
    expect(s).toMatchObject({ categories: { source: "all", limit: 3 }, cut_1_shape: "egyptian", cut_2_shape: "gulf", cut_3_shape: "kaftan" });
    expect([1, 2, 3].map((n) => en(s[`cut_${n}_name`]))).toEqual(["Egyptian cut", "Gulf cut", "Kaftan"]);
    expect([1, 2, 3].map((n) => s[`fabric_${n}_weave`])).toEqual(["plain", "slub", "twill"]);
    expect([1, 2, 3].map((n) => en(s[`fabric_${n}_name`]))).toEqual(["Cotton", "Linen", "Wool"]);
    // Each cut links to the store's Nth category: the Egyptian cut, the Gulf cut, the kaftans.
    expect(DEMO.categories.slice(0, 3).map((c) => c.name.en)).toEqual(["Egyptian-cut galabeyas", "Gulf-cut galabeyas", "Kaftans"]);
  });

  it("sets the banner two-tone on the sand with the bench photo, and the sign-up between two hairlines", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "two-tone", tone: "shelf" });
    expect(codeSettings(byId("banner")).image).toContain("scene-banner");
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "stack", tone: "page", frame: "ruled", form: "newsletter" });
  });

  it("closes on its own lattice footer under the centred header", () => {
    expect(themeKitParts("liwan")).toMatchObject({ header: "centered" });
    expect(source(LIWAN.config().footer!)).toContain('class="ft ft--lattice"');
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of LIWAN.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the board's heading word by word, unmasks the photo sections", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("seasons")).toBe("words/");
    expect(motion("banner").split("/")[0]).toBe("reveal");
    expect(motion("cut-guide").split("/")[0]).not.toBe("none");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("never pins the signatures (sticky steps are the cinematic level's)", () => {
    expect(source(byId("seasons"))).not.toContain("data-sf-steps");
    expect(source(byId("cut-guide"))).not.toContain("data-sf-steps");
  });

  it("leaves the header and footer still", () => {
    const config = LIWAN.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every fashion theme of the catalog (Zay, the niche's
 * primary, and Tiraz and Hindam, its first two alternates, first) and the
 * fashion alternates of the waves in the repo, registered or not (Riwaq,
 * Burum, Duha, Haffa, Siyyan, Hibr, Khuzama, Mahd).
 */
describe("it differs from every fashion theme on the six axes (spec §3.1)", () => {
  const kitSiblings: TemplateDefinition[] = [
    ZAY, TIRAZ, HINDAM, SIBGHA, STREETWEAR, RIWAQ, SITARA, FASHION_LUXE, FASHION_BOLD, FASHION_WARM, SIYYAN, MAWJA, VELLA, SPORTS_LUXE,
    BURUM, DUHA, HAFFA, HIBR, KHUZAMA, MAHD,
  ];
  const handWritten: TemplateDefinition[] = [NOURA, DAFA, MIHNA, JOURI];
  const all = [...kitSiblings, ...handWritten];
  const heroLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template)[0]!);
    return [themeKitParts(template.key)!.hero, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.align, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  /**
   * The main card as it draws: its style, the frame its photo gets and how the photo sits in it. Every literal
   * `card_style/photo_ratio` pair, and every style and frame pair, is taken in fashion, so the axis is the frame as it
   * draws (`kit/snippets/product-card.ts`): `square` is 1:1 and `portrait` 3:4; with `stage` the overlay card draws its
   * own 3:4 and the plain card its own 4:5 (both crop), and the framed, shelf and centred cards draw the site's product
   * stage (their own 4:5, 1:1 and 1:1 without one) with its fit (the centred card's own fit is contain, the others'
   * cover).
   */
  const cardLook = (template: TemplateDefinition) => {
    const s = codeSettings(homeOf(template).find((section) => localOf(template.key)(section) === "products")!);
    const style = String(s.card_style ?? "plain");
    const ownFrame: Record<string, string> = { overlay: "3:4", plain: "4:5", framed: "4:5", shelf: "1:1", centered: "1:1" };
    const stage = ds(template).spacing.productStage;
    const usesStage = style === "framed" || style === "shelf" || style === "centered";
    const frame =
      s.photo_ratio === "square" ? "1:1"
      : s.photo_ratio === "portrait" ? "3:4"
      : usesStage ? (stage?.ratio ?? ownFrame[style])
      : ownFrame[style];
    const fit = usesStage ? (stage?.fit ?? (style === "centered" ? "contain" : "cover")) : "cover";
    return `${style}@${frame}/${fit}`;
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
  const mine = ds(LIWAN);

  it("covers every fashion theme of the catalog", () => {
    const listed = new Set(all.map((t) => t.key));
    for (const key of ["zay", "tiraz", "hindam", "sibgha", "streetwear", "riwaq", "sitara", "fashion-luxe", "fashion-bold", "fashion-warm", "jouri", "siyyan", "dafa", "mawja", "mihna", "noura", "vella", "sports-luxe", "burum", "duha", "haffa"]) {
      expect(getCodeTemplate(key)?.category, key).toBe("fashion");
      expect(listed.has(key), key).toBe(true);
    }
  });

  it("1. its header and footer pair (its footer is its own)", () => {
    expect(themeKitParts("liwan")).toEqual({ header: "centered", footer: "lattice", hero: "split" });
    for (const other of kitSiblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("centered+lattice");
      expect(theirs.footer, other.key).not.toBe("lattice");
    }
  });

  it("2. its hero composition (the arch on the brand panel at the start: no fashion theme draws that)", () => {
    for (const other of kitSiblings) expect(heroLook(other), other.key).not.toBe(heroLook(LIWAN));
  });

  it("3. its main card and the frame it draws (framed cards around a 3:4 stage, the garment whole: no fashion theme draws that)", () => {
    expect(cardLook(LIWAN)).toBe("framed@3:4/contain");
    for (const other of kitSiblings) expect(cardLook(other), other.key).not.toBe(cardLook(LIWAN));
  });

  it("4. its type pairing (and a heading face no fashion theme sets)", () => {
    for (const other of all) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(`${theirs.headingFont}+${theirs.bodyFont}`, other.key).not.toBe(`${mine.typography.headingFont}+${mine.typography.bodyFont}`);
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
      expect(theirs, other.key).not.toContain("seasons");
      expect(theirs, other.key).not.toContain("cut-guide");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(LIWAN).map(local);

  it("has at most nine sections, the hero first and the categories second", () => {
    expect(ids.length).toBeLessThanOrEqual(9);
    expect(ids.slice(0, 2)).toEqual(["hero", "collections"]);
  });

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
    const hasPhoto = (section: SectionInstance) => {
      if (!isLiquidSection(section)) return false;
      const s = codeSettings(section);
      return Boolean(s.image) || [1, 2, 3, 4].some((n) => Boolean(s[`look_${n}_image`]));
    };
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(LIWAN).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Shawls and caps");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(LIWAN, byId("products"));
    const grid = shownProducts(LIWAN, byId("products-grid"));
    const row = shownProducts(LIWAN, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(LIWAN).map((section) => titleOf(LIWAN, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(6);
  });
});

describe("the demo catalogue and photos", () => {
  it("has six categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(6);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its thirty-one photos once, all from its own folder (never Zay's, Tiraz's or Hindam's)", () => {
    const config = LIWAN.config();
    const board = codeSettings(byId("seasons"));
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      ...[1, 2, 3, 4].map((n) => board[`look_${n}_image`] as string),
      codeSettings(byId("banner")).image as string,
      codeSettings(config.pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string,
    ];
    expect(photos).toHaveLength(31);
    expect(new Set(photos).size).toBe(31);
    for (const url of photos) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the text legible: white on the brass, the brass, the ink and the muted on the page, the sand and the stage", () => {
    const { primary, background, secondary, foreground, muted } = THEME.colors;
    expect(contrastRatio("#ffffff", primary)).toBeGreaterThanOrEqual(4.5);
    for (const paper of [background, secondary, STAGE_SAND]) {
      for (const ink of [foreground, muted]) expect(contrastRatio(ink, paper), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const paper of [background, secondary]) expect(contrastRatio(primary, paper), `${primary} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    // The footer sets the page colour on the ink.
    expect(contrastRatio(background, foreground)).toBeGreaterThanOrEqual(7);
  });

  it("carries no offer, no origin, size or tailoring claim, nothing religious, and every bound text in both languages", () => {
    const config = LIWAN.config();
    const claims = /100\s*%|١٠٠|قطن مصري|egyptian cotton|italian|إيطالي|حرير|silk|جلد طبيعي|genuine|premium|فاخر|أصلي|original|guarantee|ضمان|خياطة|تعديل|alteration|tailor-made|made to measure|handmade|يدوي|مقاسات? حتى|xxl|\bs[–-]xl\b|سُنّة|سنة النبي|رمضان كريم|مبارك|blessed|halal|حلال/i;
    for (const section of [config.header!, config.footer!, ...config.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
      const props = section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: { settings: Record<string, unknown> }[] };
      for (const value of [...Object.values(props.settings), ...props.blocks.flatMap((block) => Object.values(block.settings))]) {
        if (typeof value !== "object" || value === null || !("ar" in value)) continue;
        const { ar, en: english } = value as { ar: string; en: string };
        expect(OFFER_COPY.test(`${ar} ${english}`), `${section.id}: ${ar} / ${english}`).toBe(false);
        expect(claims.test(`${ar} ${english}`), `${section.id}: ${ar} / ${english}`).toBe(false);
        expect(!ar === !english, `${section.id}: ${ar} / ${english}`).toBe(true);
      }
    }
    for (const product of DEMO.products) expect(claims.test(JSON.stringify(product)), product.slug).toBe(false);
  });

  it("keeps the theme's name out of every bound text (the Liquid checks forbid it in section code)", () => {
    const copy = JSON.stringify({ ...CONTENT, photos: undefined });
    expect(copy).not.toMatch(/ل[ً-ْ]*ي[ً-ْ]*و[ً-ْ]*ا[ً-ْ]*ن/);
    expect(copy).not.toMatch(/liwan/i);
  });
});
