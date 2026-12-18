/**
 * Sinnara (`sinnara`, an alternate template of the `crochet-embroidery`
 * niche) as a Liquid theme on the kit: the Liquid template checks (written as
 * registered: the catalogue checks, `getCodeTemplate("sinnara")` included,
 * fail until the lead adds it to the catalog), the home order of the quality
 * bar, the hoop hero, the stitch board signature, the refined motion level,
 * the demo catalogue and photos, and the six axes of spec §3.1 on which it
 * differs from every handmade and books theme of the catalog (Tawla, the
 * niche's primary, and Khayt included) and Buqja, the handmade-gifts alternate
 * of the same wave.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { BUQJA } from "../buqja";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { CODE_TEMPLATES, getCodeTemplate } from "../catalog";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import { testThemeHome } from "../theme-home.test-lib";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, PHOTO_FOLDER } from "./demo";
import { SINNARA } from "./index";
import { YARN_DEFAULTS } from "./sections/stitch-board";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "products", "board", "products-category-carousel", "story", "products-grid", "newsletter"];

// The stitch board is kept on apply: it lists the store's own categories (a list setting), so its links go to them.
testLiquidTemplate(SINNARA, { homeEssentials: ["hero", "collections", "products", "board", "products-category-carousel", "products-grid"] });
testThemeHome(SINNARA, { home: HOME });

const local = localOf("sinnara");
const byId = (id: string) => homeOf(SINNARA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

/**
 * No promised service (custom work, lead times, wrapping, delivery terms), no
 * "handmade by us" or "original" claim (template-copywriter §3–4), no dialect
 * from the owner's list, and never the theme's own name in its copy.
 */
const CLAIMS =
  /خلال|أيام|يوم عمل|حسب الطلب|تفصيل|نصنع|صنع يدوي|يدويًا|بأيدينا|تغليف|هدية مغلفة|مضمون|ضمان|أصلي|فاخر|100\s*%|١٠٠|عشان|إزاي|مفيش|اللي|made to order|custom[- ]made|custom orders?|within|days?\b|handmade by|gift[- ]?wrap|guarantee|original|premium|luxur|صنّارة|صنارة/i;

