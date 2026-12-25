import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../../../messages/en.json";
import type { StoreQuery } from "@/components/store-page/store-products";
import type { ShopFacets, ShopFilters } from "@/lib/store-site/shop-filters.lib";
import type { StorefrontCategory } from "@/lib/storefront.server";

vi.mock("next-intl", async (importActual) => {
  const actual = await importActual<typeof import("next-intl")>();
  return { ...actual, useTranslations: (namespace: string) => actual.createTranslator({ locale: "en", messages: en, namespace } as never) };
});
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, scroll: _s, prefetch: _p, ...props }: { href: string; children: ReactNode; scroll?: boolean; prefetch?: boolean }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/products/product-list.server", () => ({ getProducts: vi.fn() }));
vi.mock("@/components/product-page/ProductCard", () => ({ default: () => null }));
vi.mock("@/components/products-list/ProductsSorting", () => ({ default: () => null }));

const { NO_SHOP_FILTERS, shopFormHref } = await import("@/lib/store-site/shop-filters.lib");
const { ShopFiltersButton, ShopFiltersPanel } = await import("./shop-filters");
const { ShopAppliedFilters } = await import("./shop-applied-filters");
const { ShopFilterForm } = await import("./shop-filters.client");
const { shopFilterView } = await import("@/lib/store-site/shop-filter-view.lib");

const B1 = "11111111-1111-4111-8111-111111111111";
const B2 = "22222222-2222-4222-8222-222222222222";
const EMPTY: ShopFacets = { colors: [], sizes: [], brands: [], price: null, rating3: 0, rating4: 0, sale: 0, stock: 0 };
const FULL: ShopFacets = {
  colors: [
    { key: "red", label: "Red", count: 3, hex: "#ef4444" },
    { key: "white", label: "White", count: 2, hex: "#ffffff" },
  ],
  sizes: [
    { key: "s", label: "S", count: 4 },
    { key: "m", label: "M", count: 1 },
  ],
  brands: [
    { key: B1, count: 5 },
    { key: B2, count: 2 },
  ],
  price: { min: 100, max: 900 },
  rating3: 4,
  rating4: 2,
  sale: 3,
  stock: 6,
};
const brands = [
  { id: B1, name: "Nour", nameAr: null },
  { id: B2, name: "Sahar", nameAr: null },
];
const category = (key: string, parentKey: string | null = null, childKeys: string[] = []) => ({ key, parentKey, childKeys, name: key.toUpperCase(), nameAr: null, productCount: 7 }) as unknown as StorefrontCategory;
const picks = (filters: Partial<ShopFilters>): ShopFilters => ({ ...NO_SHOP_FILTERS, ...filters });

const panel = (over: Partial<Parameters<typeof ShopFiltersPanel>[0]> = {}) =>
  renderToStaticMarkup(<ShopFiltersPanel query={{ page: 1 }} facets={FULL} categories={[]} brands={brands} basePath="/products" locale="en" layout="side" total={48} {...over} />);
const hidden = (html: string) => [...html.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)"/g)].map((m) => [m[1], m[2]]);
const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]!.replaceAll("&amp;", "&"));

