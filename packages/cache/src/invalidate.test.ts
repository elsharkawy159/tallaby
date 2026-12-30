import { describe, expect, it } from "vitest";
import {
  invalidateAllCategories,
  invalidateBillingRate,
  invalidateCategory,
  invalidateFulfillmentPlans,
  invalidateMarketingBlog,
  invalidateSellerCoupons,
  invalidateStoreIntegrationsWithSummary,
  invalidateTemplateCatalog,
  invalidateThemeReviews,
  invalidateLibrarySections,
  invalidatePlatformCoupons,
  invalidateStorefrontUiLanguage,
  invalidateProduct,
  invalidateProductInventory,
  invalidateStoreCatalog,
  invalidateStoreCms,
  invalidateStoreIntegrations,
  invalidateStoreSizeCharts,
  invalidateStoreSite,
  invalidateWholeStore,
  invalidateSellerProducts,
  invalidateStoreProducts,
  mergeInvalidations,
  type ProductCacheSnapshot,
} from "./invalidate";
import {
  adminTags,
  billingTags,
  categoryTags,
  couponTags,
  fulfillmentTags,
  marketingBlogTags,
  productTags,
  storeTags,
  templateTags,
  themeReviewTags,
  librarySectionTags,
} from "./tags";

function snapshot(overrides: Partial<ProductCacheSnapshot> = {}): ProductCacheSnapshot {
  return {
    id: "prod-1",
    sellerId: "seller-1",
    categoryId: "cat-1",
    brandId: "brand-1",
    slugs: [{ locale: "en", slug: "widget" }],
    status: "active",
    isFeatured: false,
    isTrending: false,
    isSeasonal: false,
    isMostSelling: false,
    isPlatformChoice: false,
    sponsored: false,
    priceKey: '{"final":10}',
    ...overrides,
  };
}

/** No cached query for orders/carts/wishlists/profiles/notifications/payouts exists —
 * so no invalidation this module produces should ever carry one of those tags. */
const FORBIDDEN_PREFIXES = ["order:", "cart:", "wishlist:", "profile:", "notification:", "payout:", "address:"];
function assertNoForbiddenTags(tags: string[]) {
  for (const tag of tags) {
    expect(FORBIDDEN_PREFIXES.some((p) => tag.startsWith(p))).toBe(false);
  }
}

