/**
 * Idda (`idda`) as a Liquid theme on the kit: the Liquid template checks
 * (not registered yet: `released: false`), the home order of the quality bar,
 * the products grid rule, its motion level, its photos and its colours.
 * Runs standalone: it reads no registry (catalog, niches, packs).
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../../config/schema";
import { contrastRatio } from "../../core/palette";
import { designSystemToTokens } from "../../core/theme";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { codeSettings, homeOf, localOf, shownProducts, titleOf, walk } from "../kit/home.test-lib";
import { themeKitParts } from "../kit/theme";
import { OFFER_COPY } from "../no-discounts";
import { CONTENT, DEMO } from "./demo";
import { IDDA } from "./index";
import { THEME } from "./theme";

testLiquidTemplate(IDDA, { homeEssentials: ["hero", "collections", "products", "products-category-carousel", "showcase", "products-grid"] });

const local = localOf("idda");
const source = (section: SectionInstance) => String((section.componentTree![0]!.children[0]!.props as { source: string }).source);
const byId = (id: string) => homeOf(IDDA).find((section) => local(section) === id)!;
const PRODUCT_SECTIONS = ["products", "products-category-carousel", "products-grid"];

/** True when a section draws a photo: a kit section with an image set, or a library design with one. */
const hasPhoto = (section: SectionInstance) =>
  isLiquidSection(section) ? Boolean(codeSettings(section).image) : walk(section.componentTree).some((n) => n.type === "image" && n.props.src);