describe("ShopFiltersPanel", () => {
  it("is a GET form that keeps the rest of the query and never the page", () => {
    const query: StoreQuery = { category: "k", all: true, search: "mug", sort: "newest", page: 3 };
    const html = panel({ query });
    expect(html).toMatch(/<form [^>]*method="get"/);
    expect(hidden(html)).toEqual([["category", "k"], ["view", "all"], ["search", "mug"], ["sort", "newest"]]);
    expect(html).not.toContain('name="page"');
    expect(html).toContain('type="submit"');
  });

  it("names every colour in text and ticks what is picked", () => {
    const html = panel({ query: { page: 1, brand: B1, filters: picks({ colors: ["white"] }) } });
    expect(html).toMatch(/>Red<\/bdi>/);
    expect(html).toMatch(/>White<\/bdi>/);
    expect(html).toMatch(/name="color"[^>]*checked=""[^>]*value="white"|checked=""[^>]*name="color"[^>]*value="white"/);
    expect(html.match(/checked=""/g)).toHaveLength(3); // white, the page's one brand, "Any rating"
  });

  it("leaves out empty groups, and counts of 0 nobody picked", () => {
    const html = panel({ facets: { ...EMPTY, colors: FULL.colors } });
    expect(html).toContain('name="color"');
    for (const name of ["size", "brand", "min", "rating", "sale", "stock"]) expect(html).not.toContain(`name="${name}"`);
  });

  it("keeps the picks when the list is empty, so they can be undone", () => {
    const filters = picks({ colors: ["red"], sizes: ["xl"], sale: true, max: 50, rating: 4 });
    const html = panel({ query: { page: 1, filters }, facets: { ...EMPTY, colors: [{ key: "red", label: "Red", count: 0, hex: null }] } });
    for (const name of ["color", "sale", "max", "rating"]) expect(html).toContain(`name="${name}"`);
    // No choice is offered for XL, but another change must not drop it.
    expect(hidden(html)).toEqual([["size", "xl"]]);
  });

  it("draws nothing when filters are off, can't be read or have nothing to offer", () => {
    expect(panel({ layout: "off" })).toBe("");
    expect(panel({ facets: null })).toBe("");
    expect(panel({ facets: EMPTY })).toBe("");
    expect(panel({ facets: null, layout: "top" })).toBe("");
  });

  it("shows more than 8 choices behind a details element, open when one of them is picked", () => {
    const sizes = Array.from({ length: 12 }, (_, i) => ({ key: String(30 + i), label: String(30 + i), count: 1 }));
    const more = (html: string) => html.match(/<details[^>]*group\/more[^>]*>/)?.[0];
    expect(panel({ facets: { ...EMPTY, sizes } })).toContain("Show 4 more");
    expect(more(panel({ facets: { ...EMPTY, sizes } }))).not.toContain("open");
    expect(more(panel({ facets: { ...EMPTY, sizes }, query: { page: 1, filters: picks({ sizes: ["40"] }) } }))).toContain('open=""');
  });

  it("lists categories as links in the column only, with what a move keeps", () => {
    const categories = [category("women", null, ["dresses", "shoes"]), category("dresses", "women"), category("shoes", "women"), category("men")];
    const query: StoreQuery = { category: "dresses", page: 2, sort: "newest", filters: picks({ colors: ["red"], sale: true }) };
    const html = panel({ query, categories });
    expect(hrefs(html)).toEqual(["/products?sale=1&sort=newest", "/products?category=women&view=all&sale=1&sort=newest", "/products?category=dresses&sale=1&sort=newest", "/products?category=shoes&sale=1&sort=newest"]);
    expect(html).toMatch(/category=dresses[^>]*aria-current="true"|aria-current="true"[^>]*category=dresses/);
    expect(hrefs(panel({ query, categories, layout: "top" }))).toEqual([]);
    // A main category opens on its own categories: nothing that would list its products instead.
    expect(hrefs(panel({ query: { page: 1, sort: "newest" }, categories }))).toContain("/products?category=women");
  });

  it("keeps the query its own address carries (a theme preview's edition) in links and in the form", () => {
    const query: StoreQuery = { page: 1, category: "men", filters: picks({ sale: true }) };
    const html = panel({ query, categories: [category("women"), category("men")], basePath: "/preview/x?edition=shoes" });
    expect(hrefs(html)).toEqual(["/preview/x?edition=shoes&sale=1", "/preview/x?edition=shoes&category=women&sale=1", "/preview/x?edition=shoes&category=men&sale=1"]);
    expect(hidden(html)).toEqual([["edition", "shoes"], ["category", "men"]]);
    expect(shopFormHref("/preview/x?edition=shoes", [["edition", "shoes"], ["category", "men"], ["min", "50"]])).toBe("/preview/x?edition=shoes&category=men&min=50");
    expect(shopFormHref("/preview/x?edition=shoes", [])).toBe("/preview/x?edition=shoes");
  });

  it("never lets a seller's colour text into the style attribute", () => {
    const html = panel({ facets: { ...EMPTY, colors: [{ key: "a", label: "A", count: 1, hex: "red;background:url(https://x.test)" }, { key: "b", label: "B", count: 1, hex: "#abc" }] } });
    expect(html).not.toContain("x.test");
    expect(html).toContain("background-color:#abc");
  });
});

describe("the phone's filters", () => {
  it("is a link to the panel in the page until scripts run", () => {
    const html = renderToStaticMarkup(<ShopFiltersButton query={{ page: 1, brand: B1, filters: picks({ sale: true }) }} facets={FULL} categories={[]} brands={brands} basePath="/products" locale="en" layout="side" total={48} fontClassName="f" />);
    expect(html).toContain('href="#shop-filters"');
    expect(html).toContain("Filters (2)");
    expect(panel()).toContain('id="shop-filters"');
  });

  it("applies on its button, which says how many products the page lists", () => {
    const view = shopFilterView({ page: 1 }, FULL, new Map(brands.map((b) => [b.id, b.name])))!;
    const html = renderToStaticMarkup(<ShopFilterForm view={view} basePath="/products" locale="en" currency="EGP" clearHref="/products" total={48} variant="sheet" />);
    expect(html).toMatch(/<button type="submit"[^>]*>Show 48 products<\/button>/);
    expect(html).not.toContain("Clear all");
  });
});

describe("ShopAppliedFilters", () => {
  const chips = (query: StoreQuery) =>
    renderToStaticMarkup(<ShopAppliedFilters query={query} basePath="/products" locale="en" labels={{ "color:navy": "Navy blue", "size:xl": "XL" }} brandNames={new Map(brands.map((b) => [b.id, b.name]))} />);

  it("links each filter to the list without that one, from page 1", () => {
    const html = chips({ category: "k", sort: "newest", page: 4, brand: B1, filters: picks({ min: 100, max: 500, colors: ["navy"], sizes: ["xl"], stock: true }) });
    const rest = (...without: string[]) => {
      const all = [["min", "100"], ["max", "500"], ["color", "navy"], ["size", "xl"], ["brand", B1], ["stock", "1"]];
      return `/products?${new URLSearchParams([["category", "k"], ...all.filter(([name]) => !without.includes(name!)), ["sort", "newest"]] as string[][])}`;
    };
    expect(hrefs(html)).toEqual([rest("min", "max"), rest("color"), rest("size"), rest("brand"), rest("stock"), "/products?category=k&sort=newest"]);
    for (const label of ["100 EGP to 500 EGP", "Navy blue", "Size XL", "Nour", "In stock"]) expect(html).toMatch(new RegExp(`>${label}</(bdi|span)>`));
    expect(html).toContain('aria-label="Remove filter: Navy blue"');
  });

  it("draws nothing without a filter", () => {
    expect(chips({ page: 1, category: "k", search: "mug" })).toBe("");
  });
});
