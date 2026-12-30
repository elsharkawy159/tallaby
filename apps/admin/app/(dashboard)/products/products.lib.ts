import { getPriceFinal, parsePriceJson } from "@workspace/lib";
import { PRODUCT_ADDED_VIA, type ProductAddedVia } from "@workspace/lib/products/added-via";
import type { z } from "zod";
import type { PillTone } from "@/components/admin-ui/status";
import { ecommerceBaseUrl } from "@/lib/site-urls";

import type { productSchema } from "../_lib/validations/product-schema";
import type {
  InventorySummary,
  ParsedProductPrice,
  ProductDetailView,
  ProductInventoryRow,
  ProductRatingSummary,
  ProductRaw,
  ProductReviewRow,
  ProductTranslationRow,
  ProductVariantRow,
  StockLevel,
  ProductStatus,
  ReviewStatus,
} from "./products.types";

type ProductFormData = z.infer<typeof productSchema>;

const DEFAULT_LOCALE = "en";
export const LOW_STOCK_THRESHOLD = 10;
export const PRODUCT_STATUSES = ["draft", "pending", "active", "rejected"] as const;

/** Where a stock number stands. A product that doesn't count its stock is never low or out. */
export function stockLevel(stock: number, trackStock: boolean): StockLevel {
  if (!trackStock) return "not_tracked";
  if (stock <= 0) return "out_of_stock";
  return stock < LOW_STOCK_THRESHOLD ? "low_stock" : "in_stock";
}

export const STOCK_LEVELS: Record<StockLevel, { label: string; tone: PillTone; text: string }> = {
  in_stock: { label: "In stock", tone: "success", text: "text-success" },
  low_stock: { label: "Low stock", tone: "warning", text: "text-accent-ink" },
  out_of_stock: { label: "Out of stock", tone: "danger", text: "text-destructive-foreground" },
  not_tracked: { label: "Not tracked", tone: "neutral", text: "text-muted-foreground" },
};

export function getEnTranslation(
  product: ProductRaw
): ProductTranslationRow | undefined {
  const translations = (
    product as ProductRaw & { productTranslations?: ProductTranslationRow[] }
  ).productTranslations;
  return translations?.find((t) => t.locale === DEFAULT_LOCALE);
}

export function parseProductPrice(price: unknown): ParsedProductPrice {
  const parsed = parsePriceJson(price);
  return { base: parsed.base, list: parsed.list, final: parsed.final };
}

export function parseProductImages(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  return images.filter((img): img is string => typeof img === "string" && img.length > 0);
}

export function getStorefrontBaseUrl(): string {
  return ecommerceBaseUrl();
}

export function getStorefrontProductUrl(slug: string | null | undefined): string | null {
  if (!slug) return null;
  return `${getStorefrontBaseUrl()}/products/${slug}`;
}

/** A product's page on its own store; null when the store or the slug is missing. */
export function storefrontProductUrl(
  origin: string | null | undefined,
  slug: string | null | undefined
): string | null {
  return origin && slug ? `${origin}/products/${encodeURIComponent(slug)}` : null;
}

export const PRODUCT_FLAGS = [
  ["isFeatured", "Featured"],
  ["isTrending", "Trending"],
  ["isSeasonal", "Seasonal"],
  ["sponsored", "Sponsored"],
  ["isPlatformChoice", "Platform choice"],
  ["isMostSelling", "Best seller"],
  ["freeDelivery", "Free delivery"],
] as const;

/** The question before every waiting product is approved at once. */
export function approveAllQuestion(pending: number): { title: string; description: string } {
  return {
    title: pending === 1 ? "Publish 1 product?" : `Publish ${pending.toLocaleString("en-US")} products?`,
    description:
      "Every product waiting for approval becomes active and shows in its store at once. This covers all sellers, whatever the filters on this page.",
  };
}

export function mapVariants(raw: ProductRaw): ProductVariantRow[] {
  const variants = raw.productVariants ?? [];

  return variants.map((variant) => ({
    id: String(variant.id),
    sku: (variant.sku as string | null) ?? null,
    title: (variant.title as string | null) ?? null,
    price: getPriceFinal(variant.price),
    stock: variant.stock ? parseInt(String(variant.stock), 10) : 0,
    imageUrl: (variant.imageUrl as string | null) ?? null,
    option1: (variant.option1 as string | null) ?? null,
    option2: (variant.option2 as string | null) ?? null,
    option3: (variant.option3 as string | null) ?? null,
    position: variant.position ? parseInt(String(variant.position), 10) : 1,
  }));
}

