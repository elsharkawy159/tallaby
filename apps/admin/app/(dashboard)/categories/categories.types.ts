import type { RawSearchParams } from "../_components/data-table/search-params";

export type Locale = "en" | "ar";

export interface Category {
  id: string;
  name: string | null;
  nameAr?: string | null;
  slug: string | null;
  parentId: string | null;
  level: number | null;
  /** "physical" | "digital" (0191, F-108e). */
  productKind?: string | null;
  imageUrl: string | null;
  /** Products in it and in everything under it. */
  productCount: number;
  childrenCount: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface CategoriesPageProps {
  searchParams: Promise<RawSearchParams>;
}