describe("idda is the tools and hardware niche's Liquid theme", () => {
  it("has its key, industry, motion level and kit parts", () => {
    expect(IDDA.key).toBe("idda");
    expect(IDDA.category).toBe("home");
    expect(IDDA.name).toEqual({ ar: "عِدّة", en: "Idda" });
    expect(themeKitParts("idda")).toEqual({ header: "minimal", footer: "line", hero: "editorial" });
  });

  it("builds its home as Liquid: header, footer and every kit section, the library designs between them", () => {
    const config = IDDA.config();
    expect(isLiquidSection(config.header!)).toBe(true);
    expect(isLiquidSection(config.footer!)).toBe(true);
    expect(homeOf(IDDA).map(local)).toEqual(["hero", "collections", "products", "story", "products-category-carousel", "showcase", "products-grid", "promises", "newsletter"]);
    expect(homeOf(IDDA).filter((section) => !isLiquidSection(section)).map(local)).toEqual(["products-category-carousel", "products-grid"]);
  });

  it("opens with the poster: the wide workbench photo framed, no phone crop, the trade's name as the heading", () => {
    const hero = codeSettings(byId("hero"));
    expect(hero.layout).toBe("poster");
    expect(hero.tone).toBe("page");
    expect(hero.image).toBe(CONTENT.photos!.hero!.wide);
    expect(hero.image_tall).toBeUndefined();
    expect(hero.heading).toEqual({ ar: "عدد وأدوات", en: "Tools and hardware" });
    expect(source(byId("hero"))).toContain("hr--poster");
  });

  it("hangs the categories four across with the names on the photos, and shows products on plain square cards", () => {
    const tiles = codeSettings(byId("collections"));
    expect([tiles.columns, tiles.label]).toEqual([4, "on"]);
    const products = codeSettings(byId("products"));
    expect([products.card_style, products.photo_ratio]).toEqual(["plain", "square"]);
  });

  it("shows no rating or other invented figure in its demo", () => {
    for (const product of DEMO.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe("the home follows the quality bar", () => {
  const sections = homeOf(IDDA);
  const ids = sections.map(local);

  it("has at most 9 sections: one hero first, the categories second, the newsletter last", () => {
    expect(ids.length).toBeLessThanOrEqual(9);
    expect(ids[0]).toBe("hero");
    expect(ids.filter((id) => id.startsWith("hero"))).toEqual(["hero"]);
    expect(ids[1]).toBe("collections");
    expect(ids.at(-1)).toBe("newsletter");
  });

  it("has a real products grid: the library grid, 4 across on a computer, 2 on a tablet and a phone", () => {
    const node = walk(byId("products-grid").componentTree).find((n) => n.type === "productList")!;
    expect(Number(node.props.limit)).toBeGreaterThanOrEqual(4);
    expect(node.style?.columns).toBe(4);
    expect(node.breakpointStyles?.tablet?.columns).toBe(2);
    expect(node.breakpointStyles?.mobile?.columns).toBe(2);
  });

  it("puts a section with a photo between any two product lists (the showcase's panel is the workbench photo)", () => {
    const at = ids.flatMap((id, i) => (PRODUCT_SECTIONS.includes(id) ? [i] : []));
    expect(at).toHaveLength(3);
    for (let n = 1; n < at.length; n++) expect(sections.slice(at[n - 1]! + 1, at[n]).some(hasPhoto), `${ids[at[n - 1]!]} then ${ids[at[n]!]}`).toBe(true);
    const showcase = codeSettings(byId("showcase"));
    expect([showcase.panel, showcase.list_style, showcase.actions]).toEqual(["photo", "rows", "hide"]);
    expect(showcase.image).toBe(CONTENT.photos!.banner);
  });

  it("the main grid and the library grid show four products each, none twice; the rail shares none with either", () => {
    const main = shownProducts(IDDA, byId("products"));
    const grid = shownProducts(IDDA, byId("products-grid"));
    const rail = shownProducts(IDDA, byId("products-category-carousel"));
    expect(main).toHaveLength(4);
    expect(grid).toHaveLength(4);
    expect(rail).toHaveLength(3);
    expect(grid.filter((title) => main.includes(title))).toEqual([]);
    expect(rail.filter((title) => main.includes(title) || grid.includes(title))).toEqual([]);
  });

  it("no two adjacent sections share a title", () => {
    const titles = sections.map((section) => titleOf(IDDA, section));
    for (let i = 1; i < titles.length; i++) if (titles[i] && titles[i - 1]) expect(titles[i], `${ids[i - 1]} then ${ids[i]}`).not.toBe(titles[i - 1]);
    expect(titles.filter(Boolean).length).toBeGreaterThanOrEqual(6);
  });
});

describe("motion level cinematic", () => {
  const motion = (id: string) => {
    const s = codeSettings(byId(id));
    return [s.motion_entrance, s.motion_scroll];
  };

  it("writes motion settings on every kit body section of the home", () => {
    expect(motion("hero")).toEqual(["none", "fade-exit"]);
    expect(motion("collections")[0]).toBe("reveal");
    expect(motion("story")).toEqual(["reveal", "parallax"]);
    for (const id of ["products", "showcase", "promises"]) expect(motion(id)[0], id).toBe("scale");
    expect(motion("newsletter")[0]).not.toBe("none");
    for (const section of homeOf(IDDA).filter(isLiquidSection)) expect(source(section), local(section)).toContain('data-tl-motion="2"');
  });

  it("never moves the header or the footer", () => {
    const config = IDDA.config();
    for (const chrome of [config.header!, config.footer!]) expect(source(chrome)).not.toContain("data-tl-motion");
  });
});

describe("photos and catalogue", () => {
  const photos = [
    ...DEMO.products.map((product) => product.image),
    ...DEMO.categories.map((category) => category.image!),
    CONTENT.photos!.hero!.wide!,
    CONTENT.photos!.story!,
    CONTENT.photos!.banner!,
    CONTENT.photos!.about!,
  ];

  it("uses 20 photos from the niche's library-media folder, none twice", () => {
    expect(photos).toHaveLength(20);
    expect(new Set(photos).size).toBe(20);
    for (const url of photos) expect(url).toMatch(/\/editions\/tools-hardware\/[a-z0-9-]+\.webp$/);
  });

  it("has four categories of three products each", () => {
    expect(DEMO.categories).toHaveLength(4);
    for (const category of DEMO.categories) expect(DEMO.products.filter((p) => p.categoryId === category.id), category.id).toHaveLength(3);
  });

  it("carries no offer or discount copy, and every content text in both languages", () => {
    const text = JSON.stringify(CONTENT);
    expect(OFFER_COPY.test(text)).toBe(false);
    for (const [, ar, en] of text.matchAll(/\{"ar":"([^"]*)","en":"([^"]*)"\}/g)) expect(!ar === !en, `${ar} / ${en}`).toBe(true);
  });
});

describe("colours", () => {
  const tokens = designSystemToTokens(IDDA.config().designSystem);

  it("the buttons' text on the brand colour passes 4.5:1", () => {
    expect(tokens["--sf-brand"]).toBe(THEME.colors.primary);
    expect(contrastRatio(tokens["--sf-brand-ink"]!, THEME.colors.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it("the safety yellow accent carries ink text at 4.5:1 or more, and is never the text colour on the page", () => {
    expect(contrastRatio(THEME.colors.foreground, THEME.colors.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(THEME.colors.accent, THEME.colors.background)).toBeLessThan(4.5);
    expect([THEME.colors.primary, THEME.colors.foreground, THEME.colors.muted]).not.toContain(THEME.colors.accent);
  });

  it("muted steel passes 4.5:1 on the concrete page and the plywood band", () => {
    for (const paper of [THEME.colors.background, THEME.colors.secondary]) expect(contrastRatio(THEME.colors.muted, paper)).toBeGreaterThanOrEqual(4.5);
  });
});
