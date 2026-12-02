/**
 * The public view of a store product on its Souq page (F-118d). Built on the
 * server from the store's own product read and passed to the Souq product
 * components, so only these fields reach the client (rule 5: no seller id,
 * no stock movements, no review authors).
 */
import { normalizeMinOrderQuantity } from "@workspace/lib/orders/min-order-quantity";
import { getDefaultProductVariant, inSellerOrder } from "@/lib/product-variants";
import { getVariantImageUrls } from "@/lib/variant-images";
import { getVariantDisplayFields } from "@/lib/variant-localized";
import { LOW_STOCK_THRESHOLD, productBelowMinimum, productPricing } from "@/components/product-page/product-page.lib";
import type { Product } from "@/components/product-page/product-page.types";
import { souqImageSrc, type SouqImageSrc } from "./souq-image.lib";
import type { SouqLocale } from "./souq-links.lib";

/** Stock as the store's own page reads it. */
export type SouqStockState = { kind: "out" } | { kind: "low"; count: number } | { kind: "in" };

export type SouqBuyOption = {
  /** Null for a product without variants. */
  id: string | null;
  label: string;
  price: number;
  listPrice: number | null;
  discountPercent: number | null;
  stock: SouqStockState;
  /** The most the shopper can pick (stock and the seller's maximum); null = no limit. */
  maxQuantity: number | null;
  /** The variant's own photos (usable only); empty = the gallery shows the product's photos. */
  images: SouqImageSrc[];
};

export type SouqProductView = {
  title: string;
  /**
   * The product's own photos (usable only), or every variant photo when the
   * product has none; empty = the gallery shows the placeholder. A variant
   * with photos of its own shows those instead (`SouqBuyOption.images`), as
   * the store's own page does.
   */
  images: SouqImageSrc[];
  descriptionHtml: string | null;
  bulletPoints: string[];
  options: SouqBuyOption[];
  defaultOptionIndex: number;
  minQuantity: number;
  rating: { average: number; count: number; stars: [number, number, number, number, number] } | null;
};

/** A sale whose end has passed is no sale (the Souq card's rule). */
function livePrice(price: number, listPrice: number | null, endsAt: string | null, now: number) {
  const ended = endsAt != null && !Number.isNaN(Date.parse(endsAt)) && Date.parse(endsAt) <= now;
  const list = listPrice != null && listPrice > price ? listPrice : null;
  if (ended && list != null) return { price: list, listPrice: null };
  return { price, listPrice: ended ? null : list };
}

function stockState(stock: number, available: boolean): SouqStockState {
  if (!available || !(stock > 0)) return { kind: "out" };
  if (Number.isFinite(stock) && stock <= LOW_STOCK_THRESHOLD) return { kind: "low", count: stock };
  return { kind: "in" };
}

function variantLabel(variant: NonNullable<Product["productVariants"]>[number], locale: SouqLocale): string {
  const fields = getVariantDisplayFields(variant, locale);
  const parts = [fields.option1, fields.option2, fields.option3]
    .map((option) => option?.trim().replace(/^[^:]{1,40}:\s*/, ""))
    .filter((option): option is string => Boolean(option));
  return parts.join(" / ") || fields.title?.trim() || variant.title?.trim() || "";
}

const imageKeys = (value: unknown): string[] =>
  (Array.isArray(value) ? value : value ? [value] : []).flatMap((entry) => {
    if (typeof entry === "string" && entry.trim()) return [entry];
    if (entry && typeof entry === "object" && typeof (entry as { url?: unknown }).url === "string") return [(entry as { url: string }).url];
    return [];
  });

const usableImages = (keys: string[]): SouqImageSrc[] =>
  [...new Set(keys)].map((key) => souqImageSrc(key)).filter((image): image is SouqImageSrc => image !== null);

export function souqProductView(product: Product, locale: SouqLocale, now = Date.now()): SouqProductView {
  const belowMinimum = productBelowMinimum(product);
  const sellerMax = product.maxOrderQuantity != null && product.maxOrderQuantity > 0 ? product.maxOrderQuantity : null;
  const variants = inSellerOrder(product.productVariants ?? []);

  const option = (variant: (typeof variants)[number] | null): SouqBuyOption => {
    const pricing = productPricing(product, variant);
    const { price, listPrice } = livePrice(pricing.price, pricing.listPrice, pricing.discountEndsAt, now);
    const stock = stockState(pricing.stock, product.status === "active" && !belowMinimum);
    const stockMax = Number.isFinite(pricing.stock) ? Math.max(0, pricing.stock) : null;
    const maxQuantity = stockMax == null ? sellerMax : sellerMax == null ? stockMax : Math.min(stockMax, sellerMax);
    return {
      id: variant?.id ?? null,
      label: variant ? variantLabel(variant, locale) : "",
      price,
      listPrice,
      discountPercent: listPrice != null && listPrice > 0 ? Math.round(((listPrice - price) / listPrice) * 100) : null,
      stock,
      maxQuantity,
      images: variant ? usableImages(getVariantImageUrls(variant)) : [],
    };
  };

  const options = variants.length > 0 ? variants.map(option) : [option(null)];
  const defaultId = getDefaultProductVariant(variants)?.id ?? null;
  const defaultOptionIndex = Math.max(0, options.findIndex((o) => o.id === defaultId));

  const own = usableImages(imageKeys(product.images));
  const images = own.length > 0 ? own : usableImages(variants.flatMap((v) => getVariantImageUrls(v)));

  const bulletPoints = Array.isArray(product.bulletPoints)
    ? product.bulletPoints.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
    : [];

  const stars: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const review of product.reviews ?? []) {
    const r = Math.round(Number(review.rating));
    if (r >= 1 && r <= 5) stars[5 - r]! += 1;
  }
  const count = Number(product.reviewCount ?? 0);
  const average = Number(product.averageRating ?? 0);

  return {
    title: product.title,
    images,
    descriptionHtml: product.descriptionHtml ?? null,
    bulletPoints,
    options,
    defaultOptionIndex,
    minQuantity: normalizeMinOrderQuantity(product.minOrderQuantity),
    rating: count > 0 && average > 0 ? { average, count, stars } : null,
  };
}
