import { z } from "zod";
import { normalizePrice } from "@/lib/utils/product-pricing.lib";
import { META_KEYWORD_MAX_LENGTH, META_KEYWORDS_MAX } from "./meta-keywords.lib";
import { lowStockThresholdSchema, minOrderQuantitySchema, SELLER_REVIEWS_MAX, sellerReviewSchema } from "../social-proof/social-proof.dto";
import { customerFieldsSchema } from "@workspace/lib/products/customer-fields";
import { isAllowedPreorderDay } from "@workspace/lib/products/preorder";
import { digitalFormFileSchema, PRODUCT_TYPES } from "../_digital/digital-files.dto";
import { DIGITAL_FILES_MAX } from "../_digital/digital-files.lib";

export const SUPPORTED_LOCALES = ["en", "ar"] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

/**
 * Keeps a positive price the seller typed to the piastre (no 5 EGP rounding
 * since 2026-10-26). Non-numeric / non-positive input falls through untouched
 * so the "must be greater than 0" messages still fire.
 */
const roundPositivePriceInput = (val: unknown) =>
  typeof val === "number" && val > 0 ? normalizePrice(val) : val

/** Editor HTML with actual text or media — an emptied editor leaves "<p></p>". */
const hasRichText = (html: string | undefined) =>
  !!html &&
  (/<(img|video|iframe)/i.test(html) ||
    html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() !== "")

const localizedFieldsSchema = z.object({
  title: z.string().max(255),
  slug: z.string().max(255),
  description: z.string().optional(),
  content: z.string().optional(),
  bulletPoints: z.array(z.string()).max(10).optional(),
  metaTitle: z.string().max(60).optional(),
  metaDescription: z.string().max(160).optional(),
  metaKeywords: z.array(z.string().max(META_KEYWORD_MAX_LENGTH)).max(META_KEYWORDS_MAX).optional(),
})

export type LocalizedFields = z.infer<typeof localizedFieldsSchema>

const variantOptionKindSchema = z.enum([
  "color",
  "size",
  "weight",
  "material",
  "style",
  "custom",
])
export type VariantOptionKind = z.infer<typeof variantOptionKindSchema>

const variantOptionMetaEntrySchema = z.object({
  kind: variantOptionKindSchema.optional(),
  swatch: z.string().optional(),
  unit: z.string().optional(),
})

const variantLocalizedFieldsSchema = z.object({
  title: z.string().default(""),
  option1: z.string().optional(),
  option2: z.string().optional(),
  option3: z.string().optional(),
})

const variantLocalizedMapSchema = z.object({
  en: variantLocalizedFieldsSchema,
  ar: variantLocalizedFieldsSchema,
  optionMeta: z.array(variantOptionMetaEntrySchema).optional(),
})

const variantTypeLocalizedSchema = z.object({
  name: z.string().default(""),
  values: z.array(z.string()).default([]),
})

const variantTypeSchema = z.object({
  id: z.string(),
  kind: variantOptionKindSchema.default("custom"),
  unit: z.string().optional(),
  swatches: z.array(z.string()).optional(),
  localized: z.object({
    en: variantTypeLocalizedSchema,
    ar: variantTypeLocalizedSchema,
  }),
})