describe("sinnara is a crochet and embroidery alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(SINNARA.key).toBe("sinnara");
    expect(SINNARA.category).toBe("handmade");
    expect(SINNARA.name).toEqual({ ar: "صنّارة", en: "Sinnara" });
    expect(getCodeTemplate("sinnara")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit and bespoke sections", () => {
    expect(homeOf(SINNARA).map(local)).toEqual(HOME);
    expect(homeOf(SINNARA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on the hoop hero: the photo in a wooden hoop with a clasp and a running stitch, the hoop at the end", () => {
    const hero = byId("hero");
    expect(source(hero)).toContain("hr hr--hoop");
    expect(source(hero)).toContain('class="hp__clasp" aria-hidden="true"');
    expect(codeSettings(hero)).toMatchObject({ media_side: "end", tone: "page", stitch: true, link: "/products?sort=newest" });
    expect(codeSettings(hero).image).toContain("scene-hero");
    expect(codeSettings(hero).image_tall).toBeUndefined();
    expect(codeSettings(hero).image_alt).toBeTruthy();
    expect(ds(SINNARA).typography).toMatchObject({ headingFont: "Alexandria", bodyFont: "Cairo" });
  });

  it("shows the eight kinds in rings, and the newest on framed cards on the 3:4 white stage", () => {
    expect(codeSettings(byId("collections"))).toMatchObject({ layout: "grid-rail", columns: 4, shape: "ring", label: "below", align: "center", categories: { source: "all", limit: 8 } });
    expect(DEMO.categories).toHaveLength(8);
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "framed", photo_ratio: "stage", links: "categories" });
    expect(ds(SINNARA).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "contain", background: STAGE_PAPER });
  });

  it("has its signature: the stitch board on the soft band, eight named yarns, the basket photo and the store's first three categories", () => {
    const board = byId("board");
    expect(source(board)).toContain('class="sb sb--media-');
    const s = codeSettings(board);
    expect(s).toMatchObject({ section_tone: "alt", media_side: "start", link: "/contact", pieces: { source: "all", limit: 3 } });
    expect(s.heading).toEqual(CONTENT.custom!["board-title"]);
    expect(s.note).toEqual(CONTENT.custom!["board-note"]);
    expect(s.image).toContain("scene-board");
    YARN_DEFAULTS.forEach(([ar, en, color], i) => {
      expect(s[`yarn_${i + 1}_name`], `${i + 1}`).toEqual({ ar, en });
      expect(s[`yarn_${i + 1}_color`], `${i + 1}`).toBe(color);
    });
    // The links are bags, toys and blankets: the store's first three categories.
    expect(DEMO.categories.slice(0, 3).map((c) => c.name.en)).toEqual(["Crochet bags", "Crochet toys", "Crochet blankets"]);
  });

  it("sets the story as two-tone on the brand colour and the sign-up beside a photo on a soft card", () => {
    expect(codeSettings(byId("story"))).toMatchObject({ layout: "two-tone", tone: "brand", link: "/about" });
    const nl = codeSettings(byId("newsletter"));
    expect(nl).toMatchObject({ layout: "photo", tone: "shelf", frame: "card", form: "newsletter" });
    expect(nl.image).toContain("scene-newsletter");
    expect((nl.image_alt as { ar: string }).ar).toBeTruthy();
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of SINNARA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the board's heading word by word, drifts only the photo breaks", () => {
    expect(motion("hero")).toBe("none/");
    expect(motion("board")).toBe("words/parallax");
    expect(motion("story")).toBe("reveal/parallax");
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("never pins anything, and the hoop never drifts", () => {
    for (const section of homeOf(SINNARA).filter(isLiquidSection)) expect(source(section)).not.toContain("data-sf-steps");
    expect(codeSettings(byId("hero")).motion_scroll).toBeUndefined();
  });

  it("leaves the header and footer still", () => {
    const config = SINNARA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every theme of the handmade and books industries in
 * the catalog (Tawla, the niche's primary, Khayt and the hand-written Yasmin
 * among them), read from the catalog so a theme added later is covered too.
 */
describe("it differs from every handmade and books theme on the six axes (spec §3.1)", () => {
  // Buqja (the handmade-gifts alternate, built in the same wave) is named until it is registered; then the catalog lists it once.
  const siblings = [...CODE_TEMPLATES.filter((t) => (t.category === "handmade" || t.category === "books") && t.key !== "sinnara" && t.key !== BUQJA.key), BUQJA];
  const heroOf = (template: TemplateDefinition) => homeOf(template)[0]!;
  const settingsOf = (section: SectionInstance | undefined): Record<string, unknown> => (section && isLiquidSection(section) ? codeSettings(section) : {});
  const heroLook = (template: TemplateDefinition) => {
    const s = settingsOf(heroOf(template));
    return [themeKitParts(template.key)?.hero ?? template.key, s.layout, s.style, s.media, s.tone, s.frame, s.image_shape, s.height, s.align, s.media_side].map((v) => String(v ?? "")).join(":");
  };
  const cardLook = (template: TemplateDefinition) => {
    const s = settingsOf(homeOf(template).find((section) => localOf(template.key)(section) === "products"));
    return [s.card_style ?? template.key, s.photo_ratio ?? ""].join("/");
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
  const mine = ds(SINNARA);

  it("covers every handmade and books theme, the niche's primary first among them", () => {
    const keys = siblings.map((t) => t.key);
    for (const key of ["tawla", "khayt", "fokhar", "gifts-warm", "gifts-luxe", "yasmin", "alwan", "doodle", "hekaya", "kids-luxe", "buqja"]) expect(keys, key).toContain(key);
  });

  it("1. its header and footer pair", () => {
    expect(themeKitParts("sinnara")).toMatchObject({ header: "minimal", footer: "columns" });
    for (const other of siblings) {
      const theirs = themeKitParts(other.key);
      if (theirs) expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("minimal+columns");
    }
  });

  it("2. its hero composition (and a hero no other theme has)", () => {
    expect(themeKitParts("sinnara")?.hero).toBe("hoop");
    for (const other of siblings) {
      expect(heroLook(other), other.key).not.toBe(heroLook(SINNARA));
      expect(themeKitParts(other.key)?.hero, other.key).not.toBe("hoop");
    }
    for (const other of CODE_TEMPLATES.filter((t) => t.key !== "sinnara")) expect(themeKitParts(other.key)?.hero, other.key).not.toBe("hoop");
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(SINNARA));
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
      expect(theirs, other.key).not.toContain("board");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(SINNARA).map(local);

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
      const between = homeOf(SINNARA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("points the category row at the store's 4th category at most, so a store with four categories still fills it", () => {
    const row = walk(byId("products-category-carousel").componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
    expect(Number(row!.props.categoryIndex)).toBeLessThanOrEqual(4);
    expect(DEMO.categories[Number(row!.props.categoryIndex) - 1]!.name.en).toBe("Embroidered hoops");
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(SINNARA, byId("products"));
    const grid = shownProducts(SINNARA, byId("products-grid"));
    const row = shownProducts(SINNARA, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(SINNARA).map((section) => titleOf(SINNARA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has eight categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(8);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its generated photos once on the home, all from its own folder (never Tawla's)", () => {
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      codeSettings(byId("hero")).image as string,
      codeSettings(byId("board")).image as string,
      codeSettings(byId("story")).image as string,
      codeSettings(byId("newsletter")).image as string,
    ];
    expect(photos).toHaveLength(24 + 8 + 4);
    expect(new Set(photos).size).toBe(photos.length);
    const about = codeSettings(SINNARA.config().pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string;
    expect(photos).not.toContain(about);
    for (const url of [...photos, about]) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps the text legible: white on the olive, the olive, the ink and the muted text on the page and the rose band", () => {
    expect(contrastRatio("#ffffff", THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
    for (const surface of [THEME.colors.background, THEME.colors.secondary]) {
      expect(contrastRatio(THEME.colors.primary, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(THEME.colors.foreground, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(THEME.colors.muted, surface)).toBeGreaterThanOrEqual(4.5);
    }
    // The accent is for marks only (the hoop's wood): it is never text, so it need not pass.
    expect(contrastRatio(THEME.colors.accent, THEME.colors.background)).toBeLessThan(4.5);
  });

  it("carries no offer and no claim, and every bound text in both languages", () => {
    const config = SINNARA.config();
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
