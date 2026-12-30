import {
  adminTags,
  billingTags,
  brandTags,
  categoryTags,
  couponTags,
  fulfillmentTags,
  librarySectionTags,
  marketingBlogTags,
  templateTags,
  themeReviewTags,
  productTags,
  reviewTags,
  sellerTags,
  storeTags,
  storefrontUiTags,
} from "./tags";

/**
 * Pure, framework-free mutation -> cache-invalidation descriptors.
 *
 * Nothing in this file imports next/cache or a database client, so it can be
 * unit tested directly (see packages/cache/src/invalidate.test.ts) without a
 * Next.js runtime or a Postgres connection. apply.ts is the only place that
 * turns a CacheInvalidation into an actual revalidateTag/revalidatePath call.
 */

export type ProductStatus = "draft" | "pending" | "active" | "rejected";

/**
 * The minimal set of fields that drive cache invalidation for a product.
 * Callers build this from a DB row (or two rows: before/after a mutation).
 */
export interface ProductCacheSnapshot {
  id: string;
  sellerId: string;
  /**
   * The store the product belongs to (`products.store_id`, ROADMAP.md F-87c),
   * or null/absent when none is written yet. Adds `productTags.store`; the
   * seller tag is always purged too while a product can show in several stores.
   */
  storeId?: string | null;
  categoryId: string | null;
  brandId: string | null;
  /** One entry per locale translation row that carries a slug. */
  slugs: { locale: string; slug: string | null }[];
  status: ProductStatus;
  isFeatured: boolean;
  isTrending: boolean;
  isSeasonal: boolean;
  isMostSelling: boolean;
  isPlatformChoice: boolean;
  sponsored: boolean;
  /** Serialized price (e.g. JSON.stringify of the price jsonb column) — used only for change detection. */
  priceKey: string;
}

export interface CacheInvalidation {
  tags: string[];
  paths: { path: string; type?: "layout" | "page" }[];
}

function inv(
  tags: readonly string[],
  paths: CacheInvalidation["paths"] = []
): CacheInvalidation {
  // De-dupe tags — a mutation that touches many dimensions at once
  // (e.g. category change + price change) must not double-broadcast.
  return { tags: Array.from(new Set(tags)), paths };
}

export function mergeInvalidations(
  ...invs: readonly CacheInvalidation[]
): CacheInvalidation {
  const tags = new Set<string>();
  const pathKeys = new Set<string>();
  const paths: CacheInvalidation["paths"] = [];
  for (const i of invs) {
    for (const t of i.tags) tags.add(t);
    for (const p of i.paths) {
      const key = `${p.type ?? ""}:${p.path}`;
      if (!pathKeys.has(key)) {
        pathKeys.add(key);
        paths.push(p);
      }
    }
  }
  return { tags: [...tags], paths };
}

const isVisible = (s: ProductCacheSnapshot) => s.status === "active";

/**
 * The core product mutation -> invalidation rule.
 *
 * `before` is null on create. `after` is null on delete (its data must be
 * captured BEFORE the delete statement runs — see docs/caching-and-data-fetching.md).
 */