export function mapReviews(raw: ProductRaw): ProductReviewRow[] {
  type RawReview = {
    id: string;
    userId: string | null;
    source: string | null;
    reviewerName: string | null;
    orderId: string | null;
    orderItemId: string | null;
    rating: number;
    title: string | null;
    comment: string | null;
    images: unknown;
    isVerifiedPurchase: boolean | null;
    isAnonymous: boolean | null;
    status: string | null;
    helpfulCount: number | null;
    unhelpfulCount: number | null;
    reportCount: number | null;
    createdAt: string | null;
    user?: {
      fullName?: string | null;
      email?: string | null;
    } | null;
  };

  const reviews = (raw.reviews ?? []) as RawReview[];

  return reviews.map((review) => {
    const images = Array.isArray(review.images)
      ? review.images.filter((img): img is string => typeof img === "string")
      : [];

    const status = (review.status ?? "pending") as ReviewStatus;

    return {
      id: review.id,
      userId: review.userId,
      userName: review.isAnonymous
        ? "Anonymous"
        : (review.reviewerName ?? review.user?.fullName ?? "Unknown"),
      addedBySeller: review.source === "seller",
      userEmail: review.user?.email ?? "",
      orderId: review.orderId,
      orderItemId: review.orderItemId,
      rating: review.rating,
      title: review.title,
      comment: review.comment,
      images,
      isVerifiedPurchase: review.isVerifiedPurchase ?? false,
      isAnonymous: review.isAnonymous ?? false,
      status,
      helpfulCount: review.helpfulCount ?? 0,
      unhelpfulCount: review.unhelpfulCount ?? 0,
      reportCount: review.reportCount ?? 0,
      createdAt: review.createdAt,
    };
  });
}

export function computeProductRatingSummary(
  reviews: ProductReviewRow[],
  storedAverage: number | null | undefined,
  storedCount: number | null | undefined
): ProductRatingSummary {
  const approved = reviews.filter((review) => review.status === "approved");

  if (approved.length > 0) {
    const averageRating =
      approved.reduce((sum, review) => sum + review.rating, 0) / approved.length;

    return {
      averageRating,
      reviewCount: approved.length,
      totalReviewCount: reviews.length,
    };
  }

  if (reviews.length > 0) {
    return {
      averageRating: 0,
      reviewCount: 0,
      totalReviewCount: reviews.length,
    };
  }

  const reviewCount = storedCount ?? 0;
  const averageRating =
    reviewCount > 0 && storedAverage != null
      ? parseFloat(String(storedAverage))
      : 0;

  return {
    averageRating,
    reviewCount,
    totalReviewCount: reviewCount,
  };
}

export function buildInventoryRows(
  product: Pick<ProductRaw, "id" | "sku" | "quantity" | "trackStock">,
  variants: ProductVariantRow[]
): ProductInventoryRow[] {
  if (variants.length > 0) {
    return variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku ?? "—",
      variantName: variant.title ?? "Untitled variant",
      options: [variant.option1, variant.option2, variant.option3].filter((option): option is string => Boolean(option)),
      price: variant.price,
      position: variant.position,
      quantity: variant.stock,
      status: stockLevel(variant.stock, product.trackStock),
    }));
  }

  const quantity = Number(product.quantity ?? 0);
  return [
    {
      id: product.id,
      sku: product.sku ?? "—",
      variantName: "Whole product",
      options: [],
      price: null,
      position: null,
      quantity,
      status: stockLevel(quantity, product.trackStock),
    },
  ];
}

export function computeInventorySummary(
  trackStock: boolean,
  variantCount: number,
  rows: ProductInventoryRow[]
): InventorySummary {
  return {
    trackStock,
    totalVariants: variantCount,
    totalQuantity: rows.reduce((sum, row) => sum + row.quantity, 0),
    lowStock: rows.filter((row) => row.status === "low_stock").length,
    outOfStock: rows.filter((row) => row.status === "out_of_stock").length,
  };
}

/** `getProductById` answers a missing product and a failed read the same way; only the first is a 404. */
export function productNotFound(result: { success: boolean; error?: string }): boolean {
  return !result.success && result.error === "Product not found";
}

