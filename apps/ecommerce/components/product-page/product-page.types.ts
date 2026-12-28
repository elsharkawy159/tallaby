import type {
  products,
  brands,
  categories,
  reviews,
  reviewVotes,
  reviewComments,
  productQuestions,
  productAnswers,
  users,
  sellers,
  sellerProductBrands,
  productVariants,
} from "@workspace/db";
import type { MergedProduct } from "@/lib/product-translations";
import type { BundleContentItem } from "@workspace/lib/products/bundles";

export interface ProductPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

// Type based on actual Drizzle query return with relations from getProductBySlug
export type Product = MergedProduct<typeof products.$inferSelect> & {
  title: string;
  description: string | null;
  content: string | null;
  bulletPoints: unknown;
  slug: string;
  brand: typeof brands.$inferSelect | null;
  /** The seller's own brand (`products.seller_brand_id`, 0068); absent where the query doesn't load it. */
  sellerBrand?: Pick<typeof sellerProductBrands.$inferSelect, "id" | "sellerId" | "name" | "nameAr" | "logoUrl"> | null;
  category: typeof categories.$inferSelect | null;
  seller: Pick<
    typeof sellers.$inferSelect,
    | "id"
    | "displayName"
    | "slug"
    | "storeRating"
    | "positiveRatingPercent"
    | "totalRatings"
    | "freeDelivery"
  > | null;
  productVariants?: Array<typeof productVariants.$inferSelect>;
  reviews?: Review[];
  productQuestions?: ProductQuestion[];
  relatedProducts?: Array<
    MergedProduct<typeof products.$inferSelect> & {
      brand: typeof brands.$inferSelect | null;
      productVariants?: Array<{
        id: string;
        localized?: unknown;
        option1?: string | null;
        option2?: string | null;
        option3?: string | null;
        images?: unknown;
        imageUrl?: string | null;
        position?: number | null;
      }>;
    }
  >;
  /** A bundle's items (0188, F-07f), for "What's in the bundle"; photos are public URLs. */
  bundleItems?: BundleContentItem[];
};

/** A review as the page gets it: never who bought (`user` is null when anonymous) or which order. */
export type Review = Pick<
  typeof reviews.$inferSelect,
  | "id"
  | "source"
  | "reviewerName"
  | "rating"
  | "title"
  | "comment"
  | "images"
  | "isVerifiedPurchase"
  | "isAnonymous"
  | "helpfulCount"
  | "unhelpfulCount"
  | "createdAt"
> & {
  user: Pick<typeof users.$inferSelect, "fullName" | "avatarUrl"> | null;
  reviewVotes?: Array<Pick<typeof reviewVotes.$inferSelect, "userId" | "isHelpful">>;
  reviewComments?: Array<
    Pick<typeof reviewComments.$inferSelect, "id" | "comment" | "isAnonymous" | "createdAt"> & {
      user: Pick<typeof users.$inferSelect, "fullName" | "avatarUrl"> | null;
    }
  >;
};

export type ProductQuestion = Pick<typeof productQuestions.$inferSelect, "id" | "question"> & {
  productAnswers?: Array<Pick<typeof productAnswers.$inferSelect, "id" | "answer">>;
};
