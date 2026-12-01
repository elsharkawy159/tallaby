export type SouqSort = "relevance" | "newest" | "price_asc" | "price_desc" | "best_selling" | "top_rated";

export type SouqQuery = {
  /** Trimmed, at most 64 characters, null when empty. */
  q: string | null;
  /**
   * Department scope of a search (the header's scope select, `?dept=<slug>`):
   * a category slug, trimmed, at most 100 characters, null when absent or
   * malformed. Only the search page applies it (as a category scope).
   */
  dept: string | null;
  /** Store subdomains, lowercased, at most 10, deduplicated. */
  stores: string[];
  /** Whole EGP, 0 or more. */
  priceMin: number | null;
  /** Swapped with priceMin when smaller. */
  priceMax: number | null;
  minRating: 3 | 4 | null;
  onSale: boolean;
  inStock: boolean;
  sort: SouqSort;
  /** 1 to SOUQ_MAX_PAGE. */
  page: number;
};

export type SouqTaxonomyRow = {
  id: string;
  parentId: string | null;
  slug: string;
  name: string | null;
  nameAr: string | null;
  imageUrl: string | null;
};

/** A category's photo: its own `image_url` (categories bucket), else a product photo. */
export type SouqCategoryImage = { key: string; bucket: "categories" | "products" };

/** The first-added listed product with a usable photo directly in one category. */
export type SouqCategoryFirstPhoto = { imageKey: string; createdAt: number; productId: string };

export type SouqCategoryNode = SouqTaxonomyRow & {
  directCount: number;
  totalCount: number;
  /**
   * `imageUrl` when set, else the photo of the first product added to this
   * category's subtree (oldest `created_at` among listed products; owner,
   * 2026-12-02, F-118d), else null.
   */
  image: SouqCategoryImage | null;
  children: SouqCategoryNode[];
};
