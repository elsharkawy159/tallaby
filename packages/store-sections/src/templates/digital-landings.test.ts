/**
 * The five digital-products landing themes built together (ROADMAP F-163):
 * Manhaj (a course), Hamish (an e-book), Molsaq (a design pack), Roznama (a
 * planner) and Sada (a sound library), and the kit's landing sections. Holds
 * the rules of references/landing-pages.md: the order of the page, the two
 * places that buy, sample proof labelled as such, no health claim. Not
 * released: `released: false` goes when their photos are uploaded.
 */
import { describe, expect, it } from "vitest";
import type { CodeNodeProps } from "../code/code-node";
import { drawCode, storeContext } from "../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../code/render-code.server";
import type { SectionInstance } from "../config/schema";
import { collectCatalogQueries } from "../core/registry";
import { normalizeShell } from "../elements/shell";
import { storeSectionRegistry } from "../render";
import { testLiquidTemplate } from "./_liquid.test-lib";
import { resolveDemoCatalog } from "./demo-catalog";
import { LANDING_CATEGORY } from "./editions/landing-templates";
import { HAMISH } from "./hamish";
import { composeSection, kitSections, type KitSection } from "./kit/compose";
import { homeOf, localOf } from "./kit/home.test-lib";
import { landingBuy } from "./kit/sections/landing-buy";
import { landingClosing } from "./kit/sections/landing-closing";
import { landingHero } from "./kit/sections/landing-hero";
import { landingReviews } from "./kit/sections/landing-reviews";
import { MANHAJ } from "./manhaj";
import { MOLSAQ } from "./molsaq";
import { OFFER_COPY } from "./no-discounts";
import { ROZNAMA } from "./roznama";
import { SADA } from "./sada";
import type { TemplateDefinition } from "./types";

const THEMES = [MANHAJ, HAMISH, MOLSAQ, ROZNAMA, SADA];
const props = (section: SectionInstance) => section.componentTree![0]!.children[0]!.props as CodeNodeProps;
const find = (theme: TemplateDefinition, id: string) => homeOf(theme).find((s) => localOf(theme.key)(s) === id)!;

/** A theme's section as HTML on its demo store, with every product changed by `patch`. */
function draw(theme: TemplateDefinition, id: string, patch: Record<string, unknown> = {}) {
  const section = find(theme, id);
  const ctx = storeContext("en", "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([section], storeSectionRegistry, { codeSections: true }), theme.demo, "en");
  for (const list of Object.values(ctx.catalog.products)) for (const product of list) Object.assign(product, patch);
  return renderCodeHtml(section.componentTree![0]!.children[0]!, ctx);
}

describe.each(THEMES.map((theme) => [theme.key, theme] as const))("%s", (_key, theme) => {
  testLiquidTemplate(theme, { released: false, landing: true, homeEssentials: ["hero", "buy"] });

  it("is a landing theme: hero first, the buy panel by the middle, the closing call then the newsletter last", () => {
    expect(theme.category).toBe(LANDING_CATEGORY);
    const ids = homeOf(theme).map(localOf(theme.key));
    expect(ids.length).toBeLessThanOrEqual(11);
    expect(ids[0]).toBe("hero");
    expect(ids.indexOf("buy")).toBeLessThanOrEqual(Math.floor(ids.length / 2));
    expect(ids.slice(-2)).toEqual(["closing", "newsletter"]);
    expect(ids).toContain("faq-home");
    expect(normalizeShell(find(theme, "buy").style?.shell)?.anchor).toBe("buy");
    expect(props(find(theme, "faq-home")).blocks.length).toBeGreaterThanOrEqual(5);
    // Three benefit cards, each with its photo.
    const cards = props(find(theme, ids.find((id) => id === "benefits" || id === "inside")!)).blocks;
    expect(cards).toHaveLength(3);
    for (const card of cards) expect(card.settings.image).toBeTruthy();
  });

  it("sends a product with options to its page, and never sells one that is sold out", () => {
    for (const id of ["hero", "buy"]) {
      const options = draw(theme, id, { hasOptions: true });
      expect(options).toContain("Choose options");
      expect(options).not.toContain("data-tl-action");
      const sold = draw(theme, id, { inStock: false });
      expect(sold).toContain("Not available now");
      expect(sold).not.toContain("data-tl-action");
    }
  });

  it("features one product, with whole prices and no rating", () => {
    const { products, categories } = theme.demo;
    expect(categories).toHaveLength(2);
    expect(products.filter((p) => p.isFeatured)).toEqual([products[0]]);
    for (const product of products) {
      expect(product.image).toContain(`/landing/${theme.key}/${product.slug}.webp`);
      expect(Number.isInteger(product.price)).toBe(true);
      expect(product.rating).toBeNull();
    }
  });

  it("carries no offer, delivery promise, refund or health claim", () => {
    const text = JSON.stringify(theme.config());
    expect(text).not.toMatch(/فورًا|خلال \d|ضمان|استرداد|مدى الحياة|instantly|lifetime|guarantee|refund|يعالج|cures?/i);
    for (const section of homeOf(theme)) {
      const { settings, blocks } = props(section);
      for (const value of [settings, ...blocks.map((b) => b.settings)].flatMap((s) => Object.values(s))) {
        expect(OFFER_COPY.test(JSON.stringify(value) ?? ""), JSON.stringify(value)).toBe(false);
      }
    }
  });
});

it("draws each hero and buy panel its own way", () => {
  expect(new Set(THEMES.map((theme) => props(find(theme, "hero")).settings.layout)).size).toBe(5);
  expect(new Set(THEMES.map((theme) => theme.config().designSystem.colors.primary)).size).toBe(5);
  expect(new Set(THEMES.map((theme) => theme.config().designSystem.typography.headingFont)).size).toBe(5);
});

describe("the landing sections", () => {
  const SECTIONS: [string, KitSection][] = [["hero", landingHero()], ["buy", landingBuy()], ["reviews", landingReviews()], ["closing", landingClosing()]];
  const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;

  it.each(SECTIONS)("%s: within the limits, scoped CSS, logical properties, no script", (_name, make) => {
    expect(Buffer.byteLength(composeSection(make), "utf8")).toBeLessThan(40 * 1024);
    expect(drawCode(kitSections("t")("x", make).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(make.css).not.toMatch(LOGICAL);
    expect(make.markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
  });

  it("labels every proof value as a sample, in both languages", () => {
    const proof = [
      landingHero().schema.settings!.find((s) => (s as { id: string }).id === "stars"),
      landingReviews().schema.settings!.find((s) => (s as { id: string }).id === "show"),
      ...(landingReviews().schema.blocks as { settings: unknown[] }[]).flatMap((b) => b.settings),
    ] as { label: { ar: string; en: string } }[];
    expect(proof).toHaveLength(4);
    for (const { label } of proof) {
      expect(label.ar).toMatch(/\(مثال\)$/);
      expect(label.en).toMatch(/\(sample\)$/);
    }
  });

  it("hides the reviews in one click, and with no review", () => {
    const place = kitSections("t");
    const review = { type: "review", settings: { text: { ar: "نص", en: "Text" }, by: { ar: "", en: "" } } };
    const html = (settings: Record<string, unknown>, blocks: { type: string; settings: Record<string, unknown> }[]) => renderCodeHtml(place("x", landingReviews(), settings, blocks).componentTree![0]!.children[0]!, storeContext("ar", "bare"));
    expect(html({}, [review])).toContain("<blockquote");
    expect(html({ show: false }, [review])).not.toContain("<section");
    expect(html({}, [])).not.toContain("<section");
  });
});