describe("invalidateProduct", () => {
  it("create: tags detail, slug, seller, listing, filterOptions, all, newArrivals + category taxonomy", () => {
    const after = snapshot();
    const { tags } = invalidateProduct(null, after);
    expect(tags).toEqual(
      expect.arrayContaining([
        productTags.detail("prod-1"),
        productTags.slug("en", "widget"),
        productTags.seller("seller-1"),
        productTags.category("cat-1"),
        productTags.brand("brand-1"),
        productTags.listing(),
        productTags.filterOptions(),
        productTags.all(),
        productTags.newArrivals(),
        categoryTags.all(),
        categoryTags.tree(),
        categoryTags.top(),
      ])
    );
    assertNoForbiddenTags(tags);
  });

  it("delete: tags detail, slug, seller, listing, filterOptions, all + category taxonomy from the captured before-snapshot", () => {
    const before = snapshot();
    const { tags } = invalidateProduct(before, null);
    expect(tags).toEqual(
      expect.arrayContaining([
        productTags.detail("prod-1"),
        productTags.slug("en", "widget"),
        productTags.listing(),
        productTags.filterOptions(),
        productTags.all(),
        categoryTags.all(),
        categoryTags.tree(),
        categoryTags.top(),
      ])
    );
  });

  it("deactivate (active -> draft): bumps listing/filterOptions/all + category taxonomy", () => {
    const before = snapshot({ status: "active" });
    const after = snapshot({ status: "draft" });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toEqual(
      expect.arrayContaining([
        productTags.listing(),
        productTags.filterOptions(),
        productTags.all(),
        categoryTags.all(),
        categoryTags.tree(),
        categoryTags.top(),
      ])
    );
  });

  it("verify/unverify via status pending<->active: bumps listing/filterOptions/all + category:top", () => {
    const before = snapshot({ status: "pending" });
    const after = snapshot({ status: "active" });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toEqual(
      expect.arrayContaining([
        productTags.listing(),
        productTags.filterOptions(),
        productTags.all(),
        categoryTags.all(),
        categoryTags.tree(),
        categoryTags.top(),
      ])
    );
  });

  it("publish/unpublish (rejected -> active): bumps listing + category taxonomy including top", () => {
    const before = snapshot({ status: "rejected" });
    const after = snapshot({ status: "active" });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toEqual(
      expect.arrayContaining([
        productTags.listing(),
        categoryTags.all(),
        categoryTags.tree(),
        categoryTags.top(),
      ])
    );
  });

  it("price change: bumps listing + both category and brand, not filterOptions/all or category:top", () => {
    const before = snapshot({ priceKey: '{"final":10}' });
    const after = snapshot({ priceKey: '{"final":20}' });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toEqual(
      expect.arrayContaining([productTags.listing(), productTags.category("cat-1"), productTags.brand("brand-1")])
    );
    expect(tags).not.toContain(productTags.filterOptions());
    expect(tags).not.toContain(productTags.all());
    expect(tags).not.toContain(categoryTags.top());
  });

  it("category A -> B for an active product: invalidates BOTH product categories + category:top", () => {
    const before = snapshot({ categoryId: "cat-A" });
    const after = snapshot({ categoryId: "cat-B" });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.category("cat-A"));
    expect(tags).toContain(productTags.category("cat-B"));
    expect(tags).toContain(categoryTags.top());
    expect(tags).toContain(categoryTags.all());
    expect(tags).toContain(categoryTags.tree());
  });

  it("category A -> B for a draft product: does not bump category:top", () => {
    const before = snapshot({ categoryId: "cat-A", status: "draft" });
    const after = snapshot({ categoryId: "cat-B", status: "draft" });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.category("cat-A"));
    expect(tags).toContain(productTags.category("cat-B"));
    expect(tags).not.toContain(categoryTags.top());
  });
  it("brand change: invalidates BOTH brands", () => {
    const before = snapshot({ brandId: "brand-A" });
    const after = snapshot({ brandId: "brand-B" });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.brand("brand-A"));
    expect(tags).toContain(productTags.brand("brand-B"));
  });

  it("slug change: invalidates BOTH old and new slug tags", () => {
    const before = snapshot({ slugs: [{ locale: "en", slug: "old-slug" }] });
    const after = snapshot({ slugs: [{ locale: "en", slug: "new-slug" }] });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.slug("en", "old-slug"));
    expect(tags).toContain(productTags.slug("en", "new-slug"));
  });

  it("slug change: clears the seller tag the store product page is cached under", () => {
    const before = snapshot({ slugs: [{ locale: "en", slug: "old-slug" }] });
    const after = snapshot({ slugs: [{ locale: "en", slug: "new-slug" }] });
    expect(invalidateProduct(before, after).tags).toContain(productTags.seller(after.sellerId));
    expect(invalidateProduct(before, null).tags).toContain(productTags.seller(before.sellerId));
    expect(invalidateProduct(null, after).tags).toContain(productTags.seller(after.sellerId));
  });

  it("featured toggle: tags featured() only, not the general listing tag", () => {
    const before = snapshot({ isFeatured: false });
    const after = snapshot({ isFeatured: true });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.featured());
    expect(tags).not.toContain(productTags.listing());
  });

  it("deal/platform-choice toggle: tags deals() only", () => {
    const before = snapshot({ isPlatformChoice: false });
    const after = snapshot({ isPlatformChoice: true });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.deals());
    expect(tags).not.toContain(productTags.listing());
  });

  it("best-selling toggle: tags bestSelling() only", () => {
    const before = snapshot({ isMostSelling: false });
    const after = snapshot({ isMostSelling: true });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.bestSelling());
    expect(tags).not.toContain(productTags.listing());
  });

  it("trending toggle: tags trending() only", () => {
    const before = snapshot({ isTrending: false });
    const after = snapshot({ isTrending: true });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.trending());
    expect(tags).not.toContain(productTags.listing());
  });

  it("seasonal toggle: tags seasonal() only", () => {
    const before = snapshot({ isSeasonal: false });
    const after = snapshot({ isSeasonal: true });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.seasonal());
    expect(tags).not.toContain(productTags.listing());
  });

  it("sponsored toggle: tags sponsored() only", () => {
    const before = snapshot({ sponsored: false });
    const after = snapshot({ sponsored: true });
    const { tags } = invalidateProduct(before, after);
    expect(tags).toContain(productTags.sponsored());
    expect(tags).not.toContain(productTags.listing());
  });

  it("unrelated field-only update (e.g. condition text) does not bump listing/filterOptions/all", () => {
    const before = snapshot();
    const after = snapshot();
    const { tags } = invalidateProduct(before, after);
    expect(tags).not.toContain(productTags.listing());
    expect(tags).not.toContain(productTags.filterOptions());
    expect(tags).not.toContain(productTags.all());
  });

  it("never emits a tag for order/cart/wishlist/profile data across every case above", () => {
    const cases: [ProductCacheSnapshot | null, ProductCacheSnapshot | null][] = [
      [null, snapshot()],
      [snapshot(), null],
      [snapshot({ status: "active" }), snapshot({ status: "draft" })],
      [snapshot({ priceKey: "a" }), snapshot({ priceKey: "b" })],
      [snapshot({ categoryId: "A" }), snapshot({ categoryId: "B" })],
    ];
    for (const [before, after] of cases) {
      assertNoForbiddenTags(invalidateProduct(before, after).tags);
    }
  });
});

