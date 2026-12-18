/**
 * Razaz (`razaz`, the second alternate template of the `perfumes` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("razaz")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the split
 * hero on the peach shelf, the mood-picker signature (kept on apply) and the
 * size guide, the refined motion level, the demo catalogue and photos, and
 * the six axes of spec §3.1 on which it differs from every beauty and health
 * theme (Shaza, the niche's primary, and Anbar, its first alternate, included).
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
import { KHUSLA } from "../khusla";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { MIRAH } from "../mirah";
import { NADA } from "../nada";
import { OFFER_COPY } from "../no-discounts";
import { PERFUMES_BOLD } from "../perfumes-bold";
import { PURE } from "../pure";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { WARD } from "../ward";
import { CONTENT, DEMO, MOODS, PHOTO_FOLDER, SIZES } from "./demo";
import { MOOD_COLOURS } from "./home";
import { RAZAZ } from "./index";
import { MOOD_COUNT } from "./sections/mood-picker";
import { SIZE_COUNT } from "./sections/size-guide";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "sizes", "products-category-carousel", "banner", "products-grid", "newsletter"];

// The mood picker (placed as `collections`) is kept on apply: it lists the store's own categories (a list setting), so
// its moods link to them. The size guide is a photo section, dropped on apply with the banner.
testLiquidTemplate(RAZAZ, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "products-grid"] });
testThemeHome(RAZAZ, { home: HOME });

const local = localOf("razaz");
const byId = (id: string) => homeOf(RAZAZ).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

describe("razaz is a perfumes alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(RAZAZ.key).toBe("razaz");
    expect(RAZAZ.category).toBe("beauty");
    expect(RAZAZ.name).toEqual({ ar: "رذاذ", en: "Razaz" });
    expect(getCodeTemplate("razaz")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(RAZAZ).map(local)).toEqual(HOME);
    expect(homeOf(RAZAZ).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the bottle on a stage at the start, edge to edge on the peach shelf, a badge over the title", () => {
    const hero = byId("hero");
    expect(source(hero)).toContain("hr--split");
    const s = codeSettings(hero);
    expect(s).toMatchObject({ media_side: "start", frame: "bleed", tone: "shelf", image_shape: "stage", accent_shape: true, eyebrow_style: "badge", link: "/products" });
    expect(s.image).toContain("scene-hero-tall");
    expect(s.image_alt).toBeTruthy();
    expect(s.eyebrow).toEqual(CONTENT.hero!.eyebrow);
    expect(ds(RAZAZ).typography).toMatchObject({ headingFont: "Baloo Bhaijaan 2", bodyFont: "Readex Pro" });
  });

  it("has its signature second: the mood picker, the store's first four categories as tinted moods with their notes", () => {
    const moods = byId("collections");
    expect(source(moods)).toContain('class="mp"');
    const s = codeSettings(moods);
    expect(s).toMatchObject({ moods: { source: "all", limit: MOOD_COUNT }, link: "/products" });
    expect(s.heading).toEqual(CONTENT.categories!.title);
    for (let n = 1; n <= MOOD_COUNT; n++) {
      expect(s[`mood_${n}_name`], `mood ${n}`).toEqual(MOODS[n - 1]!.name);
      expect(s[`mood_${n}_note`], `mood ${n}`).toEqual(MOODS[n - 1]!.note);
      expect(s[`mood_${n}_color`], `mood ${n}`).toBe(MOOD_COLOURS[n - 1]);
    }
    expect(DEMO.categories.map((c) => c.name.en)).toEqual(["Fresh scents", "Sweet scents", "Floral scents", "Musk scents"]);
  });

  it("is kept when a store applies it: the mood picker reads a list of the store's own categories", () => {
    const schema = (byId("collections").componentTree![0]!.children[0]!.props as { schema: { settings: { id?: string; type?: string }[] } }).schema;
    expect(schema.settings.find((def) => def.id === "moods")?.type).toBe("collection_list");
  });

  it("shows the newest on rounded framed cards, white packshots whole on the 3:4 stage", () => {
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "framed", photo_ratio: "portrait" });
    expect(ds(RAZAZ).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "contain", background: STAGE_PAPER });
    expect(ds(RAZAZ).spacing.borderRadius).toBe(18);
  });

  it("has the size guide: travel, everyday and gift, each with its own photo on a riser", () => {
    const sizes = byId("sizes");
    expect(source(sizes)).toContain("sg__riser");
    const s = codeSettings(sizes);
    for (let n = 1; n <= SIZE_COUNT; n++) {
      expect(s[`size_${n}_title`]).toEqual(SIZES[n - 1]!.title);
      expect(s[`size_${n}_image`]).toContain(`scene-size-${n}`);
    }
    expect((s.size_1_title as { en: string }).en).toBe("Travel");
    expect((s.size_3_title as { en: string }).en).toBe("Gifts");
  });

  it("sets the gift banner two-tone on the brand colour and the sign-up beside its form on a tinted card", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "two-tone", tone: "brand", media_side: "end" });
    expect(codeSettings(byId("banner")).image).toContain("scene-banner");
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "split", tone: "tint", frame: "card", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of RAZAZ.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the moods' heading word by word, drifts only the gift photo", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("collections")).toBe("words/");
    expect(motion("products")).toBe("blur/");
    expect(motion("sizes")).toBe("reveal/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("never pins a section (sticky steps are the cinematic level's)", () => {
    for (const id of ["collections", "sizes"]) expect(source(byId(id))).not.toContain("data-sf-steps");
  });

  it("leaves the header and footer still", () => {
    const config = RAZAZ.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/** CIE76 colour distance between two hex colours (sRGB, D65). */
