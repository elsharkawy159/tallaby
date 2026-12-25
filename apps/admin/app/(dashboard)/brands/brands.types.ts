export type Locale = "en" | "ar";

export interface Brand {
  id: string;
  name: string;
  nameAr?: string | null;
  slug: string;
  slugAr?: string | null;
  logoUrl: string | null;
  description: string | null;
  descriptionAr?: string | null;
  website: string | null;
  isVerified: boolean | null;
  isOfficial: boolean | null;
  averageRating: number | null;
  reviewCount: number | null;
  productCount: number | null;
  locale?: Locale | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface BrandsPageProps {
  /** Next.js 16 passes searchParams as a Promise; it must be awaited. */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
