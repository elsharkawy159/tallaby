import { defaultLocalizedFields } from "../../add/add-product.schema";
import type { AddProductFormData } from "../../add/add-product.schema";
import {
  calculateDiscountFromFinalPrice,
  type SellerPricingSettings,
} from "@/lib/utils/product-pricing.lib";
import {
  reconstructVariantTypesFromVariants,
  type VariantLocalizedMap,
} from "@/lib/utils/variant-types.lib";
import { parsePriceJson } from "@workspace/lib";
import { TALLABY_SERVICES_ENABLED } from "@workspace/lib/fulfillment";
import { PAGE_OPTIONS_DEFAULTS } from "@workspace/lib/products/page-options";

type ProductForEdit = {
  id: string;
  categoryId: string;
  brandId: string | null;
  sellerCategoryId?: string | null;
  sellerBrandId?: string | null;
  sku: string | null;
  quantity: string | number;
  maxOrderQuantity: number | null;
  images: unknown;
  price: unknown;
  condition: string | null;
  conditionDescription: string | null;
  fulfillmentType: string | null;
  handlingTime: string | number | null;
  isPlatformChoice: boolean | null;
  isMostSelling: boolean | null;
  isFeatured: boolean | null;
  isTrending: boolean | null;
  isSeasonal: boolean | null;
  freeDelivery: boolean | null;
  taxClass: string | null;
  dimensions: unknown;
  localized: AddProductFormData["localized"];
  productVariants?: Array<{
    id: string;
    title: string;
    sku: string;
    price: unknown;
    discountEndsAt?: string | null;
    stock?: number;
    images?: string[] | null;
    imageUrl?: string | null;
    isDefault?: boolean | null;
    localized?: unknown;
    option1?: string | null;
    option2?: string | null;
    option3?: string | null;
    barCode?: string | null;
    position?: number | null;
    /** 0214 (F-150f). */
    weightGrams?: number | null;
  }>;
};

