/**
 * Centralized cache-tag registry.
 *
 * Every cache tag used anywhere in the monorepo is produced by one of these
 * builders. Do not hand-write a tag string outside this file — that is what
 * caused the single global "products" tag today, where any mutation purges
 * every listing.
 *
 * There are deliberately NO tag builders for orders, carts, wishlists,
 * addresses, profiles, notifications, or payouts. That data is never cached
 * (see docs/caching-and-data-fetching.md) and the absence of a tag is the
 * enforcement — if you find yourself wanting one, the data you're tagging
 * should not be behind unstable_cache in the first place.
 */

export const productTags = {
  /** Bump on any structural catalog change (create/delete, visibility flip). */
  all: () => "product:all",
  detail: (id: string) => `product:id:${id}`,
  /** The tiers a product page shows (F-07); the checkout reads them fresh. */
  quantityOffers: (sellerId: string, id: string) => `product:quantity-offers:${sellerId}:${id}`,
  slug: (locale: string, slug: string) => `product:slug:${locale}:${slug}`,
  /** Stock/availability only — never bundle with listing/category/brand tags. */
  inventory: (id: string) => `product:inventory:${id}`,
  listing: () => "product:listing",
  category: (categoryId: string) => `product:category:${categoryId}`,
  brand: (brandId: string) => `product:brand:${brandId}`,
  seller: (sellerId: string) => `product:seller:${sellerId}`,
  /**
   * One store's storefront catalog (ROADMAP.md F-87c): every product, category
   * and brand read a store host makes is tagged with it, and every product write
   * purges the product's own store (`products.store_id`). Carries the seller id
   * too (CLAUDE.md rule 8). Until the catalog split a product shows in several
   * stores of its seller, so writes keep purging `seller` as well.
   */
  store: (sellerId: string, storeId: string) => `product:store:${sellerId}:${storeId}`,
  featured: () => "product:featured",
  trending: () => "product:trending",
  seasonal: () => "product:seasonal",
  sponsored: () => "product:sponsored",
  bestSelling: () => "product:best-selling",
  deals: () => "product:deals",
  newArrivals: () => "product:new-arrivals",
  filterOptions: () => "product:filter-options",
} as const;

export const categoryTags = {
  all: () => "category:all",
  detail: (id: string) => `category:id:${id}`,
  slug: (slug: string) => `category:slug:${slug}`,
  tree: () => "category:tree",
  /** Homepage / showcase ranking by active product count (ecommerce getTopCategories). */
  top: () => "category:top",
  /**
   * The Tallaby category rows themselves (names, slugs, tree), never product
   * counts: purged only by Admin category edits, never by a product write. A
   * store host's category list carries it next to its own store tags, so one
   * seller's product change doesn't purge every store's categories.
   */
  taxonomy: () => "category:taxonomy",
} as const;

export const brandTags = {
  all: () => "brand:all",
  detail: (id: string) => `brand:id:${id}`,
  slug: (slug: string) => `brand:slug:${slug}`,
  popular: () => "brand:popular",
  featured: () => "brand:featured",
} as const;

export const sellerTags = {
  detail: (id: string) => `seller:id:${id}`,
  slug: (slug: string) => `seller:slug:${slug}`,
  storefront: (id: string) => `seller:storefront:${id}`,
  /** The {subdomain}.tallaby.com storefront profile, cached by subdomain. */
  subdomain: (subdomain: string) => `seller:subdomain:${subdomain}`,
  /** Which store a custom domain (faster-eg.com) serves. */
  customDomain: (domain: string) => `seller:domain:${domain}`,
} as const;

/**
 * Store-scoped data (stores table, PLAN.md §8). Every tag carries the owning
 * seller id as well as the store id (CLAUDE.md rule 8).
 */
export const storeTags = {
  /** Connected tracking apps rendered on that store host (P7-03). */
  integrations: (sellerId: string, storeId: string) => `store:integrations:${sellerId}:${storeId}`,
  /** The store's published builder site (P5-01, P5-03). */
  site: (sellerId: string, storeId: string) => `store:site:${sellerId}:${storeId}`,
  /** The store's active forms (fields and labels) its published pages embed. Never submissions. */
  forms: (sellerId: string, storeId: string) => `store:forms:${sellerId}:${storeId}`,
  /** The store's cross-sell offers (F-32). */
  crossSells: (sellerId: string, storeId: string) => `store:cross-sells:${sellerId}:${storeId}`,
  /** The store's size charts and what they are applied to (F-92). */
  sizeCharts: (sellerId: string, storeId: string) => `store:size-charts:${sellerId}:${storeId}`,
  /** The store's catalog mode and selected products (D24, P4-07). */
  catalog: (sellerId: string, storeId: string) => `store:catalog:${sellerId}:${storeId}`,
  /** Published blog posts and CMS items of the store (P4-16, P4-11). Never drafts. */
  cms: (sellerId: string, storeId: string) => `store:cms:${sellerId}:${storeId}`,
  /** Store views read from Tallaby's GA4 property (SA-01). Dashboard only. */
  views: (sellerId: string, storeId: string) => `store:views:${sellerId}:${storeId}`,
  /**
   * Dashboard › Reports (ROADMAP.md F-15a): counts and sums per store and
   * period only, never order, customer or wallet rows. Short TTL, no purges.
   */
  reports: (sellerId: string, storeId: string) => `store:reports:${sellerId}:${storeId}`,
  /** The sales pop-up's anonymised recent-orders feed (ROADMAP.md F-22a). Short TTL; no per-customer data. */
  recentOrders: (sellerId: string, storeId: string) => `store:recent-orders:${sellerId}:${storeId}`,
} as const;