describe("invalidateProductInventory", () => {
  it("without a stock-boundary crossing: only inventory + detail tags, nothing else", () => {
    const { tags } = invalidateProductInventory([
      { snapshot: { id: "prod-1", sellerId: "seller-1", categoryId: "cat-1", brandId: "brand-1" }, stockBoundaryCrossed: false },
    ]);
    expect(tags).toEqual(
      expect.arrayContaining([productTags.inventory("prod-1"), productTags.detail("prod-1")])
    );
    expect(tags).not.toContain(productTags.listing());
    expect(tags).not.toContain(productTags.category("cat-1"));
    expect(tags).not.toContain(productTags.brand("brand-1"));
  });

  it("with a stock-boundary crossing: also bumps listing + seller + category + brand", () => {
    const { tags } = invalidateProductInventory([
      { snapshot: { id: "prod-1", sellerId: "seller-1", categoryId: "cat-1", brandId: "brand-1" }, stockBoundaryCrossed: true },
    ]);
    expect(tags).toEqual(
      expect.arrayContaining([
        productTags.inventory("prod-1"),
        productTags.listing(),
        // Seller-scoped storefront listings carry the seller tag, not listing().
        productTags.seller("seller-1"),
        productTags.category("cat-1"),
        productTags.brand("brand-1"),
      ])
    );
  });

  it("a stock change never touches order/cart/wishlist/profile/customer-settings tags", () => {
    const { tags } = invalidateProductInventory([
      { snapshot: { id: "prod-1", sellerId: "seller-1", categoryId: "cat-1", brandId: "brand-1" }, stockBoundaryCrossed: true },
    ]);
    assertNoForbiddenTags(tags);
  });
});

describe("store tags (F-87c)", () => {
  it("productTags.store carries the seller and the store", () => {
    expect(productTags.store("seller-1", "store-a")).toBe("product:store:seller-1:store-a");
    expect(productTags.store("seller-1", "store-a")).not.toBe(productTags.store("seller-1", "store-b"));
    expect(productTags.store("seller-1", "store-a")).not.toBe(productTags.store("seller-2", "store-a"));
  });

  it("a product write purges its own store and still the whole seller", () => {
    const { tags } = invalidateProduct(snapshot({ storeId: "store-a" }), snapshot({ storeId: "store-a", priceKey: "x" }));
    expect(tags).toContain(productTags.store("seller-1", "store-a"));
    expect(tags).toContain(productTags.seller("seller-1"));
    expect(tags).not.toContain(productTags.store("seller-1", "store-b"));
  });

  it("a product without a store id purges no store tag (the seller tag covers it)", () => {
    for (const storeId of [undefined, null]) {
      const { tags } = invalidateProduct(null, snapshot({ storeId }));
      expect(tags.some((t) => t.startsWith("product:store:"))).toBe(false);
      expect(tags).toContain(productTags.seller("seller-1"));
    }
  });

  it("a product moved between stores purges both", () => {
    const { tags } = invalidateProduct(snapshot({ storeId: "store-a" }), snapshot({ storeId: "store-b" }));
    expect(tags).toEqual(expect.arrayContaining([productTags.store("seller-1", "store-a"), productTags.store("seller-1", "store-b")]));
  });

  it("a stock boundary crossing purges the product's store; a plain stock change does not", () => {
    const item = { id: "prod-1", sellerId: "seller-1", storeId: "store-a", categoryId: null, brandId: null };
    expect(invalidateProductInventory([{ snapshot: item, stockBoundaryCrossed: true }]).tags).toEqual(
      expect.arrayContaining([productTags.store("seller-1", "store-a"), productTags.seller("seller-1")]),
    );
    expect(invalidateProductInventory([{ snapshot: item, stockBoundaryCrossed: false }]).tags).not.toContain(
      productTags.store("seller-1", "store-a"),
    );
  });

  it("invalidateStoreProducts purges that store and the seller, never a sibling store", () => {
    const { tags } = invalidateStoreProducts("seller-1", "store-a");
    expect(tags).toEqual(expect.arrayContaining([productTags.store("seller-1", "store-a"), ...invalidateSellerProducts("seller-1").tags]));
    expect(tags).not.toContain(productTags.store("seller-1", "store-b"));
    assertNoForbiddenTags(tags);
  });
});

