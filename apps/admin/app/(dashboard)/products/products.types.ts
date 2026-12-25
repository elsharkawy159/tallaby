import type { ProductAddedVia } from "@workspace/lib/products/added-via";
import type { getProductById } from "@/actions/products";
import type { getAdminProducts } from "@/actions/products-list";

export type ProductStatus = "draft" | "pending" | "active" | "rejected";

/** The numbers are only counted while the product tracks its stock. */
export type StockLevel = "in_stock" | "low_stock" | "out_of_stock" | "not_tracked";

export type ReviewStatus = "pending" | "approved" | "rejected" | "flagged";

export type ProductRaw = NonNullable<
  Awaited<ReturnType<typeof getProductById>>["data"]
>;

export interface ProductTranslationRow {
  locale: string;
  title: string;
  slug: string | null;
  description: string | null;
  bulletPoints: unknown;
  metaTitle: string | null;
  metaDescription: string | null;
}

export interface ParsedProductPrice {
  base: number;
  list: number | null;
  final: number;
}

export interface ProductVariantRow {
  id: string;
  sku: string | null;
  title: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  position: number;
}

export interface ProductReviewRow {
  id: string;
  userId: string | null;
  userName: string;
  /** Typed in by the seller in the product form (0111), not sent by a customer. */
  addedBySeller: boolean;
  userEmail: string;
  orderId: string | null;
  orderItemId: string | null;
  rating: number;
  title: string | null;
  comment: string | null;
  images: string[];
  isVerifiedPurchase: boolean;
  isAnonymous: boolean;
  status: ReviewStatus;
  helpfulCount: number;
  unhelpfulCount: number;
  reportCount: number;
  createdAt: string | null;
}

export interface ProductInventoryRow {
  id: string;
  sku: string;
  variantName: string;
  options: string[];
  /** Null on the one row of a product without variants. */
  price: number | null;
  position: number | null;
  quantity: number;
  status: StockLevel;
}

export interface InventorySummary {
  trackStock: boolean;
  totalVariants: number;
  totalQuantity: number;
  lowStock: number;
  outOfStock: number;
}

export interface SalesSummary {
  totalSales: number;
  revenue: number;
  lastMonthSales: number;
  lastMonthRevenue: number;
}

export interface ProductRatingSummary {
  /** Average of approved reviews (matches storefront). */
  averageRating: number;
  /** Count of approved reviews (matches storefront). */
  reviewCount: number;
  /** All reviews regardless of status (admin moderation view). */
  totalReviewCount: number;
}

export interface ProductDetailView {
  id: string;
  title: string;
  slug: string | null;
  description: string | null;
  bulletPoints: string[];
  sku: string | null;
  basePrice: number;
  listPrice: number | null;
  finalPrice: number;
  averageRating: number;
  reviewCount: number;
  totalReviewCount: number;
  brand: {
    id: string;
    name: string;
  } | null;
  seller: {
    id: string;
    businessName: string | null;
    displayName: string | null;
  } | null;
  storeId: string | null;
  mainCategory: {
    id: string;
    name: string;
  } | null;
  status: ProductStatus;
  isPlatformChoice: boolean;
  isMostSelling: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isSeasonal: boolean;
  sponsored: boolean;
  freeDelivery: boolean;
  directCheckout: boolean;
  /** 0112: "autofill_add" | "autofill_edit"; null = not made with AI. */
  aiSource: string | null;
  aiAssistedAt: string | null;
  /** 0199; null = added before it was recorded. */
  addedVia: ProductAddedVia | null;
  metaTitle: string | null;
  metaDescription: string | null;
  images: string[];
  reviews: ProductReviewRow[];
  inventoryRows: ProductInventoryRow[];
  inventorySummary: InventorySummary;
  createdAt: string | null;
  updatedAt: string | null;
}

export type AdminProductListItem = Extract<
  Awaited<ReturnType<typeof getAdminProducts>>,
  { success: true }
>["data"][number];

export interface ProductFilterOptions {
  categories: { value: string; label: string }[];
  brands: { value: string; label: string }[];
  /** Only the sellers in the URL; the filter searches the rest on the server. */
  sellers: { value: string; label: string }[];
}
