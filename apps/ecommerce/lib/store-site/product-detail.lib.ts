import type { ProductDetail, ProductVariantDetail } from "@workspace/store-sections/render";
import { isRichTextEmpty, sanitizeRichTextHtml } from "@workspace/tiptap/sanitize";
import { plainTextToRichText } from "@workspace/tiptap/plain-text";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { pricingDiscountPercent, productHasFreeDelivery, productPricing } from "@/components/product-page/product-page.lib";
import type { Product } from "@/components/product-page/product-page.types";
import type { ProductLocale } from "@/lib/product-translations";
import { inSellerOrder } from "@/lib/product-variants";
import { getVariantColor } from "@/lib/variant-colors";
import { getVariantImageUrls } from "@/lib/variant-images";
import { buysWithoutCart } from "@workspace/lib/products/page-options";
import { getVariantDisplayFields } from "@/lib/variant-localized";
import { categoryTrail } from "./category-landing.lib";
import { storeBrandHref, storeBrandName } from "./store-brands.lib";
import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";

/**
 * The store product page's product (`ctx.product`, template product page
 * spec §5.2), from the storefront's `Product`. Built on the server: the
 * rich content is sanitised here, as today's `ProductContent` does, since
 * the renderer prints `contentHtml` as is.
 */

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim().length > 0) : [];

const productImage = (path: string) => getPublicUrl(path, "products") || null;

function variantDetail(product: Product, variant: NonNullable<Product["productVariants"]>[number], locale: ProductLocale): ProductVariantDetail {
  const display = getVariantDisplayFields(variant, locale);
  const options = [display.option1, display.option2, display.option3].filter(Boolean);
  const pricing = productPricing(product, variant);
  const image = getVariantImageUrls(variant)[0];
  return {
    id: variant.id,
    label: display.title || variant.title || options.join(" ") || "",
    color: getVariantColor(variant, locale)?.hex ?? null,
    image: image ? productImage(image) : null,
    price: pricing.price,
    compareAtPrice: pricing.listPrice,
    quantity: pricing.stock,
  };
}

type CategoryName = { key: string; name: string | null; nameAr: string | null; translations?: Record<string, string> | null };
/** A store category, with the categories it sits in, from the main one down (F-95, F-125); none for a main category. */
type StoreCategoryRef = CategoryName & { parents?: CategoryName[] };

/**
 * The store category (`StorefrontCategory`, its catalog filter
 * `/products?category=<key>`) the product sits in, by the rule of
 * `storeCategoryGroups`: its seller category; unlinked, the seller category
 * picked from its Tallaby category, else the Tallaby root group holding it.
 * Without that list, a root category is its own key (slug, else id, no
 * name); a sub-category then has none, since its root is not known here.
 * One that sits in others carries them as `parents`, from the main one down.
 */
export function storeCategoryOf(
  product: Pick<Product, "sellerCategoryId"> & { category: Pick<NonNullable<Product["category"]>, "id" | "slug" | "parentId"> | null | undefined },
  storeCategories: readonly (CategoryName & {
    sellerCategoryId: string | null;
    sourceCategoryId: string | null;
    categoryIds: readonly string[];
    parentKey?: string | null;
  })[],
): StoreCategoryRef | null {
  const { sellerCategoryId, category } = product;
  const own = sellerCategoryId
    ? storeCategories.find((c) => c.sellerCategoryId === sellerCategoryId)
    : category &&
      (storeCategories.find((c) => c.sellerCategoryId && c.sourceCategoryId === category.id) ??
        storeCategories.find((c) => !c.sellerCategoryId && c.categoryIds.includes(category.id)));
  if (own) {
    const parents = categoryTrail(own.key, storeCategories)
      .slice(0, -1)
      .map(({ key, name, nameAr, translations }) => ({ key, name, nameAr, ...(translations && { translations }) }));
    return { key: own.key, name: own.name, nameAr: own.nameAr, ...(own.translations && { translations: own.translations }), ...(parents.length > 0 && { parents }) };
  }
  if (!category || category.parentId) return null;
  return { key: category.slug || category.id, name: null, nameAr: null };
}

/**
 * The brand the product page shows: the seller's own brand (in the page's
 * language, its logo from the `sellers` bucket) when it is this seller's,
 * else the Tallaby brand (logo from the `brands` bucket). The seller's brand
 * links to the catalog filtered by it when it is one of `storeBrandIds` (the
 * store's brands with products, `getStorefrontBrands`); a Tallaby brand stays
 * plain text, since the storefront has no filter for it.
 */