describe("mergeInvalidations", () => {
  it("de-duplicates tags and paths across multiple invalidations", () => {
    const a = invalidateProduct(null, snapshot({ id: "p1" }));
    const b = invalidateProduct(null, snapshot({ id: "p1" }));
    const merged = mergeInvalidations(a, b);
    expect(merged.tags.length).toBe(new Set(merged.tags).size);
  });
});

describe("invalidateProduct: store hosts vs platform readers", () => {
  // A store host's category list is tagged with its store, its seller and the
  // Tallaby taxonomy (apps/ecommerce/lib/storefront.server.ts getStorefrontCategories).
  const storefrontCategoryTags = (sellerId: string, storeId: string) => [
    productTags.seller(sellerId),
    productTags.store(sellerId, storeId),
    storeTags.catalog(sellerId, storeId),
    categoryTags.taxonomy(),
  ];
  const purges = (tags: string[], readerTags: string[]) => readerTags.some((t) => tags.includes(t));

  const inStoreA = { sellerId: "seller-a", storeId: "store-a" };
  const cases: [string, ProductCacheSnapshot | null, ProductCacheSnapshot | null][] = [
    ["create", null, snapshot(inStoreA)],
    ["delete", snapshot(inStoreA), null],
    ["visibility flip", snapshot({ ...inStoreA, status: "draft" }), snapshot(inStoreA)],
    ["category move", snapshot(inStoreA), snapshot({ ...inStoreA, categoryId: "cat-2" })],
  ];

  for (const [name, before, after] of cases) {
    it(`${name} in store A purges A's storefront categories, not store B's`, () => {
      const { tags } = invalidateProduct(before, after);
      expect(purges(tags, storefrontCategoryTags("seller-a", "store-a"))).toBe(true);
      expect(purges(tags, storefrontCategoryTags("seller-b", "store-b"))).toBe(false);
      // Another store of the same seller: only the seller-wide tag (kept while a product could show in several stores).
      expect(tags).not.toContain(productTags.store("seller-a", "store-a2"));
      expect(tags).not.toContain(categoryTags.taxonomy());
    });

    it(`${name} still purges the platform-wide (marketplace) category and listing readers`, () => {
      const { tags } = invalidateProduct(before, after);
      expect(tags).toEqual(expect.arrayContaining([categoryTags.all(), categoryTags.tree(), categoryTags.top()]));
    });
  }

  it("an Admin category edit purges every store host's category list through the taxonomy tag", () => {
    expect(invalidateCategory("cat-1", "home").tags).toContain(categoryTags.taxonomy());
    expect(invalidateAllCategories().tags).toContain(categoryTags.taxonomy());
  });
});

describe("invalidateAllCategories", () => {
  it("emits the shared taxonomy tags used by ecommerce and dashboard", () => {
    const { tags } = invalidateAllCategories();
    expect(tags).toEqual(
      expect.arrayContaining([categoryTags.all(), categoryTags.tree(), categoryTags.top(), categoryTags.taxonomy()])
    );
    assertNoForbiddenTags(tags);
  });
});

describe("invalidateStorefrontUiLanguage", () => {
  it("emits the ready set and that language only, with no seller id (platform data)", () => {
    expect(invalidateStorefrontUiLanguage("fr").tags).toEqual(["storefront-ui:ready", "storefront-ui:locale:fr"]);
  });
});

describe("invalidatePlatformCoupons", () => {
  it("emits the storefront's available-coupons tag", () => {
    expect(invalidatePlatformCoupons().tags).toEqual([couponTags.available()]);
  });
});

describe("invalidateStoreIntegrations", () => {
  it("emits only that store's tag, scoped by seller", () => {
    const result = invalidateStoreIntegrations("seller-a", "store-a1");
    expect(result.tags).toEqual(["store:integrations:seller-a:store-a1"]);
    expect(result.tags).toEqual([storeTags.integrations("seller-a", "store-a1")]);
    expect(result.tags).not.toContain(storeTags.integrations("seller-a", "store-a2"));
    expect(result.paths).toEqual([]);
  });
});