export function invalidateProduct(
  before: ProductCacheSnapshot | null,
  after: ProductCacheSnapshot | null
): CacheInvalidation {
  const ref = after ?? before;
  if (!ref) return inv([]);

  const tags = new Set<string>();

  // Always: the entity itself, every known slug (old + new), both sellers
  // (a seller never actually changes today, but this is the rule that makes
  // A -> B category/brand changes symmetric, applied consistently).
  tags.add(productTags.detail(ref.id));
  for (const snap of [before, after]) {
    if (!snap) continue;
    tags.add(productTags.seller(snap.sellerId));
    if (snap.storeId) tags.add(productTags.store(snap.sellerId, snap.storeId));
    for (const { locale, slug } of snap.slugs) {
      if (slug) tags.add(productTags.slug(locale, slug));
    }
  }

  // Category / brand: invalidate BOTH the old and new relationship so an
  // A -> B move purges both listings, not just the destination.
  for (const snap of [before, after]) {
    if (!snap) continue;
    if (snap.categoryId) tags.add(productTags.category(snap.categoryId));
    if (snap.brandId) tags.add(productTags.brand(snap.brandId));
  }

  const created = before === null && after !== null;
  const deleted = before !== null && after === null;
  const visibilityChanged =
    before !== null && after !== null && isVisible(before) !== isVisible(after);
  const priceChanged =
    before !== null && after !== null && before.priceKey !== after.priceKey;
  const categoryChanged =
    before !== null &&
    after !== null &&
    before.categoryId !== after.categoryId;
  // Active product counts drive category:top / taxonomy caches on ecommerce.
  const categoryCountsChanged =
    created ||
    deleted ||
    visibilityChanged ||
    (categoryChanged && (isVisible(before!) || isVisible(after!)));

  // Structural change: the product entered/left the catalog, or its
  // visibility flipped. Listings, filter facets and the "all" bump are only
  // needed when something a listing/filter query depends on actually moved.
  if (created || deleted || visibilityChanged) {
    tags.add(productTags.listing());
    tags.add(productTags.filterOptions());
    tags.add(productTags.all());
  }

  // Platform-wide (tallaby.com) category queries cache active product counts
  // (top categories, showcase empty-state filters, breadcrumb counts). Purge on
  // approval (pending→active), delete, create, or moving a visible product A→B.
  // Store hosts' category lists don't read these tags: they carry the product's
  // own store and seller tags (added above) plus categoryTags.taxonomy(), which
  // a product write never purges.
  if (categoryCountsChanged) {
    tags.add(categoryTags.all());
    tags.add(categoryTags.tree());
    tags.add(categoryTags.top());
  }

  // Price drives sorted ("price_asc"/"price_desc") and filtered
  // (min/maxPrice) listings, and the category/brand pages that show it.
  if (priceChanged) {
    tags.add(productTags.listing());
    if (ref.categoryId) tags.add(productTags.category(ref.categoryId));
    if (ref.brandId) tags.add(productTags.brand(ref.brandId));
  }

  // Flag toggles only invalidate the specific curated collection they feed —
  // NOT the general listing tag. A product entering OR leaving a collection
  // both invalidate it, so check whether the flag was true on either side.
  const touchesCollection = (
    key: keyof Pick<
      ProductCacheSnapshot,
      "isFeatured" | "isTrending" | "isSeasonal" | "isMostSelling" | "isPlatformChoice" | "sponsored"
    >
  ) => Boolean(before?.[key]) || Boolean(after?.[key]);

  if (touchesCollection("isFeatured")) tags.add(productTags.featured());
  if (touchesCollection("isTrending")) tags.add(productTags.trending());
  if (touchesCollection("isSeasonal")) tags.add(productTags.seasonal());
  if (touchesCollection("sponsored")) tags.add(productTags.sponsored());
  if (touchesCollection("isMostSelling")) tags.add(productTags.bestSelling());
  if (touchesCollection("isPlatformChoice")) tags.add(productTags.deals());
  if (created) tags.add(productTags.newArrivals());

  return inv([...tags]);
}

/**
 * Stock/availability-only invalidation. Deliberately narrow: changing
 * product stock must NOT invalidate customer profiles, unrelated seller
 * settings, or even the general listing cache — UNLESS the change actually
 * crossed the in-stock/out-of-stock boundary (detected by the caller from
 * the atomic decrement's RETURNING value, not guessed here).
 */
export function invalidateProductInventory(
  items: readonly {
    snapshot: Pick<
      ProductCacheSnapshot,
      "id" | "sellerId" | "storeId" | "categoryId" | "brandId"
    >;
    stockBoundaryCrossed: boolean;
  }[]
): CacheInvalidation {
  const tags = new Set<string>();
  for (const { snapshot, stockBoundaryCrossed } of items) {
    tags.add(productTags.inventory(snapshot.id));
    tags.add(productTags.detail(snapshot.id));
    if (stockBoundaryCrossed) {
      tags.add(productTags.listing());
      // Storefront listings are tagged by seller, not listing() (docs/egress-audit.md §6).
      tags.add(productTags.seller(snapshot.sellerId));
      if (snapshot.storeId) tags.add(productTags.store(snapshot.sellerId, snapshot.storeId));
      if (snapshot.categoryId) tags.add(productTags.category(snapshot.categoryId));
      if (snapshot.brandId) tags.add(productTags.brand(snapshot.brandId));
    }
  }
  return inv([...tags]);
}

export function invalidateSellerProducts(sellerId: string): CacheInvalidation {
  return inv([productTags.seller(sellerId), sellerTags.storefront(sellerId)]);
}

/**
 * Something every product list of one store depends on changed (its category
 * product order, F-24d): that store's catalog tag, plus the seller-wide tags
 * while a product can still show in several stores of the seller (F-87c; the
 * seller part can go once `stores_catalog_split` is on, see
 * docs/plans/stores-separation-f87c-slices.md §6).
 */