function deltaE(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    const xyz = [(r * 0.4124 + g * 0.3576 + bl * 0.1805) / 0.95047, r * 0.2126 + g * 0.7152 + bl * 0.0722, (r * 0.0193 + g * 0.1192 + bl * 0.9505) / 1.08883];
    const f = xyz.map((t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)) as [number, number, number];
    return [116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])];
  };
  const [x, y] = [lab(a), lab(b)];
  return Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!);
}

/**
 * Spec §3.1. Siblings: every theme of the beauty and health industries in the
 * catalog (Shaza, the niche's primary, and Anbar, its first alternate,
 * included), and this wave's others (Ghasool, Khusla, Mirah).
 */
describe("it differs from every beauty and health theme on the six axes (spec §3.1)", () => {
  const siblings: TemplateDefinition[] = [PERFUMES_BOLD, ANBAR, PURE, GHASOOL, BOTANICA, KHUSLA, BEAUTY_BOLD, MIRAH, BARBER, BEAUTY_LUXE, NADA, WARD];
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
  const mine = ds(RAZAZ);

  it("covers every beauty and health theme of the catalog", () => {
    const listed = new Set(siblings.map((t) => t.key));
    for (const key of ["perfumes-bold", "anbar", "pure", "ghasool", "botanica", "khusla", "beauty-bold", "mirah", "barber", "beauty-luxe", "nada", "ward"]) {
      expect(getCodeTemplate(key)?.category, key).toMatch(/^(beauty|health)$/);
      expect(listed.has(key), key).toBe(true);
    }
  });

  it("1. its header and footer pair (its own riser footer)", () => {
    expect(themeKitParts("razaz")).toMatchObject({ header: "bar", footer: "riser" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("bar+riser");
      expect(theirs.footer, other.key).not.toBe("riser");
    }
  });

  it("2. its hero composition", () => {
    for (const other of siblings) expect(heroLook(other), other.key).not.toBe(heroLook(RAZAZ));
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(RAZAZ));
  });

  it("4. its type pairing (and a heading face no beauty or health theme sets)", () => {
    for (const other of siblings) {
      const theirs = ds(other).typography;
      expect(theirs.headingFont, other.key).not.toBe(mine.typography.headingFont);
      expect(`${theirs.headingFont}+${theirs.bodyFont}`, other.key).not.toBe(`${mine.typography.headingFont}+${mine.typography.bodyFont}`);
    }
  });

  it("5. its palette family: the primary's hue at least 30° from every other or ΔE ≥ 20 from it, and its own page colour", () => {
    for (const other of siblings) {
      const theirs = ds(other).colors;
      const gap = hueGap(hue(theirs.primary!.toLowerCase()), hue(mine.colors.primary!));
      const distance = deltaE(theirs.primary!.toLowerCase(), mine.colors.primary!);
      expect(gap >= 30 || distance >= 20, `${other.key}: ${gap.toFixed(0)}°, ΔE ${distance.toFixed(1)}`).toBe(true);
      expect(theirs.background?.toLowerCase(), other.key).not.toBe(mine.colors.background);
    }
  });

  it("6. its home rhythm: order and kinds of sections, and a size guide only it has", () => {
    for (const other of siblings) {
      const theirs = homeOf(other).map(localOf(other.key));
      expect(theirs.join(" "), other.key).not.toBe(HOME.join(" "));
      expect(theirs, other.key).not.toContain("sizes");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(RAZAZ).map(local);

  it("has a real products grid: the library grid, 4 across on a computer, 2 on a phone", () => {
    const node = walk(byId("products-grid").componentTree).find((n) => n.type === "productList")!;
    expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
    expect(node.style?.columns).toBe(4);
    expect(node.breakpointStyles?.mobile?.columns).toBe(2);
  });

  it("puts a section with photos between every two product sections", () => {
    const at = ids.flatMap((id, i) => (isProducts(id) ? [i] : []));
    expect(at).toHaveLength(3);
    const hasPhoto = (section: SectionInstance) =>
      isLiquidSection(section) && Object.entries(codeSettings(section)).some(([key, value]) => /(^|_)image$/.test(key) && typeof value === "string" && value.length > 0);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(RAZAZ).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Musk scents");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(RAZAZ, byId("products"));
    const grid = shownProducts(RAZAZ, byId("products-grid"));
    const row = shownProducts(RAZAZ, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(RAZAZ).map((section) => titleOf(RAZAZ, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue, copy and photos", () => {
  it("has four moods of three products each", () => {
    expect(DEMO.categories).toHaveLength(MOOD_COUNT);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its twenty-two planned photos once, all from its own folder (never Shaza's or Anbar's)", () => {
    const sizes = codeSettings(byId("sizes"));
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      ...Array.from({ length: SIZE_COUNT }, (_, i) => sizes[`size_${i + 1}_image`] as string),
      codeSettings(byId("banner")).image as string,
    ];
    const about = codeSettings(RAZAZ.config().pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string;
    expect([...photos, about]).toHaveLength(22);
    expect(new Set([...photos, about]).size).toBe(22);
    for (const url of [...photos, about]) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps every text legible: white on the orchid, the orchid, ink and muted on the page, the shelf and the stage", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const paper of [THEME.colors.background, THEME.colors.secondary, STAGE_PAPER]) {
      for (const ink of [THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]) expect(contrastRatio(ink, paper), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    }
    // A mood tile's text sits on at most 46% of its colour over the page (its hover); the ink stays legible there.
    for (const colour of MOOD_COLOURS) {
      const mix = (c: string, p: string, w: number) =>
        `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * w + parseInt(p.slice(i, i + 2), 16) * (1 - w)).toString(16).padStart(2, "0")).join("")}`;
      const tile = mix(colour, THEME.colors.background, 0.46);
      expect(contrastRatio(THEME.colors.foreground, tile), colour).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(THEME.colors.primary, "#ffffff"), colour).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the hero title within six words in both languages", () => {
    for (const locale of ["ar", "en"] as const) expect(CONTENT.hero!.title![locale].split(/\s+/).length).toBeLessThanOrEqual(6);
  });

  it("carries no offer, no brand and no claim about how a scent lasts, carries or acts, and every bound text in both languages", () => {
    const config = RAZAZ.config();
    const claims =
      /يدوم|ثبات|فوّاح|فواح|ساعات|hours|long[- ]?lasting|lasts|sillage|projection|أصلي|original|authentic|inspired|مستوحى|dupe|تقليد|100\s*%|١٠٠|guarantee|ضمان|فاخر|premium|علاج|يعالج|heal|treat|بشرة|skin|جسمك|your body/i;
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
    expect(claims.test(JSON.stringify(CONTENT))).toBe(false);
  });
});