export const reviewTags = {
  product: (productId: string) => `review:product:${productId}`,
  seller: (sellerId: string) => `review:seller:${sellerId}`,
} as const;

export const couponTags = {
  available: () => "coupon:available",
  seller: (sellerId: string) => `coupon:seller:${sellerId}`,
} as const;

/** The platform template gallery (templates, versions, install counts). No seller data. */
export const templateTags = {
  catalog: () => "template:catalog",
} as const;

/** The published theme reviews on themes.tallaby.com (F-122f): public text and store names only. */
export const themeReviewTags = {
  published: () => "theme-reviews:published",
} as const;

/**
 * The published section library (`library_sections`, 0086) the editor's
 * Add › Sections lists. Platform data, no seller data; drafts are never cached.
 */
export const librarySectionTags = {
  catalog: () => "library:sections",
} as const;

/** The tallaby.com blog written in the admin app (0073). Published posts only; no seller data. */
export const marketingBlogTags = {
  posts: () => "marketing-blog:posts",
} as const;

/**
 * tallaby.com's public store lists: the home live line (newest stores, no names) and
 * the directory (home logo strip, /stores and the sitemap: live, indexable stores
 * across sellers; public store name, logo, address and product count only).
 */
export const marketingStoreTags = {
  recent: () => "marketing-stores:recent",
  directory: () => "marketing-stores:directory",
} as const;

/**
 * The public USD/EGP rate tallaby.com shows on /pricing (F-73). Only the rate:
 * no wallet, balance or seller data. Cleared when the cron saves a rate or the
 * Admin changes the override; top-ups and fees always read the rate fresh.
 */
export const billingTags = {
  rate: () => "billing:rate",
} as const;

/** The Tallaby fulfillment plan catalog. No seller data; seller requests are never cached. */
export const fulfillmentTags = {
  plans: () => "fulfillment:plans",
} as const;

/**
 * Admin-only aggregates that hold no money and no per-customer data
 * (docs/admin-saas.md §4.2). Wallets, queues and orders are never cached.
 */
export const adminTags = {
  /** Store integration counts per provider and status. */
  integrationSummary: () => "admin:integration-summary",
  /** New sellers, orders and partners today: the numbers in the menu. */
  today: () => "admin:today",
} as const;

/**
 * Tallaby Souq (souq.tallaby.com; docs/plans/souq-marketplace.md §10): one
 * public catalog across sellers, so this tag has no seller id. Only public
 * fields are cached under it, with a short TTL.
 */
export const souqTags = {
  catalog: () => "souq:catalog",
} as const;

/**
 * The shared storefront UI words of the extra store languages (ROADMAP.md
 * F-144a, `storefront_ui_languages` / `storefront_ui_translations`, 0210).
 * Platform data, not store data: one set of buttons and messages per language,
 * translated once and shared by every store, with nothing seller-specific in
 * it. That is why these tags carry no seller id (CLAUDE.md rule 8 asks for one
 * on store data): every store showing the language reads the same value, and
 * one fill purges it for all of them at once.
 */
export const storefrontUiTags = {
  /** Which extra languages have their words ready (the routing gate). */
  ready: () => "storefront-ui:ready",
  /** One language's words (`locale` is a registry code, never ar/en). */
  locale: (locale: string) => `storefront-ui:locale:${locale}`,
} as const;

export const searchTags = {
  suggestions: () => "search:suggestions",
  trending: () => "search:trending",
  /** Public stock-photo search results (editor Explore tab); no seller data. */
  stockPhotos: () => "search:stock-photos",
} as const;

export type ProductTag = ReturnType<
  (typeof productTags)[keyof typeof productTags]
>;
export type CategoryTag = ReturnType<
  (typeof categoryTags)[keyof typeof categoryTags]
>;
export type BrandTag = ReturnType<(typeof brandTags)[keyof typeof brandTags]>;
export type SellerTag = ReturnType<
  (typeof sellerTags)[keyof typeof sellerTags]
>;
export type StoreTag = ReturnType<(typeof storeTags)[keyof typeof storeTags]>;
export type ReviewTag = ReturnType<
  (typeof reviewTags)[keyof typeof reviewTags]
>;
export type CouponTag = ReturnType<
  (typeof couponTags)[keyof typeof couponTags]
>;
export type SearchTag = ReturnType<
  (typeof searchTags)[keyof typeof searchTags]
>;