// Product schema: shared fields + localized fields per locale shared fields + localized fields per locale
export const addProductFormSchema = z
  .object({
    productUrl: z.preprocess(
      (val) => {
        if (typeof val !== "string") return val
        const trimmed = val.trim()
        return trimmed === "" ? undefined : trimmed
      },
      z.string().optional()
    ),

    // shared fields
    categoryId: z.string().min(1, "product.categoryRequired"),
    brandId: z.string().optional(),
    // The seller's own category / brand ("" = none); saved by setProductSellerTaxonomy, not createProduct.
    sellerCategoryId: z.string().optional(),
    sellerBrandId: z.string().optional(),
    // A new store category the seller typed; added to their list on save (then it becomes sellerCategoryId).
    sellerCategoryName: z.string().max(80).optional(),
    // A new store brand the seller typed (or the AI read off the product); added to their list on save (then it becomes sellerBrandId).
    sellerBrandName: z.string().max(80).optional(),
    sku: z.string().optional(),
    quantity: z.number().int().min(0).default(0),
    maxOrderQuantity: z.number().int().optional(),
    images: z.array(z.string()).min(1, "product.imageRequired"),
    price: z.object({
      base: z.preprocess(
        roundPositivePriceInput,
        z.number().min(0.01, "product.basePricePositive").optional()
      ),
      list: z.preprocess(
        roundPositivePriceInput,
        z.number().min(0.01, "product.listPricePositive")
      ),
      discountValue: z.number().optional(),
      discountType: z.enum(["amount", "percent"]).default("amount").optional(),
      final: z.preprocess(
        roundPositivePriceInput,
        z.number().min(0.01, "product.finalPricePositive")
      ),
      discountEndsAt: z.date().optional().nullable(),
    }),
    condition: z
      .enum([
        "new",
        "renewed",
        "refurbished",
        "used_like_new",
        "used_very_good",
        "used_good",
        "used_acceptable",
      ])
      .default("new"),
    conditionDescription: z.string().optional(),
    fulfillmentType: z
      .enum(["seller_fulfilled", "platform_fulfilled", "fba", "digital"])
      .default("seller_fulfilled"),
    handlingTime: z.number().int().min(1).default(1),
    isPlatformChoice: z.boolean().default(false),
    isMostSelling: z.boolean().default(false),
    isFeatured: z.boolean().default(false),
    isTrending: z.boolean().default(false),
    isSeasonal: z.boolean().default(false),
    freeDelivery: z.boolean().default(false),
    taxClass: z
      .enum(["standard", "reduced", "zero", "exempt"])
      .default("standard"),
    dimensions: z
      .object({
        length: z.number().optional(),
        width: z.number().optional(),
        height: z.number().optional(),
        weight: z.number().optional(),
        unit: z.enum(["cm", "in"]).default("cm").optional(),
        weightUnit: z.enum(["kg", "g", "lb"]).default("g").optional(),
      })
      .optional(),
    variantTypes: z.array(variantTypeSchema).optional(),
    variants: z
      .array(
        z.object({
          // Existing variant's DB id (edit only) — lets the update keep the
          // row instead of re-creating it under a new id.
          id: z.string().uuid().optional(),
          title: z.string().min(1, "product.variantTitleRequired").max(255),
          sku: z.string().min(1, "product.variantSkuRequired").max(100),
          listPrice: z.preprocess(
            roundPositivePriceInput,
            z.number().min(0.01, "product.listPricePositive").optional()
          ),
          discountValue: z.number().optional(),
          discountType: z.enum(["amount", "percent"]).default("percent").optional(),
          price: z.preprocess(
            roundPositivePriceInput,
            z.number().min(0.01, "product.finalPricePositive")
          ),
          discountEndsAt: z.date().optional().nullable(),
          stock: z.number().int().min(0).default(0),
          isDefault: z.boolean().default(false).optional(),
          images: z.array(z.string()).optional(),
          imageUrl: z.string().optional(),
          localized: variantLocalizedMapSchema.optional(),
          optionValueIndexes: z.array(z.number().int().min(0)).optional(),
          option1: z.string().optional(),
          option2: z.string().optional(),
          option3: z.string().optional(),
          barCode: z.string().optional(),
          position: z.number().int().min(1).optional(),
        })
      )
      .optional(),
    notes: z.string().optional(),
    // Saved by saveProductSocialProof, not createProduct / updateProduct (social-proof.dto.ts).
    showLiveViews: z.boolean().default(false),
    trackStock: z.boolean().default(true),
    showLowStockBadge: z.boolean().default(false),
    lowStockThreshold: lowStockThresholdSchema.default(null),
    /** Empty means no minimum: it saves as 1. */
    minOrderQuantity: minOrderQuantitySchema,
    /** Pre-order (0179, F-23b): stock isn't counted while it is on; the date is YYYY-MM-DD (Cairo day). */
    preorderEnabled: z.boolean().default(false),
    preorderShipsAt: z.string().nullable().default(null),
    sellerReviews: z.array(sellerReviewSchema).max(SELLER_REVIEWS_MAX).default([]),
    // Saved by saveProductCustomerFields (0167, F-91), not createProduct / updateProduct.
    customerFields: customerFieldsSchema.default([]),
    // Saved by saveProductDigital (F-108a), not createProduct / updateProduct. Physical unless the seller picks Digital.
    productType: z.enum(PRODUCT_TYPES).default("physical"),
    digitalFiles: z.array(digitalFormFileSchema).max(DIGITAL_FILES_MAX).default([]),

    // localized: Record<locale, { title, description, bullet_points, slug, meta_title, meta_description }>
    localized: z.object({
      en: localizedFieldsSchema,
      ar: localizedFieldsSchema,
    }),
  })
  .superRefine((data, ctx) => {
    // A name and a short description in at least one language (owner, 2026-10-26:
    // Arabic alone is enough). prepareProductForSubmit fills a missing English
    // version from the Arabic one. The error goes on both languages so the
    // visible field shows it.
    const enTitle = (data.localized?.en?.title ?? "").trim()
    const anyTitle = enTitle || (data.localized?.ar?.title ?? "").trim()
    if (!anyTitle) {
      for (const locale of ["en", "ar"] as const) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "product.titleRequired",
          path: ["localized", locale, "title"],
        })
      }
    }
    if (!hasRichText(data.localized?.en?.description) && !hasRichText(data.localized?.ar?.description)) {
      for (const locale of ["en", "ar"] as const) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "product.descriptionRequired",
          path: ["localized", locale, "description"],
        })
      }
    }

    // One link per product (the English slug), made from the English name, else the Arabic one.
    const enSlug = (data.localized?.en?.slug ?? "").trim()
    if (anyTitle && !enSlug) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "product.enSlugRequired",
        path: ["localized", "en", "slug"],
      })
    }

    // If AR has any non-empty localized field, AR title is required
    const ar = data.localized?.ar ?? {}
    const arHasContent =
      (ar.title ?? "").trim() !== "" ||
      hasRichText(ar.description) ||
      hasRichText(ar.content) ||
      (ar.slug ?? "").trim() !== "" ||
      (ar.bulletPoints ?? []).some((point) => point.trim() !== "") ||
      (ar.metaTitle ?? "").trim() !== "" ||
      (ar.metaDescription ?? "").trim() !== ""

    if (arHasContent && !(ar.title ?? "").trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "product.arTitleRequired",
        path: ["localized", "ar", "title"],
      })
    }

    // A sale price above the price would show a negative discount.
    const list = data.price?.list
    const final = data.price?.final
    if (typeof list === "number" && typeof final === "number" && final > list) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "product.salePriceBelowPrice",
        path: ["price", "final"],
      })
    }
    // The packed weight is optional (owner, 2026-10-26): shipping counts a missing weight as no extra weight.

    // Pre-order (F-23b): a delivery date from today (Cairo); saveProductSocialProof checks it again.
    if (data.preorderEnabled && !isAllowedPreorderDay(data.preorderShipsAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "product.preorderDateRequired",
        path: ["preorderShipsAt"],
      })
    }

    // A digital product (F-108a) is sold as its files: it needs at least one.
    if (data.productType === "digital" && (data.digitalFiles ?? []).length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "product.digitalFilesRequired",
        path: ["digitalFiles"],
      })
    }
  })

