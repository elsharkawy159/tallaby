/**
 * Wamda (`wamda`, an alternate template of the `chargers-cables` niche) as a
 * Liquid theme on the kit: the Liquid template checks (written as registered:
 * the catalogue checks, `getCodeTemplate("wamda")` included, fail until the
 * lead adds it to the catalog), the home order of the quality bar, the inline
 * type hero, the connector board signature, the socket footer, the refined
 * motion level, the demo catalogue and photos, and the six axes of spec §3.1
 * on which it differs from every electronics and mobile-accessories theme
 * (Kabl, the niche's primary, included) and from Ishara, the mobiles
 * alternate of the same wave.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { ARENA } from "../arena";
import { CODE_TEMPLATES, getCodeTemplate } from "../catalog";
import { ELECTRONICS_LUXE } from "../electronics-luxe";
import { GHILAF } from "../ghilaf";
import { ISHARA } from "../ishara";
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
import { CONTENT, DEMO, PHOTO_FOLDER } from "./demo";
import { WAMDA } from "./index";
import { STAGE_PAPER, THEME } from "./theme";

const HOME = ["hero", "collections", "connectors", "products", "banner", "products-category-carousel", "story", "products-grid", "newsletter"];

// The connector board is kept on apply: it reads the store's own categories (a list setting), so its tiles link to them.
testLiquidTemplate(WAMDA, { homeEssentials: ["hero", "collections", "connectors", "products", "products-category-carousel", "products-grid"] });
testThemeHome(WAMDA, { home: HOME });

const local = localOf("wamda");
const byId = (id: string) => homeOf(WAMDA).find((section) => local(section) === id)!;
const isProducts = (id: string) => id === "products" || id.startsWith("products-");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const ds = (template: TemplateDefinition) => template.config().designSystem;

/**
 * No invented spec or trust claim (template-copywriter §3–4): no wattage or
 * speed, no standard or certification, no warranty, no "original", no "best".
 */
const CLAIMS =
  /\d+\s*(w\b|وات|واط|mah|مللي)|سريع|أصلي|ضمان|مضمون|معتمد|شهادة|آمن|حماية|فاخر|الأفضل|أفضل|الأقوى|100\s*%|١٠٠|\bfast\b|quick|original|genuine|certified|warranty|guarantee|\bsafe\b|protection|premium|luxur|\bbest\b|mfi/i;