export function transformProductForDetail(product: ProductRaw): ProductDetailView {
  // A product with only an Arabic text shows that one, as the list does.
  const enTranslation = getEnTranslation(product) ?? product.productTranslations[0];
  const { base, list, final } = parseProductPrice(product.price);
  const bulletPoints = Array.isArray(enTranslation?.bulletPoints)
    ? (enTranslation.bulletPoints as string[])
    : [];
  const variants = mapVariants(product);
  const slug = enTranslation?.slug ?? null;

  const brand = product.brand
    ? {
        id: product.brand.id,
        name: product.brand.name || "Unknown",
      }
    : null;

  const mainCategory = product.category
    ? {
        id: product.category.id,
        name: product.category.name || "Unknown",
      }
    : null;

  const seller = product.seller
    ? {
        id: product.seller.id,
        businessName: product.seller.businessName ?? null,
        displayName: product.seller.displayName ?? null,
      }
    : null;

  const reviews = mapReviews(product);
  const ratingSummary = computeProductRatingSummary(
    reviews,
    product.averageRating,
    product.reviewCount
  );
  const inventoryRows = buildInventoryRows(product, variants);
  const inventorySummary = computeInventorySummary(product.trackStock, variants.length, inventoryRows);

  return {
    id: product.id,
    title: enTranslation?.title || "Untitled product",
    slug,
    description: enTranslation?.description ?? null,
    bulletPoints,
    sku: product.sku ?? null,
    basePrice: base,
    listPrice: list,
    finalPrice: final,
    averageRating: ratingSummary.averageRating,
    reviewCount: ratingSummary.reviewCount,
    totalReviewCount: ratingSummary.totalReviewCount,
    brand,
    seller,
    storeId: product.storeId,
    mainCategory,
    status: product.status ?? "pending",
    isPlatformChoice: product.isPlatformChoice ?? false,
    isMostSelling: product.isMostSelling ?? false,
    isFeatured: product.isFeatured ?? false,
    isTrending: product.isTrending ?? false,
    isSeasonal: product.isSeasonal ?? false,
    sponsored: product.sponsored ?? false,
    freeDelivery: product.freeDelivery ?? false,
    directCheckout: product.directCheckout,
    aiSource: product.aiSource ?? null,
    aiAssistedAt: product.aiAssistedAt ?? null,
    addedVia: PRODUCT_ADDED_VIA.find((via) => via === product.addedVia) ?? null,
    metaTitle: enTranslation?.metaTitle ?? null,
    metaDescription: enTranslation?.metaDescription ?? null,
    images: parseProductImages(product.images),
    reviews,
    inventoryRows,
    inventorySummary,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function transformProductForForm(product: ProductRaw): Partial<ProductFormData> {
  const enTranslation = getEnTranslation(product);
  const { base, list, final } = parseProductPrice(product.price);
  const bulletPoints = Array.isArray(enTranslation?.bulletPoints)
    ? (enTranslation.bulletPoints as string[])
    : [];

  const dimensions = product.dimensions as ProductFormData["dimensions"] | null;

  const variants = (product.productVariants ?? []).map((variant) => ({
    id: variant.id,
    title: variant.title ?? "",
    sku: variant.sku ?? "",
    price: getPriceFinal(variant.price),
    stock: variant.stock ?? 0,
    imageUrl: variant.imageUrl ?? undefined,
    option1: variant.option1 ?? undefined,
    option2: variant.option2 ?? undefined,
    option3: variant.option3 ?? undefined,
    barCode: variant.barCode ?? undefined,
    position: variant.position ?? 1,
  }));

  return {
    title: enTranslation?.title,
    slug: enTranslation?.slug ?? undefined,
    description: enTranslation?.description || undefined,
    bulletPoints: bulletPoints.length > 0 ? bulletPoints : [],
    brandId: product.brandId || "",
    categoryId: product.categoryId,
    sku: product.sku ?? undefined,
    basePrice: base,
    listPrice: list ?? undefined,
    finalPrice: final,
    quantity: product.quantity ? parseInt(String(product.quantity), 10) : 0,
    images: parseProductImages(product.images),
    status: product.status ?? "pending",
    isPlatformChoice: product.isPlatformChoice ?? false,
    isBestSeller: product.isMostSelling ?? false,
    isFeatured: product.isFeatured ?? false,
    isTrending: product.isTrending ?? false,
    isSeasonal: product.isSeasonal ?? false,
    sponsored: product.sponsored ?? false,
    freeDelivery: product.freeDelivery ?? false,
    condition: product.condition ?? "new",
    conditionDescription: product.conditionDescription ?? undefined,
    fulfillmentType: product.fulfillmentType ?? "seller_fulfilled",
    handlingTime: product.handlingTime
      ? parseInt(String(product.handlingTime), 10)
      : 1,
    maxOrderQuantity: product.maxOrderQuantity ?? undefined,
    taxClass:
      (product.taxClass as ProductFormData["taxClass"] | null) ?? "standard",
    dimensions: dimensions ?? undefined,
    variants: variants.length > 0 ? variants : undefined,
    metaTitle: enTranslation?.metaTitle ?? undefined,
    metaDescription: enTranslation?.metaDescription ?? undefined,
    locale: "en",
  };
}

/** How a product was added (0199) → admin label. */
export const ADDED_VIA_LABELS: Record<ProductAddedVia, string> = {
  manual: "Manual",
  url: "URL",
  ai: "AI",
  file: "File",
  shopify: "Shopify",
  api: "API",
  supplier: "Supplier",
};

/** `products.ai_source` (0112) → admin label; null = not made with AI. */
export const AI_SOURCE_LABELS: Record<string, string> = {
  autofill_add: "Added with AI",
  autofill_edit: "Edited with AI",
};

export function aiSourceLabel(source: string | null | undefined): string | null {
  return source ? (AI_SOURCE_LABELS[source] ?? "AI") : null;
}

export function canApproveProduct(status: ProductStatus): boolean {
  return status === "pending" || status === "rejected";
}

export function canRejectProduct(status: ProductStatus): boolean {
  return status === "pending";
}

export function statusChangeMessage(status: ProductStatus): string {
  if (status === "active") return "Product approved";
  return status === "rejected" ? "Product rejected" : "Product status updated";
}