export const defaultLocalizedFields = (): LocalizedFields => ({
  title: "",
  slug: "",
  description: "",
  content: "",
  bulletPoints: [],
  metaTitle: "",
  metaDescription: "",
  metaKeywords: [],
})

/** A new product's stock until the seller (or the AI, from the seller's own words) sets one; new variants start from the product's stock (owner, 2026-12-02). */
export const DEFAULT_PRODUCT_STOCK = 12;

/** The stock a new variant starts with: the product's own stock when it is a whole number ≥ 0, else DEFAULT_PRODUCT_STOCK. */
export function newVariantStock(productStock: unknown): number {
  return typeof productStock === "number" && Number.isInteger(productStock) && productStock >= 0 ? productStock : DEFAULT_PRODUCT_STOCK;
}

export const defaultValues = {
  productUrl: "",
  categoryId: "",
  brandId: undefined,
  // sellerCategoryId / sellerBrandId stay unset until picked; toProductPayload keeps them out of createProduct.
  sku: "",
  quantity: DEFAULT_PRODUCT_STOCK,
  maxOrderQuantity: undefined,
  dimensions: {
    length: undefined,
    width: undefined,
    height: undefined,
    weight: undefined,
    unit: "cm" as const,
    weightUnit: "g" as const,
  },
  images: [],
  price: {
    list: undefined as unknown as number,
    discountValue: undefined,
    discountType: "percent" as const,
    final: undefined as unknown as number,
    discountEndsAt: null,
  },
  condition: "new" as const,
  conditionDescription: "",
  fulfillmentType: "seller_fulfilled" as const,
  handlingTime: 1,
  isPlatformChoice: false,
  isMostSelling: false,
  isFeatured: false,
  isTrending: false,
  isSeasonal: false,
  freeDelivery: false,
  taxClass: "standard" as const,
  notes: "",
  showLiveViews: false,
  trackStock: true,
  showLowStockBadge: false,
  lowStockThreshold: null,
  minOrderQuantity: 1,
  preorderEnabled: false,
  preorderShipsAt: null,
  sellerReviews: [],
  customerFields: [],
  productType: "physical" as const,
  digitalFiles: [],
  variantTypes: [],
  variants: [],
  localized: {
    en: defaultLocalizedFields(),
    ar: defaultLocalizedFields(),
  },
}