function productBrand(
  product: Product,
  locale: ProductLocale,
  storeBrandIds?: ReadonlySet<string>,
  storeDefault?: string,
): Pick<ProductDetail, "brand" | "brandLogo" | "brandHref"> {
  const own = product.sellerBrand && product.sellerBrand.sellerId === product.sellerId ? product.sellerBrand : null;
  const ownName = own ? storeBrandName(own, locale, storeDefault) : "";
  if (own && ownName) {
    return {
      brand: ownName,
      brandLogo: own.logoUrl ? getPublicUrl(own.logoUrl, "sellers") || null : null,
      ...(storeBrandIds?.has(own.id) && { brandHref: storeBrandHref(own.id) }),
    };
  }
  const name = product.brand?.name?.trim();
  if (!name) return { brand: null, brandLogo: null };
  return { brand: name, brandLogo: product.brand?.logoUrl ? getPublicUrl(product.brand.logoUrl, "brands") || null : null };
}

export function toProductDetail(
  product: Product,
  locale: ProductLocale,
  /**
   * `storeCategory`: its store category (`storeCategoryOf`), for the breadcrumb name and link.
   * `storeBrandIds`: the store's brands with products (`getStorefrontBrands`), for the brand link.
   * `storeDefault`: the store's default language, read by a store language other than Arabic and English (F-144a).
   */
  { storeCategory, storeBrandIds, storeDefault }: { storeCategory?: StoreCategoryRef | null; storeBrandIds?: ReadonlySet<string>; storeDefault?: string } = {},
): ProductDetail {
  const pricing = productPricing(product, null);
  // As the gallery (ProductHero): a list of paths, or a single path.
  const images = strings(typeof product.images === "string" ? [product.images] : product.images).map(productImage).filter((url): url is string => Boolean(url));
  const variants = inSellerOrder(product.productVariants ?? []).map((variant) => variantDetail(product, variant, locale));
  // Total stock: what the variants hold when there are variants, else the product's own count.
  const quantity = variants.length ? variants.reduce((sum, v) => sum + Math.max(0, v.quantity), 0) : Math.max(0, pricing.stock);
  const content = product.content ?? "";
  // The store category's own name when it has one, else the Tallaby category's.
  const named = storeCategory?.name || storeCategory?.nameAr ? storeCategory : product.category;
  const pick = (c: CategoryName) => taxonomyName(c, locale, storeDefault) ?? "";
  const parents = (storeCategory?.parents ?? []).filter((c) => pick(c));
  const category = product.category
    ? {
        id: product.category.id,
        name: (named ? taxonomyName(named, locale, storeDefault) : null) ?? "",
        // The storefront catalog filtered to it, as the store's category lists link (catalog.server.ts).
        ...(storeCategory && { href: `/products?category=${encodeURIComponent(storeCategory.key)}` }),
        // Store › main category › … › its own category (F-95, F-125).
        ...(parents.length > 0 && { parents: parents.map((c) => ({ name: pick(c), href: `/products?category=${encodeURIComponent(c.key)}` })) }),
      }
    : null;

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    href: `/products/${product.slug}`,
    image: images[0] ?? null,
    price: pricing.price,
    compareAtPrice: pricing.listPrice,
    rating: product.averageRating != null ? Number(product.averageRating) : null,
    inStock: product.status === "active" && quantity > 0,
    trending: product.isTrending === true,
    seasonal: product.isSeasonal === true,
    // Plain text and sanitised HTML, as mergeProductWithTranslation builds them.
    description: product.description?.trim() ? product.description : null,
    descriptionHtml: product.description?.trim()
      ? (product.descriptionHtml ?? sanitizeRichTextHtml(plainTextToRichText(product.description)))
      : null,
    contentHtml: isRichTextEmpty(content) ? null : sanitizeRichTextHtml(content),
    bulletPoints: strings(product.bulletPoints),
    images,
    discountPercent: pricingDiscountPercent(product, null, pricing),
    discountEndsAt: pricing.listPrice != null ? pricing.discountEndsAt : null,
    quantity,
    directCheckout: buysWithoutCart(product),
    liveViews: product.showLiveViews === true,
    lowStockAlert: product.showLowStockBadge === true ? { show: true, threshold: product.lowStockThreshold ?? null } : null,
    // A digital product (F-108b): no stock, delivery or shipping parts.
    ...(product.productType === "digital" && { digital: true }),
    variants,
    reviewCount: Number(product.reviewCount ?? 0),
    // With no reviews and no questions the reviews section is not drawn (productSectionEmpty).
    questionCount: Array.isArray(product.productQuestions) ? product.productQuestions.length : 0,
    ...productBrand(product, locale, storeBrandIds, storeDefault),
    category,
    seller: {
      name: product.seller?.displayName ?? "",
      rating: product.seller?.storeRating != null ? Number(product.seller.storeRating) : null,
      ratingCount: Number(product.seller?.totalRatings ?? 0),
      freeDelivery: productHasFreeDelivery(product),
    },
  };
}