const parseDateOrNull = (value: unknown): Date | null => {
  if (!value || typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const safeNum = (v: unknown): number | undefined =>
  v != null && typeof v === "number" && Number.isFinite(v) ? v : undefined;

export function buildEditDefaultValues(
  product: ProductForEdit,
  sellerPricing?: SellerPricingSettings
): AddProductFormData {
  const priceObj =
    product.price && typeof product.price === "object"
      ? (product.price as Record<string, unknown>)
      : {};
  // parsePriceJson normalises the price the same way the storefront does, so
  // the editor shows the price customers see.
  const parsedPrice = parsePriceJson(product.price);
  const list = parsedPrice.list ?? (parsedPrice.base > 0 ? parsedPrice.base : 1);
  const final = parsedPrice.final > 0 ? parsedPrice.final : list;
  const base = parsedPrice.base > 0 ? parsedPrice.base : list;
  const discountValue = safeNum(priceObj.discountValue);
  const discountType =
    (priceObj.discountType as "amount" | "percent") ?? "percent";
  const quantity =
    typeof product.quantity === "string"
      ? parseInt(product.quantity, 10) || 0
      : typeof product.quantity === "number"
        ? product.quantity
        : 0;

  const images = Array.isArray(product.images)
    ? (product.images as string[]).filter(
        (x): x is string => typeof x === "string"
      )
    : [];

  const dimensions =
    product.dimensions && typeof product.dimensions === "object"
      ? (product.dimensions as Record<string, unknown>)
      : {};

  // By position: the query has no order, and the database returns recently updated rows last,
  // which moved the options' values and so the rows on each save.
  const rawVariants = [...(product.productVariants ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0)
  );
  const variantTypes = reconstructVariantTypesFromVariants(rawVariants);

  const variants = rawVariants.map((v) => {
    const isDefault = v.isDefault === true;
    const variantPrice = parsePriceJson(v.price);
    const variantFinal = variantPrice.final;
    const variantList = variantPrice.list ?? list;
    const variantDiscountType =
      variantPrice.discountType ?? discountType;
    const variantDiscountValue =
      variantPrice.discountValue ??
      (sellerPricing && !isDefault && variantFinal > 0
        ? calculateDiscountFromFinalPrice(
            variantList,
            variantFinal,
            variantDiscountType ?? undefined,
            sellerPricing
          )
        : discountValue ?? 0);
    const variantImages = isDefault
      ? images
      : Array.isArray(v.images)
        ? v.images.filter(
            (img): img is string => typeof img === "string" && img.length > 0
          )
        : v.imageUrl
          ? [v.imageUrl]
          : [];

    const localized =
      v.localized && typeof v.localized === "object" && !Array.isArray(v.localized)
        ? (v.localized as VariantLocalizedMap)
        : {
            en: {
              title: v.title ?? "",
              option1: v.option1 ?? undefined,
              option2: v.option2 ?? undefined,
              option3: v.option3 ?? undefined,
            },
            ar: {
              title: "",
              option1: undefined,
              option2: undefined,
              option3: undefined,
            },
          };

    return {
      id: v.id,
      title: (localized.en.title || v.title) ?? "",
      sku: v.sku ?? "",
      listPrice: isDefault ? list : variantList,
      discountValue: isDefault ? discountValue ?? 0 : variantDiscountValue,
      discountType: isDefault ? discountType : variantDiscountType,
      price: variantFinal,
      discountEndsAt: parseDateOrNull(v.discountEndsAt),
      stock: isDefault
        ? quantity
        : typeof v.stock === "number"
          ? v.stock
          : 0,
      isDefault,
      localized,
      images: variantImages,
      imageUrl: variantImages[0] ?? v.imageUrl ?? undefined,
      option1: localized.en.option1 ?? v.option1 ?? undefined,
      option2: localized.en.option2 ?? v.option2 ?? undefined,
      option3: localized.en.option3 ?? v.option3 ?? undefined,
      barCode: v.barCode ?? undefined,
      position: v.position ?? undefined,
      weightGrams: v.weightGrams ?? null,
    };
  });

  return {
    productUrl: "",
    categoryId: product.categoryId ?? "",
    brandId: product.brandId ?? undefined,
    sellerCategoryId: product.sellerCategoryId ?? "",
    sellerBrandId: product.sellerBrandId ?? "",
    sku: product.sku ?? "",
    quantity,
    maxOrderQuantity: product.maxOrderQuantity ?? undefined,
    dimensions: {
      length: safeNum(dimensions.length),
      width: safeNum(dimensions.width),
      height: safeNum(dimensions.height),
      weight: safeNum(dimensions.weight),
      unit: (dimensions.unit as "cm" | "in") ?? "cm",
      weightUnit: (dimensions.weightUnit as "kg" | "g" | "lb") ?? "kg",
    },
    images: images.length > 0 ? images : [],
    price: {
      base,
      list,
      discountValue,
      discountType,
      final: final >= 0.01 ? final : list,
      discountEndsAt: parseDateOrNull(priceObj.discountEndsAt),
    },
    // Filled from loadProductCost by the edit page (F-183b).
    cost: null,
    condition: (product.condition as AddProductFormData["condition"]) ?? "new",
    conditionDescription: product.conditionDescription ?? "",
    // Tallaby fulfils nothing yet: a Tallaby-fulfilled product is saved back as the seller's.
    fulfillmentType:
      product.fulfillmentType === "platform_fulfilled" && !TALLABY_SERVICES_ENABLED
        ? "seller_fulfilled"
        : ((product.fulfillmentType as AddProductFormData["fulfillmentType"]) ?? "seller_fulfilled"),
    handlingTime:
      typeof product.handlingTime === "string"
        ? parseInt(product.handlingTime, 10) || 1
        : (product.handlingTime ?? 1),
    isPlatformChoice: product.isPlatformChoice ?? false,
    isMostSelling: product.isMostSelling ?? false,
    isFeatured: product.isFeatured ?? false,
    isTrending: product.isTrending ?? false,
    isSeasonal: product.isSeasonal ?? false,
    freeDelivery: product.freeDelivery ?? false,
    taxClass:
      (product.taxClass as AddProductFormData["taxClass"]) ?? "standard",
    notes: "",
    // Filled from loadProductSocialProof by the edit page.
    showLiveViews: false,
    trackStock: true,
    showLowStockBadge: false,
    lowStockThreshold: null,
    minOrderQuantity: 1,
    preorderEnabled: false,
    preorderShipsAt: null,
    preorderShipsInDays: null,
    hideWhenOutOfStock: false,
    videos: [],
    pageOptions: PAGE_OPTIONS_DEFAULTS,
    directCheckout: false,
    hideFromListings: false,
    sellerReviews: [],
    // Filled from products.customer_fields by the edit page (F-91).
    customerFields: [],
    // Filled from loadProductDigital by the edit page (F-108a).
    productType: "physical",
    digitalFiles: [],
    variantTypes,
    variants,
    localized: {
      en: product.localized?.en
        ? {
            title: product.localized.en.title ?? "",
            slug: product.localized.en.slug ?? "",
            description: product.localized.en.description ?? "",
            content: product.localized.en.content ?? "",
            bulletPoints: Array.isArray(product.localized.en.bulletPoints)
              ? product.localized.en.bulletPoints
              : [],
            metaTitle: product.localized.en.metaTitle ?? "",
            metaDescription: product.localized.en.metaDescription ?? "",
            metaKeywords: Array.isArray(product.localized.en.metaKeywords) ? product.localized.en.metaKeywords : [],
          }
        : defaultLocalizedFields(),
      ar: product.localized?.ar
        ? {
            title: product.localized.ar.title ?? "",
            slug: product.localized.ar.slug ?? "",
            description: product.localized.ar.description ?? "",
            content: product.localized.ar.content ?? "",
            bulletPoints: Array.isArray(product.localized.ar.bulletPoints)
              ? product.localized.ar.bulletPoints
              : [],
            metaTitle: product.localized.ar.metaTitle ?? "",
            metaDescription: product.localized.ar.metaDescription ?? "",
            metaKeywords: Array.isArray(product.localized.ar.metaKeywords) ? product.localized.ar.metaKeywords : [],
          }
        : defaultLocalizedFields(),
    },
  };
}