export function invalidateStoreProducts(sellerId: string, storeId: string): CacheInvalidation {
  return inv([productTags.store(sellerId, storeId), productTags.seller(sellerId), sellerTags.storefront(sellerId)]);
}

export function invalidateCategory(id: string, slug?: string): CacheInvalidation {
  const tags = [
    categoryTags.detail(id),
    categoryTags.all(),
    categoryTags.tree(),
    categoryTags.top(),
    categoryTags.taxonomy(),
  ];
  if (slug) tags.push(categoryTags.slug(slug));
  return inv(tags);
}

/** Full taxonomy purge — used by admin's manual "Refresh" control. */
export function invalidateAllCategories(): CacheInvalidation {
  return inv([categoryTags.all(), categoryTags.tree(), categoryTags.top(), categoryTags.taxonomy()]);
}

export function invalidateBrand(id: string, slug?: string): CacheInvalidation {
  const tags = [brandTags.detail(id), brandTags.all()];
  if (slug) tags.push(brandTags.slug(slug));
  return inv(tags);
}

export function invalidateSeller(id: string, slug?: string): CacheInvalidation {
  const tags = [sellerTags.detail(id), sellerTags.storefront(id)];
  if (slug) tags.push(sellerTags.slug(slug));
  return inv(tags);
}

/**
 * A seller storefront ({subdomain}.tallaby.com): its profile, plus any
 * subdomain it just stopped (or started) answering to.
 */
export function invalidateStorefront(subdomains: string[]): CacheInvalidation {
  return inv(subdomains.map((s) => sellerTags.subdomain(s)));
}

/**
 * A store's custom domain (faster-eg.com) was added, went live, broke or was
 * removed: the store profile (which carries it) and the domain lookup, for
 * the domain and its www. (a Cloudflare domain may be served on www.).
 */
export function invalidateCustomDomain(subdomain: string, domain: string): CacheInvalidation {
  return inv([sellerTags.subdomain(subdomain), sellerTags.customDomain(domain), sellerTags.customDomain(`www.${domain}`)]);
}

/**
 * A store published or unpublished its builder site: that store's site, its
 * storefront profile and its catalog lists (products and categories), so a
 * publish always shows the current catalog even when products or categories
 * arrived without a purge (a bulk import straight into the database). Publish
 * is rare, so the extra catalog refill is cheap. Never a sibling store.
 */
export function invalidateStoreSite(sellerId: string, storeId: string, subdomain: string): CacheInvalidation {
  return inv([storeTags.site(sellerId, storeId), sellerTags.subdomain(subdomain), storeTags.catalog(sellerId, storeId)]);
}

/**
 * Admin's "Refresh cache" on a store page: everything a store host caches for
 * that one store, for when its design or products were changed straight in
 * the database (no app write purged them). Store tags carry the seller id
 * (rule 8); the seller-wide tags are the ones that store's own reads use
 * (seller reviews and coupons, the seller profile). `productIds` adds each
 * product's own tags (product page extras such as size charts and quantity
 * tiers). Never a sibling store's store-scoped tags.
 */
export function invalidateWholeStore(input: {
  sellerId: string;
  storeId: string;
  subdomain: string;
  domains: readonly string[];
  productIds: readonly string[];
}): CacheInvalidation {
  const { sellerId, storeId } = input;
  const tags: string[] = [
    storeTags.site(sellerId, storeId),
    storeTags.catalog(sellerId, storeId),
    storeTags.cms(sellerId, storeId),
    storeTags.forms(sellerId, storeId),
    storeTags.integrations(sellerId, storeId),
    storeTags.crossSells(sellerId, storeId),
    storeTags.sizeCharts(sellerId, storeId),
    productTags.store(sellerId, storeId),
    productTags.seller(sellerId),
    sellerTags.storefront(sellerId),
    sellerTags.detail(sellerId),
    sellerTags.subdomain(input.subdomain),
    reviewTags.seller(sellerId),
    couponTags.seller(sellerId),
  ];
  for (const domain of input.domains) {
    tags.push(sellerTags.customDomain(domain), sellerTags.customDomain(`www.${domain}`));
  }
  for (const id of input.productIds) {
    tags.push(productTags.detail(id), productTags.inventory(id), productTags.quantityOffers(sellerId, id));
  }
  return inv(tags);
}

/**
 * A store changed its catalog mode or selection (P4-07): that store's catalog
 * lists and its storefront profile (which carries the mode). Never a sibling store.
 */
export function invalidateStoreCatalog(sellerId: string, storeId: string, subdomain: string): CacheInvalidation {
  return inv([storeTags.catalog(sellerId, storeId), sellerTags.subdomain(subdomain)]);
}