describe("invalidateStoreSite", () => {
  it("emits that store's site tag, storefront profile and catalog, nothing for sibling stores", () => {
    expect(invalidateStoreSite("seller-a", "store-a1", "sara").tags).toEqual([
      "store:site:seller-a:store-a1",
      "seller:subdomain:sara",
      "store:catalog:seller-a:store-a1",
    ]);
    expect(invalidateStoreSite("seller-a", "store-a1", "sara").tags).not.toContain(storeTags.site("seller-a", "store-a2"));
    expect(invalidateStoreSite("seller-a", "store-a1", "sara").tags).not.toContain(storeTags.catalog("seller-a", "store-a2"));
  });
});

describe("invalidateStoreCms", () => {
  it("emits only that store's content tag, with the seller id, never a sibling store's", () => {
    const result = invalidateStoreCms("seller-a", "store-a1");
    expect(result.tags).toEqual(["store:cms:seller-a:store-a1"]);
    expect(result.tags).not.toContain(storeTags.cms("seller-a", "store-a2"));
    expect(result.tags).not.toContain(storeTags.cms("seller-b", "store-a1"));
    expect(result.paths).toEqual([]);
  });
});

describe("invalidateStoreCatalog", () => {
  it("emits that store's catalog tag and storefront profile, nothing for sibling stores", () => {
    const result = invalidateStoreCatalog("seller-a", "store-a1", "sara");
    expect(result.tags).toEqual(["store:catalog:seller-a:store-a1", "seller:subdomain:sara"]);
    expect(result.tags).not.toContain(storeTags.catalog("seller-a", "store-a2"));
    expect(result.paths).toEqual([]);
  });
});

describe("admin invalidations (docs/admin-saas.md §4.3)", () => {
  it("seller coupons: that seller's tag and the available list only", () => {
    expect(invalidateSellerCoupons("seller-a").tags).toEqual([
      couponTags.seller("seller-a"),
      couponTags.available(),
    ]);
  });

  it("template catalog and fulfillment plans carry no seller data", () => {
    expect(invalidateTemplateCatalog().tags).toEqual([templateTags.catalog()]);
    expect(invalidateFulfillmentPlans().tags).toEqual([fulfillmentTags.plans()]);
  });

  it("a theme review clears only the published reviews", () => {
    expect(invalidateThemeReviews()).toEqual({ tags: [themeReviewTags.published()], paths: [] });
  });

  it("the public exchange rate is one tag with no seller data", () => {
    expect(invalidateBillingRate()).toEqual({ tags: [billingTags.rate()], paths: [] });
  });

  it("library sections are one platform catalog tag with no seller data", () => {
    expect(librarySectionTags.catalog()).toBe("library:sections");
    expect(invalidateLibrarySections()).toEqual({ tags: ["library:sections", "template:catalog"], paths: [] });
  });

  it("the tallaby.com blog is one platform tag", () => {
    expect(invalidateMarketingBlog().tags).toEqual([marketingBlogTags.posts()]);
  });

  it("an admin integration change refreshes that store's scripts and the admin summary", () => {
    const result = invalidateStoreIntegrationsWithSummary("seller-a", "store-a1");
    expect(result.tags).toEqual([
      storeTags.integrations("seller-a", "store-a1"),
      adminTags.integrationSummary(),
    ]);
    expect(result.tags).not.toContain(storeTags.integrations("seller-a", "store-a2"));
  });
});

describe("invalidateStoreSizeCharts", () => {
  it("emits only that store's size-chart tag, scoped by seller (F-92)", () => {
    const result = invalidateStoreSizeCharts("seller-a", "store-a1");
    expect(result.tags).toEqual(["store:size-charts:seller-a:store-a1"]);
    expect(result.tags).not.toContain(storeTags.sizeCharts("seller-a", "store-a2"));
    expect(result.paths).toEqual([]);
  });
});

describe("invalidateWholeStore", () => {
  const inv = invalidateWholeStore({
    sellerId: "seller-a",
    storeId: "store-a1",
    subdomain: "sara",
    domains: ["sara.com"],
    productIds: ["p1"],
  });

  it("purges the store's site, catalog, profile, domains and products", () => {
    expect(inv.tags).toEqual(
      expect.arrayContaining([
        storeTags.site("seller-a", "store-a1"),
        storeTags.catalog("seller-a", "store-a1"),
        productTags.store("seller-a", "store-a1"),
        "seller:subdomain:sara",
        "seller:domain:sara.com",
        "seller:domain:www.sara.com",
        productTags.detail("p1"),
        productTags.quantityOffers("seller-a", "p1"),
      ]),
    );
    expect(new Set(inv.tags).size).toBe(inv.tags.length);
  });

  it("never touches a sibling store's store tags", () => {
    expect(inv.tags).not.toContain(storeTags.site("seller-a", "store-a2"));
    expect(inv.tags).not.toContain(productTags.store("seller-a", "store-a2"));
  });
});
