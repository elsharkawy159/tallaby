/**
 * The product kit sections of the Liquid library (F-146f): every `select`
 * option draws its own class, an empty store draws nothing, product facts
 * come from the product only, and the card's new parts (sale chip, rating,
 * wishlist heart) hide cleanly. Drawn with the sample store, which has
 * orders, sale prices and ratings.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { collectCatalogQueries } from "../../../core/registry";
import { storeSectionRegistry } from "../../../render";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { getLibraryEntry, libraryEntryInstance } from "../library";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { productCardCss } from "../snippets/product-card";
import { productsFeature } from "./products-feature";
import { productsGrid, productsRail } from "./products-grid";
import { productsShowcase } from "./products-showcase";

const place = kitSections("t");
const IMG = "https://cdn.example.com/panel.jpg";

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, "bare"), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const LINKS: KitBlock[] = [
  { type: "link", settings: { label: "New in", url: "/products?sort=newest" } },
  { type: "link", settings: { label: "No link", url: "" } },
  { type: "link", settings: { label: "Best sellers", url: "/products?sort=popularity" } },
];
const GRID = { heading: "Fresh", button: "All", link: "/products" };
const PANEL = { heading: "Picks", eyebrow: "New", line: "Chosen pieces.", button: "Shop", link: "/products", image: IMG, image_alt: "A shelf" };

/** [section, setting, class prefix, settings and blocks that make every option visible] */
const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["products-grid", productsGrid, "layout", "pg--", GRID, []],
  ["products-grid", productsGrid, "align", "pg--align-", GRID, []],
  ["products-grid", productsGrid, "tone", "pg--tone-", GRID, []],
  ["products-grid", productsGrid, "links_style", "pg__links--", { ...GRID, links: "blocks" }, LINKS],
  ["products-grid", productsGrid, "card_style", "pc--", GRID, []],
  ["products-grid", productsGrid, "photo_ratio", "pc--r-", GRID, []],
  ["products-feature", productsFeature, "layout", "pf--", {}, []],
  ["products-feature", productsFeature, "tone", "pf--tone-", {}, []],
  ["products-showcase", productsShowcase, "panel", "ps--panel-", PANEL, []],
  ["products-showcase", productsShowcase, "panel_side", "ps--side-", PANEL, []],
  ["products-showcase", productsShowcase, "panel_width", "ps--w-", PANEL, []],
  ["products-showcase", productsShowcase, "list_style", "ps--", PANEL, []],
];

describe.each(SELECTS)("%s %s", (_name, make, id, prefix, settings, blocks) => {
  it.each(["ar", "en"] as const)("draws a class for every option in %s", (locale) => {
    for (const value of optionsOf(make(), id)) {
      const { html, cssIssues } = draw(make(), locale, { ...settings, [id]: value }, blocks);
      expect(html, `${id}=${value}`).toContain(`${prefix}${value}`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<h[23][^>]*>\s*<\/h[23]>/);
      expect(html).not.toMatch(/<a [^>]*href=""/);
    }
  });
});

const ALL: [string, () => KitSection][] = [
  ["products-grid", productsGrid],
  ["products-feature", productsFeature],
  ["products-showcase", productsShowcase],
];

