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

export type SouqCategoryNode = SouqTaxonomyRow & {
  directCount: number;
  totalCount: number;
  children: SouqCategoryNode[];
};