/**
 * A store saved, published, unpublished or deleted a blog post or CMS item, or
 * changed a collection (P4-16, P4-11): that store's public content only.
 */
export function invalidateStoreCms(sellerId: string, storeId: string): CacheInvalidation {
  return inv([storeTags.cms(sellerId, storeId)]);
}

/** A store form was edited, switched on or off, or deleted: that store's public forms only. */
export function invalidateStoreForms(sellerId: string, storeId: string): CacheInvalidation {
  return inv([storeTags.forms(sellerId, storeId)]);
}

/** A store connected, changed or removed a tracking app (P7-02/P7-03). Only that store. */
export function invalidateStoreIntegrations(sellerId: string, storeId: string): CacheInvalidation {
  return inv([storeTags.integrations(sellerId, storeId)]);
}

/** A product's quantity tiers changed (F-07). */
export function invalidateProductQuantityOffers(sellerId: string, productId: string): CacheInvalidation {
  return inv([productTags.quantityOffers(sellerId, productId)]);
}

/** A size chart, what it is applied to, or the Size chart app changed (F-92). Only that store. */
export function invalidateStoreSizeCharts(sellerId: string, storeId: string): CacheInvalidation {
  return inv([storeTags.sizeCharts(sellerId, storeId)]);
}

/** Offers or the store's switch changed (F-32). An offer can apply in every store of the seller. */
export function invalidateStoreCrossSells(sellerId: string, storeIds: readonly string[]): CacheInvalidation {
  return inv(storeIds.map((storeId) => storeTags.crossSells(sellerId, storeId)));
}

/** The seller pressed Refresh on Store views (SA-01). */
export function invalidateStoreViews(sellerId: string, storeId: string): CacheInvalidation {
  return inv([storeTags.views(sellerId, storeId)]);
}

/** Platform-wide coupons (no seller) — the storefront's "available coupons". */
export function invalidatePlatformCoupons(): CacheInvalidation {
  return inv([couponTags.available()]);
}

/** One seller's coupon changed (admin deactivate/reactivate): that seller's coupons and the available list. */
export function invalidateSellerCoupons(sellerId: string): CacheInvalidation {
  return inv([couponTags.seller(sellerId), couponTags.available()]);
}

/** A template's gallery metadata changed (active, premium, price, order, default). */
export function invalidateTemplateCatalog(): CacheInvalidation {
  return inv([templateTags.catalog()]);
}

/**
 * A library section was published, hidden, shown, reordered or deleted
 * (admin): every editor's Add › Sections list, and the template gallery and
 * previews (templates store library sections as refs built from the
 * library's current tree).
 */
export function invalidateLibrarySections(): CacheInvalidation {
  return inv([librarySectionTags.catalog(), templateTags.catalog()]);
}

/**
 * An extra store language's shared UI words became ready or were filled again
 * (F-144a): the ready set and that language's words, on every store host.
 */
export function invalidateStorefrontUiLanguage(locale: string): CacheInvalidation {
  return inv([storefrontUiTags.ready(), storefrontUiTags.locale(locale)]);
}

/** A tallaby.com blog post was created, edited, published or deleted in admin. */
export function invalidateMarketingBlog(): CacheInvalidation {
  return inv([marketingBlogTags.posts()]);
}

/** An admin published or hid a theme review, or a seller edited one that was public (F-122f). */
export function invalidateThemeReviews(): CacheInvalidation {
  return inv([themeReviewTags.published()]);
}

/** A fulfillment plan was created, edited or toggled. */
export function invalidateFulfillmentPlans(): CacheInvalidation {
  return inv([fulfillmentTags.plans()]);
}

/** The USD/EGP rate changed (the cron saved one, or the Admin set or cleared the override): tallaby.com's /pricing figures. */
export function invalidateBillingRate(): CacheInvalidation {
  return inv([billingTags.rate()]);
}

/** A store integration changed status (connect, error, admin disconnect): its storefront scripts and the admin summary. */
export function invalidateStoreIntegrationsWithSummary(sellerId: string, storeId: string): CacheInvalidation {
  return inv([storeTags.integrations(sellerId, storeId), adminTags.integrationSummary()]);
}

export function invalidateReviewsForProduct(
  productId: string,
  sellerId?: string
): CacheInvalidation {
  const tags = [reviewTags.product(productId), productTags.detail(productId)];
  if (sellerId) tags.push(reviewTags.seller(sellerId));
  return inv(tags);
}