describe.each(ALL)("%s", (_name, make) => {
  it("composes within the limits, with CSS the scoper accepts", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(make(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it.each(["ar", "en"] as const)("draws nothing at all on a store with no products, in %s", (locale) => {
    expect(draw(make(), locale, PANEL, [], true).html.trim()).toBe("");
  });

  it("uses logical properties only, and honours reduced motion", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    expect(css).not.toMatch(/text-transform|letter-spacing/);
    expect(css).toContain("prefers-reduced-motion");
  });

  it("uses the code actions only to sell, never a script", () => {
    const { html } = draw(make(), "en", { ...PANEL, wishlist: true });
    expect(html).toMatch(/data-tl-action="add-to-cart" data-tl-product="[\w-]+"/);
    expect(html).toMatch(/data-tl-action="wishlist" data-tl-product="[\w-]+"/);
    expect(html).not.toMatch(/ on[a-z]+=/i);
  });
});

describe("the product card", () => {
  it("ships every look, each one different", () => {
    const all = productCardCss();
    for (const style of ["plain", "framed", "overlay", "shelf", "centered"] as const) expect(all).toContain(productCardCss(style).slice(-80));
    expect(new Set((["plain", "framed", "overlay", "shelf", "centered"] as const).map((s) => productCardCss(s))).size).toBe(5);
  });

  it("draws the sale chip, the rating and the heart only when asked, from the product's own facts", () => {
    const off = draw(productsGrid(), "en", GRID).html;
    expect(off).not.toContain("pc__sale");
    expect(off).not.toContain("pc__rating");
    expect(off).not.toContain("pc__wish");
    const on = draw(productsGrid(), "en", { ...GRID, show_sale: true, show_rating: true, wishlist: true }).html;
    expect(on).toMatch(/<span class="pc__sale" dir="ltr">-\d+%<\/span>/);
    expect(on).toMatch(/<span class="pc__rating"><svg[^>]*>.*?<\/svg><span>4(\.\d+)?<\/span>/);
    expect(on).toMatch(/<button type="button" class="pc__wish" data-tl-action="wishlist" data-tl-product="[\w-]+" aria-label="Add to wishlist">/);
    // Sale chips only on products that have a compare-at price.
    expect((on.match(/pc__sale/g) ?? []).length).toBeLessThan((on.match(/pc__link/g) ?? []).length);
  });
});

describe("products-grid", () => {
  it("keeps the old call sites: cardStyle and the rail set defaults only", () => {
    const setting = (section: KitSection, id: string) => (section.schema.settings as { id: string; default?: unknown }[]).find((d) => d.id === id)?.default;
    expect(setting(productsGrid({ cardStyle: "shelf" }), "card_style")).toBe("shelf");
    expect(setting(productsGrid(), "card_style")).toBe("plain");
    expect(setting(productsRail(), "layout")).toBe("rail");
    expect(setting(productsRail(), "items")).toEqual({ source: "newest", limit: 8 });
    expect(productsGrid({ cardStyle: "framed" }).markup).toBe(productsGrid().markup);
    expect(productsRail().css).toBe(productsGrid().css);
    expect(draw(productsGrid(), "en", { ...GRID, columns: 6 }).html).toContain("pg--cols-6");
  });

  it("draws the link blocks that have a link, the first one marked, and View all under the list", () => {
    const { html } = draw(productsGrid(), "en", { ...GRID, links: "blocks", all_position: "foot" }, LINKS);
    expect(html.match(/class="pg__tab/g)).toHaveLength(2);
    expect(html).toContain('<a class="pg__tab pg__tab--first" href="/en/products?sort=newest" data-setting="link-1.label">New in</a>');
    expect(html).not.toContain("No link");
    expect(html).toContain('<a class="button pg__more" href="/en/products" data-setting="button">All</a>');
    expect(html).not.toContain("pg__all");
  });

  it("takes the heading and View all from the first category, and the links from the categories", () => {
    const { html } = draw(productsGrid(), "en", { ...GRID, title_from: "category", categories: { source: "all", limit: 1 }, items: { source: "category", category_index: 1, limit: 8 } });
    expect(html).toContain('<h2 class="pg__title">Shoes</h2>');
    expect(html).toMatch(/<a class="link pg__all" href="[^"]*category=c1" data-setting="button">All<\/a>/);
    const tabs = draw(productsGrid(), "en", { ...GRID, links: "categories", categories: { source: "top", limit: 3 } }).html;
    expect(tabs.match(/class="pg__tab/g)).toHaveLength(3);
  });
});

describe("products-feature", () => {
  it("draws one big product and four small ones, with its kicker", () => {
    const { html } = draw(productsFeature(), "en", { kicker: "Pick of the week", featured: { source: "best-sellers", limit: 1 }, items: { source: "best-sellers", limit: 4, offset: 1 } });
    expect(html).toContain('<p class="pf__kicker" data-setting="kicker">Pick of the week</p>');
    expect(html.match(/class="pf__lead"/g)).toHaveLength(1);
    expect(html.match(/class="pf__item"/g)).toHaveLength(4);
  });

  it("shows the small ones alone with no big product", () => {
    const { html } = draw(productsFeature(), "en", { featured: [] });
    expect(html).not.toContain("pf__lead");
    expect(html.match(/class="pf__item"/g)).toHaveLength(4);
  });

  it.each(["ar", "en"] as const)("sells one product on sale in the deal layout, with its own prices and a countdown (%s)", (locale) => {
    const { html } = draw(productsFeature(), locale, { layout: "deal", heading: "", eyebrow: "Deal", featured: { source: "discounted", limit: 1 }, ends_at: "2099-01-01T00:00:00Z", show_rating: true });
    expect(html).toMatch(/<h2 class="pf__name"><a href="[^"]+">[^<]+<\/a><\/h2>/);
    expect(html).toMatch(/<p class="pf__price">[^<]+<s>[^<]+<\/s><span class="pf__off" dir="ltr">-[\d٠-٩]+%<\/span><\/p>/);
    expect(html).toContain('data-countdown-ends="2099-01-01T00:00:00Z"');
    expect(html).toContain('<p class="pf__badge" data-setting="eyebrow">Deal</p>');
    expect(html).not.toContain("pf__item");
  });

  it("draws nothing in the deal layout without a product on sale, and no countdown without an end", () => {
    expect(draw(productsFeature(), "en", { layout: "deal", featured: [] }).html.trim()).toBe("");
    expect(draw(productsFeature(), "en", { layout: "deal", featured: { source: "discounted", limit: 1 } }).html).not.toContain("data-countdown-ends");
  });
});

describe("products-showcase", () => {
  it("draws the photo panel under a scrim, and leaves an empty panel out", () => {
    const photo = draw(productsShowcase(), "en", { ...PANEL, panel: "photo" }).html;
    expect(photo).toContain("ps__panel ps__panel--img");
    expect(photo).toContain(`src="${IMG}"`);
    const bare = draw(productsShowcase(), "en", { panel: "brand", heading: "", eyebrow: "", line: "", button: "" }).html;
    expect(bare).not.toContain("ps__panel");
    expect(bare).toContain("ps--solo");
    expect(productsShowcase().css).toMatch(/rgb\(10 8 6 \/ 0\.64\) 100%/);
  });

  it("draws slim rows with photo, name, price and the cart action, and the heading over them with no panel", () => {
    const { html } = draw(productsShowcase(), "en", { panel: "none", list_style: "rows", heading: "Rows", button: "All", link: "/products", items: { source: "all", limit: 6 } });
    expect(html.match(/class="ps__row"/g)).toHaveLength(6);
    expect(html).toContain('<h2 class="ps__title" data-setting="heading">Rows</h2>');
    expect(html).toMatch(/class="ps__add" href="[^"]+" data-tl-action="add-to-cart"/);
    expect(html).not.toContain("pc__link");
  });
});

describe("library entries of the products category", () => {
  it.each(["products-rail", "products-bento", "products-deal", "products-campaign", "products-boxed"])("%s draws its products on a store with orders and sales", (id) => {
    const entry = getLibraryEntry(id)!;
    const instance = libraryEntryInstance(entry, { id: "lib", defaultLocale: "en" });
    const { html } = drawCode(instance.componentTree![0]!.children[0]!.props as never, storeContext("en", "bare"));
    expect(html).toMatch(/pc__link|ps__row|pf__deal/);
    expect(html).not.toMatch(/EGP 1,?000|1000 جنيه/);
  });
});

describe("data products-grid asks for", () => {
  const kinds = (instance: ReturnType<typeof place>) =>
    Object.values(collectCatalogQueries([instance], storeSectionRegistry, { codeSections: true })).map((query) => query.kind);

  it("loads no categories for a placement that doesn't set them (theme home pages)", () => {
    expect(kinds(place("p", productsGrid(), GRID))).not.toContain("categories");
    expect(kinds(place("p", productsGrid(), { ...GRID, card_style: "framed" }))).toEqual(["products"]);
  });

  it("loads the categories for an entry whose links or heading come from them", () => {
    for (const id of ["products-category-tabs", "products-category-carousel"]) {
      const entry = getLibraryEntry(id)!;
      expect(kinds(libraryEntryInstance(entry, { id: "lib", defaultLocale: "en" })), id).toContain("categories");
    }
    expect(kinds(libraryEntryInstance(getLibraryEntry("products-grid")!, { id: "lib", defaultLocale: "en" }))).not.toContain("categories");
  });
});