describe("wamda is a chargers-cables alternate, a Liquid theme", () => {
  it("keeps its key, industry and name, and is in the catalog", () => {
    expect(WAMDA.key).toBe("wamda");
    expect(WAMDA.category).toBe("mobile-accessories");
    expect(WAMDA.name).toEqual({ ar: "ومضة", en: "Wamda" });
    expect(getCodeTemplate("wamda")).toBeDefined();
  });

  it("builds its home as Liquid, the two library designs between the kit sections", () => {
    expect(homeOf(WAMDA).map(local)).toEqual(HOME);
    expect(homeOf(WAMDA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens on type: a three-part heading with two capsule photos of cable ends inside it", () => {
    const hero = codeSettings(byId("hero"));
    expect(source(byId("hero"))).toContain("hr--inline");
    expect(hero).toMatchObject({ layout: "inline", tone: "page", link: "/products" });
    expect(hero.heading).toEqual(CONTENT.hero!.title);
    expect(hero.heading_mid).toEqual(CONTENT.custom!["hero-mid"]);
    expect(hero.heading_end).toEqual(CONTENT.custom!["hero-end"]);
    expect(hero.image).toContain("scene-hero-wide");
    expect(hero.image_2).toContain("scene-hero-cap-2");
    // The hero title stays short (EDITION_LIMITS): all three parts together, six words at most.
    for (const locale of ["ar", "en"] as const) {
      const words = [hero.heading, hero.heading_mid, hero.heading_end].map((part) => (part as Record<string, string>)[locale]).join(" ").split(/\s+/);
      expect(words.length, locale).toBeLessThanOrEqual(6);
    }
    expect(ds(WAMDA).typography).toMatchObject({ headingFont: "Readex Pro", bodyFont: "Almarai" });
  });

  it("lists the kinds as a lead tile beside ruled rows, and the newest on grey shelf cards with a 3:4 white stage", () => {
    expect(source(byId("collections"))).toContain("cl--{{ s.style }}");
    expect(codeSettings(byId("collections"))).toMatchObject({ style: "rows", lead: "tile", columns: 1, show_count: true, categories: { source: "all", limit: 6 } });
    expect(codeSettings(byId("products"))).toMatchObject({ card_style: "shelf", photo_ratio: "portrait" });
    expect(ds(WAMDA).spacing.productStage).toMatchObject({ ratio: "3:4", fit: "contain", background: STAGE_PAPER });
  });

  it("has its signature: the connector board on the graphite band, five port faces and four devices", () => {
    const board = byId("connectors");
    expect(source(board)).toContain('class="cn cn--{{ s.tone }}"');
    const s = codeSettings(board);
    expect(s).toMatchObject({ tone: "ink", categories: { source: "all", limit: 24 } });
    expect(s.heading).toEqual(CONTENT.custom!["connectors-title"]);
    expect([1, 2, 3, 4, 5].map((n) => s[`kind_${n}`])).toEqual(["usb-c", "lightning", "micro-usb", "usb-a", "wireless"]);
    expect([1, 2, 3, 4, 5].map((n) => (s[`label_${n}`] as { en: string }).en)).toEqual(["USB-C", "Lightning", "Micro-USB", "USB-A", "Wireless"]);
    for (const n of [1, 2, 3, 4, 5]) expect((s[`line_${n}`] as { ar: string }).ar, `line ${n}`).toBeTruthy();
    expect([1, 2, 3, 4].map((n) => (s[`device_${n}_label`] as { en: string }).en)).toEqual(["Phone", "Tablet", "Laptop", "Car"]);
    // The demo shows both ways a tile goes: «لاسلكي» / "Wireless" and «سيارة» / "Car" name a category, USB-C searches.
    const names = DEMO.categories.map((c) => c.name);
    expect(names.some((n) => n.ar.includes("لاسلكي") && n.en.includes("Wireless"))).toBe(true);
    expect(names.some((n) => n.ar.includes("سيارة") && n.en.includes("Car"))).toBe(true);
    expect(names.some((n) => n.en.includes("USB-C"))).toBe(false);
  });

  it("closes on its own socket footer, with the bar header over the page", () => {
    expect(themeKitParts("wamda")).toEqual({ header: "bar", footer: "port", hero: "editorial" });
    expect(source(WAMDA.config().footer!)).toContain('class="ft__strip"');
  });

  it("sets the banner two-tone, the story split on the soft band and the sign-up on a rounded card", () => {
    expect(codeSettings(byId("banner"))).toMatchObject({ layout: "two-tone", media_side: "end" });
    expect(codeSettings(byId("story"))).toMatchObject({ layout: "split", ratio: "landscape", tone: "shelf", button_style: "link" });
    expect(codeSettings(byId("newsletter"))).toMatchObject({ layout: "split", tone: "shelf", frame: "card", form: "newsletter" });
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of WAMDA.demo.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the refined motion level", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance ?? "", s.motion_scroll ?? ""].join("/");
  };

  it("keeps the hero on screen at load, rises the board's heading word by word, drifts only the banner", () => {
    expect(motion("hero")).toMatch(/^none\//);
    expect(motion("connectors")).toBe("words/");
    expect(motion("banner")).toBe("reveal/parallax");
    expect(motion("story")).toMatch(/^reveal\/(none)?$/);
    expect(motion("products")).toBe("blur/");
    expect(motion("newsletter").split("/")[0]).not.toBe("none");
  });

  it("leaves the header and footer still", () => {
    const config = WAMDA.config();
    for (const chrome of [config.header!, config.footer!]) expect(codeSettings(chrome).motion_entrance).toBeUndefined();
  });
});

/**
 * Spec §3.1. Siblings: every theme of the electronics and mobile-accessories
 * industries in the catalog (Kabl, the niche's primary, first), and Ishara,
 * the mobiles alternate of this wave (in the repo before it is registered).
 */
describe("it differs from every electronics and mobile-accessories theme on the six axes (spec §3.1)", () => {
  const industry: TemplateDefinition[] = [KABL, VOLT, WASLA, TECHHUB, ARENA, ELECTRONICS_LUXE, SAA, SHASHA, ZAKI];
  const wave: TemplateDefinition[] = [ISHARA, GHILAF];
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
  const mine = ds(WAMDA);

  it("covers every electronics and mobile-accessories theme of the catalog", () => {
    const listed = new Set(siblings.map((t) => t.key));
    for (const t of industry) expect(getCodeTemplate(t.key)?.category, t.key).toMatch(/^(electronics|mobile-accessories)$/);
    const inCatalog = CODE_TEMPLATES.filter((t) => /^(electronics|mobile-accessories)$/.test(t.category) && t.key !== "wamda").map((t) => t.key);
    expect(inCatalog.filter((key) => !listed.has(key))).toEqual([]);
  });

  it("1. its header and footer pair (a footer no other theme has)", () => {
    for (const other of siblings) {
      const theirs = themeKitParts(other.key)!;
      expect(`${theirs.header}+${theirs.footer}`, other.key).not.toBe("bar+port");
      expect(theirs.footer, other.key).not.toBe("port");
    }
  });

  it("2. its hero composition (no sibling opens on the editorial hero in its inline layout)", () => {
    for (const other of siblings) {
      expect(heroLook(other), other.key).not.toBe(heroLook(WAMDA));
      // Ghilaf opens on the editorial hero too, in its `poster` layout: a different composition.
      const s = codeSettings(homeOf(other)[0]!);
      expect(themeKitParts(other.key)!.hero === "editorial" && s.layout === "inline", other.key).toBe(false);
    }
  });

  it("3. its main card and photo ratio", () => {
    for (const other of siblings) expect(cardLook(other), other.key).not.toBe(cardLook(WAMDA));
  });

  it("4. its type pairing (and a heading face no sibling sets)", () => {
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
      expect(theirs, other.key).not.toContain("connectors");
    }
  });
});

describe("the home follows the quality bar", () => {
  const ids = homeOf(WAMDA).map(local);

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
    const hasPhoto = (section: SectionInstance) =>
      isLiquidSection(section) && Object.entries(codeSettings(section)).some(([key, value]) => /(^|_)image$/.test(key) && typeof value === "string" && value.length > 0);
    for (let k = 1; k < at.length; k++) {
      const between = homeOf(WAMDA).slice(at[k - 1]! + 1, at[k]);
      expect(between.some(hasPhoto), `${ids[at[k - 1]!]} … ${ids[at[k]!]}`).toBe(true);
    }
  });

  it("the main grid, the library grid and the category row never show the same product", () => {
    const main = shownProducts(WAMDA, byId("products"));
    const grid = shownProducts(WAMDA, byId("products-grid"));
    const row = shownProducts(WAMDA, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(row).toHaveLength(3);
    expect(new Set([...main, ...grid, ...row]).size).toBe(11);
  });

  it("no two adjacent sections share a title", () => {
    const titles = homeOf(WAMDA).map((section) => titleOf(WAMDA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe("the demo catalogue and photos", () => {
  it("has six categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(6);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id).length, category.id).toBe(3);
  });

  it("uses each of its generated photos once on the home, all from its own folder (never Kabl's)", () => {
    const hero = codeSettings(byId("hero"));
    const photos = [
      ...DEMO.products.map((p) => p.image),
      ...DEMO.categories.map((c) => c.image),
      hero.image as string,
      hero.image_2 as string,
      codeSettings(byId("banner")).image as string,
      codeSettings(byId("story")).image as string,
    ];
    expect(photos).toHaveLength(18 + 6 + 2 + 2);
    expect(new Set(photos).size).toBe(photos.length);
    const about = codeSettings(WAMDA.config().pages.find((page) => page.slug === "about")!.content.sections[0]!).image as string;
    expect(photos).not.toContain(about);
    for (const url of [...photos, about]) expect(url).toMatch(new RegExp(`/library-media/editions/${PHOTO_FOLDER}/[a-z0-9-]+\\.webp$`));
  });

  it("keeps every text legible: copper buttons, the page, the shelf cards, the stage and the graphite bands", () => {
    const c = THEME.colors;
    expect(contrastRatio("#ffffff", c.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.primary, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.primary, c.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.foreground, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.foreground, c.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.muted, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.muted, c.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.muted, STAGE_PAPER)).toBeGreaterThanOrEqual(4.5);
    // The board and the footer: page-coloured words on the graphite, the amber lines as graphics (3:1).
    expect(contrastRatio(c.background, c.foreground)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.accent, c.foreground)).toBeGreaterThanOrEqual(4.5);
  });

  it("carries no offer and no spec or trust claim, and every bound text in both languages", () => {
    const config = WAMDA.config();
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

  it("never writes the theme's name into its copy", () => {
    expect(JSON.stringify(CONTENT)).not.toContain("ومضة");
    expect(JSON.stringify(DEMO.products)).not.toContain("ومضة");
    expect(JSON.stringify(DEMO.categories)).not.toContain("ومضة");
  });
});
