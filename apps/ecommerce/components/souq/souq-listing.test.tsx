import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { parseSouqQuery } from "@workspace/lib/souq";
import type { SouqFacets } from "@workspace/lib/souq/server";
import en from "../../messages/en.json";

vi.mock("next-intl", async (importActual) => {
  const actual = await importActual<typeof import("next-intl")>();
  return {
    ...actual,
    useTranslations: (namespace: string) => actual.createTranslator({ locale: "en", messages: en, namespace } as never),
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const { SouqListing } = await import("./souq-listing");

const facets: SouqFacets = {
  categories: [],
  stores: [{ subdomain: "ward", name: "Ward", count: 30 }],
  priceRange: { min: 10, max: 90 },
  onSaleCount: 3,
  inStockCount: 30,
  rating4Count: 0,
  rating3Count: 0,
};

const render = (
  raw: Record<string, string>,
  extra: { hideOnSaleFilter?: boolean; scopeName?: string; facets?: SouqFacets } = {},
) =>
  renderToStaticMarkup(
    <SouqListing
      query={parseSouqQuery(raw)}
      listing={{ items: [], total: 30, page: 2, pageCount: 2 }}
      facets={extra.facets ?? facets}
      basePath="/c/shoes"
      locale="en"
      hideOnSaleFilter={extra.hideOnSaleFilter}
      scopeName={extra.scopeName}
    />,
  );

describe("SouqListing", () => {
  it("past the last page shows the empty state and links back to the real pages", () => {
    const html = render({ page: "9" });
    expect(html).toContain(en.souq.listing.emptyTitle);
    expect(html).toContain('href="/en/c/shoes"');
    expect(html).toContain('aria-current="page"');
    // Paging alone is not a filter, so no "clear filters" link.
    expect(html).not.toContain(en.souq.listing.clearFilters);
  });

  it("offers to clear real filters", () => {
    expect(render({ stock: "1" })).toContain(en.souq.listing.clearFilters);
  });

  it("hides the on-sale filter on the deals page", () => {
    expect(render({})).toContain('name="sale"');
    expect(render({}, { hideOnSaleFilter: true })).not.toContain('name="sale"');
  });

  it("shows each applied filter as a removable chip that keeps the others, plus clear all", () => {
    const html = render({ store: "ward", stock: "1", sort: "newest", page: "2" });
    expect(html).toContain('aria-label="Remove filter: Ward"');
    expect(html).toContain('href="/en/c/shoes?stock=1&amp;sort=newest"');
    expect(html).toContain(`aria-label="Remove filter: ${en.souq.filters.inStock}"`);
    expect(html).toContain('href="/en/c/shoes?store=ward&amp;sort=newest"');
    // Clear all keeps the sort.
    expect(html).toContain('href="/en/c/shoes?sort=newest"');
    expect(html).toContain("Filter (2)");
  });

  it("no chips without filters", () => {
    expect(render({ sort: "newest" })).not.toContain("Remove filter");
  });

  it("filtered and empty: says so and offers to clear", () => {
    expect(render({ stock: "1", page: "9" })).toContain(en.souq.listing.emptyFilteredTitle);
  });

  it("result header names the category in a <bdi>", () => {
    expect(render({}, { scopeName: "أحذية" })).toMatch(/30 products in <bdi[^>]*>أحذية<\/bdi>/);
    expect(render({})).toContain("30 products");
  });

  it("result header is the <h2> above the card <h3>s (heading order)", () => {
    expect(render({})).toMatch(/<h2[^>]*>30 products<\/h2>/);
  });

  it("phone bar opens the filter and sort sheets; the filter sheet's button shows the count", () => {
    const html = render({ sort: "price_asc" });
    expect(html).toContain('aria-controls="souq-filters"');
    expect(html).toContain('aria-controls="souq-sort"');
    expect(html).toContain("Show 30 products");
    // The sort sheet: plain links, the current one marked.
    expect(html).toMatch(/<a href="\/en\/c\/shoes\?sort=price_asc" aria-current="true"/);
    expect(html).toContain('href="/en/c/shoes?sort=top_rated"');
  });

  it("quick price ranges are links that replace the price on page 1", () => {
    const html = render({ stock: "1", page: "2" }, { facets: { ...facets, priceRange: { min: 45, max: 12500 } } });
    expect(html).toContain('href="/en/c/shoes?max=200&amp;stock=1"');
    expect(html).toContain('href="/en/c/shoes?min=2500&amp;stock=1"');
    expect(html).toContain("EGP 200 – 500");
  });

  it("store search box only for more than 8 stores; a checked store stays visible", () => {
    const many: SouqFacets = {
      ...facets,
      stores: Array.from({ length: 9 }, (_, i) => ({ subdomain: `shop${i}`, name: `S${i}`, count: 1 })),
    };
    expect(render({})).not.toContain(en.souq.filters.storeSearch);
    const html = render({ store: "shop8" }, { facets: many });
    expect(html).toContain(`placeholder="${en.souq.filters.storeSearch}"`);
    expect(html).not.toMatch(/<li hidden=""><label[^>]*><input[^>]*value="shop8"/);
    expect(render({ store: "shop0" }, { facets: many })).toMatch(/<li hidden=""><label[^>]*><input[^>]*value="shop8"/);
  });
});
