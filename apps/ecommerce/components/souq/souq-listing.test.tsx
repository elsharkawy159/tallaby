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

const render = (raw: Record<string, string>, extra: { hideOnSaleFilter?: boolean } = {}) =>
  renderToStaticMarkup(
    <SouqListing
      query={parseSouqQuery(raw)}
      listing={{ items: [], total: 30, page: 2, pageCount: 2 }}
      facets={facets}
      basePath="/c/shoes"
      locale="en"
      {...extra}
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
});
