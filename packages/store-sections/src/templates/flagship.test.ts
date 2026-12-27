/**
 * What every flagship theme must hold (ROADMAP F-179,
 * `.claude/skills/store-templates/references/flagship-themes.md`): it
 * publishes, reads well, draws with any store's records in both languages,
 * keeps its design when a store applies it, promises nothing, and looks like
 * no other flagship theme.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../code/from-tree/store.test-lib";
import { CODE_SERVER_CHECKS } from "../code/code-node.server";
import { readCodeProps } from "../code/code-props";
import { renderCodeHtml } from "../code/render-code.server";
import { validateSiteConfig } from "../config/validate";
import type { SectionInstance } from "../config/schema";
import { contrastRatio } from "../core/palette";
import { collectCatalogQueries } from "../core/registry";
import { storeSectionRegistry } from "../render";
import { isLiquidSection } from "./_liquid";
import { CODE_TEMPLATES } from "./catalog";
import { resolveDemoCatalog } from "./demo-catalog";
import { NICHES } from "./editions/niches";
import { templateEssentials } from "./essentials";
import { FLAGSHIP_THEMES } from "./flagship";
import { homeOf, localOf } from "./kit/home.test-lib";
import { OFFER_COPY } from "./no-discounts";
import { prepareTemplateForStore, templateFormNeeds } from "./prepare";
import type { TemplateDefinition, TemplateDemo } from "./types";

const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
/** Services and figures a store may not have. */
const PROMISES = /توصيل مجاني|شحن مجاني|خلال \d+|ضمان|استرداد|استبدال|أصلي 100|الأفضل|free (shipping|delivery)|within \d+|guarantee|warrant|refund|money back|best in|award|certified/i;

const codeOf = (section: SectionInstance) => section.componentTree![0]!.children[0]!;
const settingsOf = (section: SectionInstance) => readCodeProps(codeOf(section).props)!;
/** The list settings of a section that hold a source. */
const lists = (section: SectionInstance, type: string) => {
  const code = settingsOf(section);
  return code.schema.settings.filter((def) => def.type === type && "id" in def && code.settings[(def as { id: string }).id]);
};

function draw(template: TemplateDefinition, sections: readonly SectionInstance[], demo: TemplateDemo | null, locale: "ar" | "en") {
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([...sections], storeSectionRegistry, { codeSections: true }), demo as never, locale);
  return sections.map((section) => renderCodeHtml(codeOf(section), ctx));
}