export type AddProductFormData = z.infer<typeof addProductFormSchema>

export interface CategoryOption {
  id: string
  name: string
  nameAr?: string | null
  slug: string
  level: number
  parentId?: string
  description?: string
  /** "physical" | "digital" (0191, F-108e); missing = physical. */
  productKind?: string | null
}

export interface BrandOption {
  id: string
  name: string
  slug: string
  logoUrl?: string | null
  description?: string
  website?: string | null
  isVerified: boolean
  isOfficial?: boolean
  averageRating?: number | null
  reviewCount?: number
  productCount?: number
  createdAt?: string
  updatedAt?: string
}

export interface ProductImage {
  url: string
}

export function validateImageDimensions(
  file: File
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      resolve({ width: img.width, height: img.height })
    }
    img.onerror = () => reject(new Error("Invalid image file"))
    img.src = URL.createObjectURL(file)
  })
}

export const conditionOptions = [
  { value: "new", label: "New" },
  { value: "renewed", label: "Renewed" },
  { value: "refurbished", label: "Refurbished" },
  { value: "used_like_new", label: "Used - Like New" },
  { value: "used_very_good", label: "Used - Very Good" },
  { value: "used_good", label: "Used - Good" },
  { value: "used_acceptable", label: "Used - Acceptable" },
]

export const fulfillmentOptions = [
  // label is a "productForm.fulfillment" key
  { value: "seller_fulfilled", label: "seller_fulfilled" },
  { value: "platform_fulfilled", label: "platform_fulfilled" },
]

export const taxClassOptions = [
  { value: "standard", label: "Standard Tax Rate" },
  { value: "reduced", label: "Reduced Tax Rate" },
  { value: "zero", label: "Zero Tax Rate" },
  { value: "exempt", label: "Tax Exempt" },
]

export const dimensionUnits = [
  { value: "cm", label: "Centimeters (cm)" },
  { value: "in", label: "Inches (in)" },
]

/** Returns true if the locale has missing required localized fields */
export function isLocaleMissingRequiredFields(
  locale: SupportedLocale,
  data: Partial<LocalizedFields>
): boolean {
  const title = (data?.title ?? "").trim()
  if (locale === "en") return !title
  if (locale === "ar") {
    const hasAnyArContent =
      title !== "" ||
      hasRichText(data?.description) ||
      hasRichText(data?.content) ||
      (data?.slug ?? "").trim() !== "" ||
      (data?.bulletPoints ?? []).some((point) => point.trim() !== "") ||
      (data?.metaTitle ?? "").trim() !== "" ||
      (data?.metaDescription ?? "").trim() !== ""
    return hasAnyArContent && !title
  }
  return false
}

export const weightUnits = [
  { value: "kg", label: "Kilograms (kg)" },
  { value: "lb", label: "Pounds (lb)" },
  { value: "g", label: "Grams (g)" },
]