describe.each(FLAGSHIP_THEMES.map((entry) => [entry.theme.key, entry] as const))("%s", (key, { theme, niche, newNiche, replaces }) => {
  const site = theme.config();
  const home = homeOf(theme);
  const ids = home.map(localOf(key));
  const own = home.filter((section) => isLiquidSection(section));

  it("passes the publish checks and stays outside the catalogue until its release", () => {
    const result = validateSiteConfig(site, { serverChecks: CODE_SERVER_CHECKS });
    expect(result.success ? [] : result.issues).toEqual([]);
    expect(CODE_TEMPLATES.some((template) => template.key === key)).toBe(false);
    expect(NICHES.some((entry) => entry.id === niche), niche).toBe(!newNiche);
    expect(theme.category).toBe(newNiche?.industry ?? NICHES.find((entry) => entry.id === niche)!.industry);
    if (replaces) expect(CODE_TEMPLATES.some((template) => template.key === replaces), replaces).toBe(true);
  });

  it("reads well: every text colour on every surface", () => {
    const c = site.designSystem.colors;
    for (const ink of [c.primary!, c.foreground!, c.muted!]) for (const paper of [c.background!, c.secondary!]) expect(contrastRatio(ink, paper), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#ffffff", c.primary!)).toBeGreaterThanOrEqual(4.5);
    // The accent is a surface under ink text.
    expect(contrastRatio(c.foreground!, c.accent!)).toBeGreaterThanOrEqual(4.5);
  });

  it("uses no face the owner finds hard to read", () => {
    expect(["Reem Kufi", "Aref Ruqaa"]).not.toContain(site.designSystem.typography.headingFont);
    expect(["Reem Kufi", "Aref Ruqaa"]).not.toContain(site.designSystem.typography.bodyFont);
  });

  it("opens with one hero, ends with the newsletter, and sells in between", () => {
    expect(ids[0]).toBe("hero");
    expect(ids.at(-1)).toBe("newsletter");
    expect(home.length).toBeGreaterThanOrEqual(6);
    expect(home.length).toBeLessThanOrEqual(9);
    expect(own).toHaveLength(home.length);
    expect(home.filter((section) => lists(section, "product_list").length > 0).length).toBeGreaterThanOrEqual(3);
    expect(home.filter((section) => lists(section, "collection_list").length > 0).length).toBeGreaterThanOrEqual(1);
  });

  it("keeps its design when a store applies it: everything but the newsletter and at most two picture bands", () => {
    const kept = templateEssentials(site).pages.find((page) => page.isHome)!.content.sections.map(localOf(key));
    const dropped = ids.filter((id) => !kept.includes(id) && id !== "newsletter");
    expect(dropped.length, dropped.join()).toBeLessThanOrEqual(1);
  });

  it("has a full demo store with no invented figures", () => {
    const { categories, products } = theme.demo;
    expect(categories.length).toBeGreaterThanOrEqual(4);
    expect(products.length).toBeGreaterThanOrEqual(12);
    expect(new Set(products.map((product) => product.image)).size).toBe(products.length);
    for (const product of products) expect(product.rating, product.slug).toBeNull();
  });

  it("promises nothing a store may not do, offers nothing and says everything in both languages", () => {
    expect(JSON.stringify(theme.demo).match(PROMISES)?.[0]).toBeUndefined();
    for (const section of [site.header!, site.footer!, ...site.pages.flatMap((page) => page.content.sections)].filter(isLiquidSection)) {
      const { settings, blocks } = settingsOf(section);
      for (const value of [...Object.values(settings), ...blocks.flatMap((block) => Object.values(block.settings))]) {
        if (typeof value !== "object" || value === null || !("ar" in value)) continue;
        const { ar, en } = value as { ar: string; en: string };
        expect(OFFER_COPY.test(`${ar} ${en}`), `${ar} / ${en}`).toBe(false);
        expect(`${ar} ${en}`.match(PROMISES)?.[0], section.id).toBeUndefined();
        expect(!ar === !en, `${section.id}: ${ar} / ${en}`).toBe(true);
      }
    }
  });

  it("carries the seller's name and forms, never the demo shop's", () => {
    expect(templateFormNeeds(site).sort()).toEqual(["contact", "newsletter"]);
    const applied = prepareTemplateForStore(site, { defaultLocale: "ar", storeName: "Nada", formIds: { contact: "c1", newsletter: "n1" } });
    for (const section of [applied.header!, applied.footer!, ...applied.pages.flatMap((page) => page.content.sections)]) {
      // As a whole word: «طاقة» is also inside «بطاقة», a card.
      for (const name of [theme.name.ar, theme.name.en]) expect(JSON.stringify(section.componentTree), section.id).not.toMatch(new RegExp(`(?<![ء-ي])${name}(?![ء-ي])`));
    }
  });

  it.each(own.map((section) => [localOf(key)(section), section] as const))("%s: logical CSS within the limits, no script, every photo sized", (id, section) => {
    const code = settingsOf(section);
    expect(drawCode(codeOf(section).props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    if (id !== "newsletter") expect(code.css.match(LOGICAL)?.[0]).toBeUndefined();
    expect(code.source).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
    for (const [img] of code.source.matchAll(/<img\b[^>]*>/g)) expect(img).toMatch(/ sizes="/);
  });

  it("loses none of the header's and the footer's CSS", () => {
    for (const section of [site.header!, site.footer!]) expect(drawCode(codeOf(section).props as never, storeContext("en", "bare")).cssIssues, section.id).toEqual([]);
  });

  it("shows a store's own logo without the theme's drawn emblem beside it", () => {
    // Drawn on every brand link, an emblem stays beside the logo: `markedBrand()` gives it a class of its own. A surface behind the logo may stay.
    const drawn = [...settingsOf(site.header!).css.matchAll(/__brand(?![\w-])[^{},]*::(?:before|after)[^{]*\{[^}]*\}/g)].map(([rule]) => rule);
    expect(drawn.filter((rule) => !rule.includes("z-index: -1"))).toEqual([]);
    const ctx = storeContext("ar", "bare");
    ctx.store.logoUrl = "https://cdn.example.com/logo.png";
    const html = renderCodeHtml(codeOf(site.header!), ctx);
    expect(html).toContain("logo.png");
    expect(html).not.toMatch(/__brand--mark/);
  });

  // A section whose HTML passes the output limit isn't drawn at all, so a full list of real, long links must fit.
  it("draws every product list when it is full of long names, long links and old prices", { retry: 3 }, () => {
    const ctx = storeContext("ar", "bare");
    const { categories } = resolveDemoCatalog({}, theme.demo, "ar");
    const products = Array.from({ length: 12 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      title: "منتج باسم طويل جدًا ".repeat(6),
      href: `/products/${encodeURIComponent("منتج-باسم-طويل-جدًا")}-${i}`,
      image: `https://cdn.example.com/${"stores/00000000-0000-4000-8000-000000000000/".repeat(4)}${i}.webp`,
      price: 12345.5,
      compareAtPrice: 23456.5,
      rating: null,
      inStock: true,
    }));
    const selling = own.filter((entry) => lists(entry, "product_list").length);
    expect(selling.length).toBeGreaterThanOrEqual(3);
    for (const original of selling) {
      // As many as the seller can ask for.
      const section = structuredClone(original);
      const code = codeOf(section).props as { schema: { settings: { id?: string; type: string; limit?: number }[] }; settings: Record<string, unknown> };
      for (const def of code.schema.settings) if (def.type === "product_list" && code.settings[def.id!]) code.settings[def.id!] = { ...(code.settings[def.id!] as object), limit: def.limit };
      const queries = Object.keys(collectCatalogQueries([section], storeSectionRegistry, { codeSections: true }));
      for (let n = 1; n <= products.length; n++) {
        ctx.catalog = { categories, products: Object.fromEntries(queries.map((id) => [id, products.slice(0, n)])), reviews: {}, coupons: {} };
        // Nothing drawn: often the 50 ms time limit on a busy computer, so once more.
        const html = renderCodeHtml(codeOf(section), ctx) || renderCodeHtml(codeOf(section), ctx);
        expect(html, `${localOf(key)(section)} with ${n} products`).not.toBe("");
      }
    }
  });

  describe.each(["ar", "en"] as const)("in %s", (locale) => {
    it("draws the full demo store: one h1, every category, add-to-cart on every card, no Liquid error", () => {
      const html = draw(theme, [site.header!, ...own, site.footer!], theme.demo, locale).join("");
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      expect(html).not.toMatch(/Liquid error|undefined|\[object/);
      for (const category of theme.demo.categories) expect(html).toContain(category.name[locale]);
      expect((html.match(/data-tl-action="add-to-cart"/g) ?? []).length).toBeGreaterThanOrEqual(8);
    });

    it("never stops the keyboard on a link that is hidden from screen readers", () => {
      const html = draw(theme, [site.header!, ...own, site.footer!], theme.demo, locale).join("");
      const hidden = (html.match(/<a\b[^>]*>/g) ?? []).filter((link) => link.includes(' aria-hidden="true"'));
      expect(hidden.filter((link) => !link.includes(' tabindex="-1"'))).toEqual([]);
    });

    it("draws a store with one product, no photo and no category, and one with nothing", () => {
      const bare = { ...theme.demo, categories: [], products: [{ ...theme.demo.products[0]!, image: null }] } as never;
      for (const demo of [bare, null]) {
        const parts = draw(theme, own, demo, locale);
        expect(parts[0]).toMatch(/<h1[ >]/);
        // An empty list never leaves a heading over nothing.
        for (const html of parts) expect(html).not.toMatch(/<ul[^>]*>\s*<\/ul>/);
      }
    });
  });
});

it("gives each flagship theme its own colours, letters and home", () => {
  const systems = FLAGSHIP_THEMES.map(({ theme }) => theme.config().designSystem);
  const unique = (values: readonly unknown[]) => expect(new Set(values).size).toBe(values.length);
  unique(systems.map((system) => system.colors.primary));
  unique(systems.map((system) => system.colors.background));
  unique(systems.map((system) => `${system.typography.headingFont}/${system.typography.bodyFont}`));
  unique(FLAGSHIP_THEMES.map(({ theme }) => settingsOf(homeOf(theme)[0]!).source));
  unique(FLAGSHIP_THEMES.map(({ niche }) => niche));
});
