"use server";

import { requireProductExtras } from "@/lib/products/product-extras.server";
import {
  products,
  productVariants,
  productTranslations,
  productQuestions,
  productAnswers,
  db,
} from "@workspace/db";
import { eq, and, desc, asc, sql, inArray, isNull } from "drizzle-orm";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { getUser } from "./auth";
import slugify from "slugify";
import { getTranslations } from "next-intl/server";
import { cleanKeywords } from "@/app/[locale]/(main)/stores/[storeId]/products/add/meta-keywords.lib";
import {
  isRichTextEmpty,
  sanitizeRichTextHtml,
} from "@workspace/tiptap";
import {
  applyInvalidation,
  invalidateProduct,
  type ProductCacheSnapshot,
} from "@workspace/cache";
import {
  syncCategoryProductCountForProductChange,
  syncCategoryProductCountForProductMutation,
  syncCategoryProductCountOnDelete,
} from "@workspace/db/categories";
import { syncProductVariants } from "@workspace/db/products";
import { setStockContext } from "@workspace/db/inventory";
import { normalizePrice } from "@workspace/lib";
import { parseProductAddedVia, type ProductAddedVia } from "@workspace/lib/products/added-via";
import { parsePriceToPiastres, parseStock } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.lib";
import { sheetCategoryReader, sheetTaxonomySaver } from "@/lib/products/sheet-taxonomy.server";
import { importRowImages, removeImages } from "@/lib/products/row-images.server";
import { isOptimizableImage } from "@/lib/image-hosts";
import { getServiceClient } from "@workspace/db/supabase/service";
import { buildOptionVariants, isDraftCell, readAmounts, readCondition, readSheetOptions, SHEET_OPTION_SLOTS, variantCount, type SheetOption, type VariantAmounts } from "@/lib/product-sheet.lib";
import { resolveProductSlug } from "@workspace/lib/products/slug/server";
import { getSellerAccess } from "@/lib/auth/seller-access";
import { assertProductTaxonomyInStore, requireProductSeller, requireProductStore, requireStoreProduct } from "@/lib/products/product-store.server";
import { assertCategoryKindForProduct } from "@/lib/products/category-kind.server";
import { productCreateColumns, productUpdateColumns } from "@/lib/products/product-columns.lib";
import { variantWeightColumn } from "@/lib/products/product-weight.lib";
import { autoPublishStoreIfReady } from "@/lib/stores/auto-publish-store.server";
import { loadProductStoreRounding, loadStorePriceRounding, resolveProductStoreRounding, roundPricePayload, roundVariantPriceRow, type PriceRoundingRule } from "@/lib/products/price-rounding.server";
import {
  hasProductImage,
  nextProductStatus,
  type ProductStatus,
} from "@/lib/products/product-status.lib";

/** Only approved sellers can make products live; restricted ones keep drafts. */
async function canPublishProducts(sellerId: string): Promise<boolean> {
  const access = await getSellerAccess(sellerId);
  return access.allowed && access.status === "approved";
}

function normalizeRichTextContent(html?: string | null): string | null {
  if (!html?.trim()) return null;
  const sanitized = sanitizeRichTextHtml(html);
  return isRichTextEmpty(sanitized) ? null : sanitized;
}

// Excel parsing
import * as XLSX from "xlsx";
import {
  normalizeHeaderKey,
  PRODUCT_IMPORT_HEADER_MAP,
  splitImageCell,
} from "@/lib/product-import-headers";
import { STORE_PRODUCTS_PATTERN } from "@/lib/products/product-routes.lib";
import { digitalPublishError } from "@/app/[locale]/(main)/stores/[storeId]/products/_digital/digital-publish.server";
// tables imported above via @workspace/db default export; no need for direct table imports here

/** Builds the cache-invalidation snapshot for a product from its current DB state. */
async function toSnapshot(productId: string): Promise<ProductCacheSnapshot | null> {
  const product = await db.query.products.findFirst({
    where: eq(products.id, productId),
    with: {
      productTranslations: { columns: { locale: true, slug: true } },
    },
  });
  if (!product) return null;

  return {
    id: product.id,
    sellerId: product.sellerId,
    storeId: product.storeId,
    categoryId: product.categoryId,
    brandId: product.brandId,
    slugs: product.productTranslations.map((t) => ({ locale: t.locale, slug: t.slug })),
    status: product.status,
    isFeatured: product.isFeatured ?? false,
    isTrending: product.isTrending ?? false,
    isSeasonal: product.isSeasonal ?? false,
    isMostSelling: product.isMostSelling ?? false,
    isPlatformChoice: product.isPlatformChoice ?? false,
    sponsored: product.sponsored ?? false,
    priceKey: JSON.stringify(product.price ?? null),
  };
}

// Generate random SKU function
async function generateRandomSKU(): Promise<string> {
  const prefix = "SKU";
  const timestamp = Date.now().toString().slice(-6); // Last 6 digits of timestamp
  const random = Math.random().toString(36).substring(2, 8).toUpperCase(); // Random 6 chars
  const sku = `${prefix}-${timestamp}-${random}`;

  // Check if SKU already exists in database
  const existingProduct = await db.query.products.findFirst({
    where: eq(products.sku, sku),
  });

  // If SKU exists, generate a new one recursively
  if (existingProduct) {
    return generateRandomSKU();
  }

  return sku;
}

// Bulk upload via Excel/CSV
// Helpers for bulk upload
const normalizeKey = normalizeHeaderKey;

function normalizeVariantImageFields(v: {
  images?: string[] | null;
  imageUrl?: string | null | undefined;
}) {
  const images = Array.isArray(v.images)
    ? v.images.filter(
        (img): img is string => typeof img === "string" && img.length > 0
      )
    : v.imageUrl
      ? [v.imageUrl]
      : [];

  return {
    images: images.length > 0 ? images : null,
    imageUrl: images[0] ?? null,
  };
}

function normalizeVariantDefaultFlags<T extends { isDefault?: boolean | null }>(
  variants: T[]
): T[] {
  if (variants.length === 0) {
    return variants;
  }

  const defaultIndex = variants.findIndex((variant) => variant.isDefault === true);
  const resolvedIndex = defaultIndex >= 0 ? defaultIndex : 0;

  return variants.map((variant, index) => ({
    ...variant,
    isDefault: index === resolvedIndex,
  }));
}

function applyDefaultVariantProductImages<
  T extends {
    isDefault?: boolean | null;
    images?: string[] | null;
    imageUrl?: string | null;
  },
>(variants: T[], productImages: string[] | null | undefined): T[] {
  const images = Array.isArray(productImages)
    ? productImages.filter(
        (image): image is string => typeof image === "string" && image.length > 0
      )
    : [];

  if (images.length === 0 || variants.length === 0) {
    return variants;
  }

  const defaultIndex = variants.findIndex((variant) => variant.isDefault === true);
  const resolvedIndex = defaultIndex >= 0 ? defaultIndex : 0;

  return variants.map((variant, index) => {
    if (index !== resolvedIndex) {
      return variant;
    }

    return {
      ...variant,
      images,
      imageUrl: images[0] ?? null,
    };
  });
}

/**
 * Server-side guard for the products.price jsonb: normalises the discount
 * expiry and keeps each price to the piastre (normalizePrice), so a price that
 * reached the action from outside the seller form (imports, scripts, older
 * clients) is stored the way the storefront renders it.
 */
function normalizeProductPricePayload(price: unknown) {
  if (!price || typeof price !== "object" || Array.isArray(price)) {
    return price;
  }

  const obj = price as Record<string, unknown>;
  const roundField = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? normalizePrice(value)
      : value;

  return {
    ...obj,
    base: roundField(obj.base),
    list: roundField(obj.list),
    final: roundField(obj.final),
    discountEndsAt: toIsoStringOrNull(obj.discountEndsAt),
  };
}

function toIsoStringOrNull(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value as string);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function mapVariantFormToDb(v: any, index: number) {
  const { images, imageUrl } = normalizeVariantImageFields(v);
  const localized = v.localized ?? null;
  const englishFields =
    localized && typeof localized === "object" && !Array.isArray(localized)
      ? (localized as { en?: { title?: string; option1?: string; option2?: string; option3?: string } }).en
      : null;

  const finalPrice = Number(v.price ?? 0);
  const listPrice =
    v.listPrice != null && Number.isFinite(Number(v.listPrice))
      ? Number(v.listPrice)
      : finalPrice;

  return {
    title: englishFields?.title ?? v.title,
    price: buildPriceObject({
      base: listPrice,
      list: listPrice,
      final: finalPrice,
      discountType: v.discountType ?? null,
      discountValue: v.discountValue ?? null,
    }),
    discountEndsAt: toIsoStringOrNull(v.discountEndsAt),
    stock: v.stock ?? 0,
    sku: typeof v.sku === "string" ? v.sku.trim() || null : v.sku,
    imageUrl,
    images,
    isDefault: Boolean(v.isDefault),
    localized,
    option1: englishFields?.option1 ?? v.option1,
    option2: englishFields?.option2 ?? v.option2,
    option3: englishFields?.option3 ?? v.option3,
    barCode: v.barCode,
    position: v.position ?? index + 1,
    // F-150f: only when the client sent it, so callers without the field leave it as it is.
    ...variantWeightColumn(v),
  };
}

function buildPriceObject(input: {
  base?: number | null;
  list?: number | null;
  final?: number | null;
  discountType?: string | null;
  discountValue?: number | null;
  basePrice?: number | null;
  salePrice?: number | null;
}) {
  let base = Number(
    input.base ?? input.basePrice ?? input.list ?? input.salePrice ?? 0
  );
  let list = Number(input.list ?? input.basePrice ?? base ?? 0);
  if (!Number.isFinite(base)) base = 0;
  if (!Number.isFinite(list)) list = 0;

  base = normalizePrice(base);
  list = normalizePrice(list);

  let discountType: "percent" | "amount" | null =
    (input.discountType as any) || null;
  let discountValue: number | null =
    input.discountValue != null ? Number(input.discountValue) : null;
  let finalPrice = input.final != null ? Number(input.final) : null;

  if (finalPrice != null && Number.isFinite(finalPrice) && finalPrice > 0) {
    // An explicit final price already carries the seller's rounding and any
    // manual override — recomputing it from list/discount here would silently
    // change what the seller set on variants. Only derive the discount when the
    // caller did not send one.
    if (discountValue == null) {
      discountType = "amount";
      discountValue = Number((list - finalPrice).toFixed(2));
    }
  } else if (discountType === "percent" && discountValue != null) {
    finalPrice = Number((list * (1 - discountValue / 100)).toFixed(2));
  } else if (discountType === "amount" && discountValue != null) {
    finalPrice = Number((list - discountValue).toFixed(2));
  } else {
    finalPrice = list;
    discountType = null;
    discountValue = null;
  }

  if (!Number.isFinite(finalPrice)) finalPrice = list;

  return {
    base,
    list,
    final: normalizePrice(finalPrice as number),
    discountType,
    discountValue,
  };
}

/** The amounts come back from the browser: one clear price and count for each variant, or nothing is saved. */
const areVariantAmounts = (amounts: readonly VariantAmounts[], variants: number) =>
  amounts.length === variants && amounts.every(({ price, listPrice, stock }) => [price, listPrice].every((value) => Number.isFinite(value) && value > 0) && Number.isInteger(stock) && stock >= 0);

/** The photos of one request of the import: 10 rows, five photos at a time. */
const PHOTOS_BUDGET_MS = 25_000;

export type ParsedBulkRow = {
  row: number;
  product: {
    title: string;
    slug: string;
    description?: string;
    sku: string;
    brandId?: string;
    categoryId: string;
    quantity: number;
    images: string[];
    status: "draft" | "pending" | "active" | "rejected";
    isFeatured: boolean;
    condition: any;
    conditionDescription?: string;
    fulfillmentType?: string;
    handlingTime?: number;
    maxOrderQuantity?: number;
    isPlatformChoice?: boolean;
    isMostSelling?: boolean;
    taxClass?: string;
    price: {
      base: number;
      list: number;
      final: number;
      discountType: "percent" | "amount" | null;
      discountValue: number | null;
    };
    bulletPoints?: string[];
    dimensions?: {
      length?: number;
      width?: number;
      height?: number;
      weight?: number;
    };
    seo?: { title?: string; description?: string; keywords?: string[] };
    /** The Arabic texts, when the sheet has them; the fields above are the English ones. */
    arabic?: { title: string; description?: string; metaTitle?: string; metaDescription?: string };
    sellerCategoryId?: string;
    /** Not in the store's lists yet: added with the product. */
    newCategoryName?: string;
    brandName?: string;
    /** Shown in the preview only. */
    categoryLabel: string;
    keepDraft: boolean;
  };
  /** One row, all its variants: built from these when the row is saved. */
  options: SheetOption[];
  /** The price and stock of each of those variants, in their order; empty with no options. */
  amounts: VariantAmounts[];
  variants: Array<{
    title: string;
    price: number;
    stock?: number;
    sku: string;
    imageUrl?: string;
    option1?: string;
    option2?: string;
    option3?: string;
    barCode?: string;
    position?: number;
  }>;
  qa: Array<{ question: string; answer?: string }>;
};

// Preview only: parse file and return valid/invalid, no DB writes yet
export async function bulkUploadProductsAction(storeId: string, formData: FormData) {
  try {
    const productStore = await requireProductStore(storeId, { read: true, staff: "products.add" });
    const t = await getTranslations("products.importExport.problems");

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new Error("Missing file");
    }

    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
      defval: "",
    });
    // Map human headers → internal keys (supports nested price fields).
    // Shared with the Export/Template sheet — see lib/product-import-headers.ts.
    const headerMap = PRODUCT_IMPORT_HEADER_MAP;

    const valid: ParsedBulkRow[] = [];
    const invalid: Array<{
      row: number;
      message: string;
      raw: Record<string, any>;
    }> = [];

    // Preload brands/categories maps to reduce queries
    const allBrands = await db.query.brands.findMany({ columns: { id: true, name: true } });
    const brandByName = new Map<string, string>();
    for (const b of allBrands)
      brandByName.set((b.name || "").toLowerCase().trim(), b.id);

    const readCategory = await sheetCategoryReader(productStore);

    // Track used SKUs in this batch to avoid duplicates
    const usedSKUs = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i]!;
      // SheetJS skips empty rows but keeps each row's own place in the sheet.
      const row = typeof raw.__rowNum__ === "number" ? raw.__rowNum__ + 1 : i + 2;
      const refuse = (message: string) => invalid.push({ row, message, raw });

      // Build a canonical object using headerMap (including nested price fields)
      const record: any = {};
      for (const [k, v] of Object.entries(raw)) {
        const mapKey = headerMap[normalizeKey(k)];
        if (!mapKey) continue;
        if (mapKey.startsWith("price.")) {
          record.price = record.price || {};
          const sub = mapKey.split(".")[1]!;
          record.price[sub] = v;
        } else {
          record[mapKey] = v;
        }
      }

      const text = (key: string) => String(record[key] ?? "").trim();
      const hasArabic = (value: string) => /[\u0600-\u06FF]/.test(value);
      // A "Title" column has no language of its own: Arabic text is the Arabic name too.
      const arabicTitle = text("titleAr") || (hasArabic(text("title")) ? text("title") : "");
      const title = text("titleEn") || text("title") || arabicTitle;
      const arabicDescription = text("descriptionAr") || (hasArabic(text("description")) ? text("description") : "");
      const description = text("descriptionEn") || text("description") || arabicDescription;
      let sku = text("sku");

      if (!title) {
        refuse(t("noName"));
        continue;
      }

      // Generate SKU if missing
      if (!sku) {
        sku = await generateRandomSKU();
        record.sku = sku; // Update the record with generated SKU
      }

      // Check for duplicate SKU in this batch
      if (usedSKUs.has(sku)) {
        refuse(t("duplicateSku", { sku }));
        continue;
      }
      usedSKUs.add(sku);

      // The store's own category, a new one, or (with an empty cell) a guess from the texts.
      const category = readCategory(text("category"), [title, arabicTitle]);
      if (!category) {
        refuse(t("noCategory"));
        continue;
      }

      const optionCells = readSheetOptions(SHEET_OPTION_SLOTS.map((slot) => ({ name: record[`option${slot}`], values: record[`values${slot}`] })));
      if (!optionCells.ok) {
        refuse(t(optionCells.problem));
        continue;
      }

      // Resolve brand if provided
      const brandName = String(record.brand || "").trim();
      const brandId = brandName
        ? brandByName.get(brandName.toLowerCase()) || null
        : null;

      // Parse numbers/booleans
      const stocks = readAmounts(text("quantity") || "0", optionCells.options, parseStock);
      if (!stocks.ok) {
        refuse(t(stocks.problem === "bad" ? "badStock" : stocks.problem));
        continue;
      }
      // With options this is the first variant's; `amounts` has them all.
      const quantity = stocks.amounts[0]!;
      // Legacy Excel isActive column maps to status for bulk import
      const importStatus =
        String(record.isActive ?? "").toLowerCase() === "true" ||
        String(record.isActive).toLowerCase() === "yes"
          ? ("active" as const)
          : ("pending" as const);
      const isFeatured =
        String(record.isFeatured ?? "").toLowerCase() === "true" ||
        String(record.isFeatured).toLowerCase() === "yes";
      const condition = readCondition(record.condition);
      if (!condition) {
        refuse(t("badCondition"));
        continue;
      }

      // Images
      let imagesArr: string[] = [];
      if (record.images) {
        if (Array.isArray(record.images))
          imagesArr = record.images.filter(Boolean).map((x: any) => String(x));
        else imagesArr = splitImageCell(record.images);
      }

      // Price, in piastres until it is saved (rule 7). An empty cell is no price, never 0.
      // One amount per variant (one in all with no options).
      const priceCell = (key: "base" | "list" | "final") => {
        const cell = record.price?.[key];
        // 0 in an old sheet's "Final Price" means no sale.
        if (cell === undefined || String(cell).trim() === "" || (key === "final" && Number(cell) === 0)) return undefined;
        // A number cell is one price, whatever it looks like.
        const parse = (written: string) => {
          const piastres = typeof cell === "number" ? Math.round(cell * 100) : parsePriceToPiastres(written);
          return piastres !== null && Number.isSafeInteger(piastres) && piastres > 0 ? piastres : null;
        };
        return readAmounts(String(cell), optionCells.options, parse);
      };
      const [base, list, final] = [priceCell("base"), priceCell("list"), priceCell("final")];
      if (base?.ok === false || list?.ok === false || final?.ok === false) {
        const problem = [base, list, final].flatMap((cell) => (cell && !cell.ok ? cell.problem : []))[0]!;
        refuse(t(problem === "bad" ? "badPrice" : problem));
        continue;
      }
      const lists = (list ?? base ?? final)?.amounts;
      if (!lists) {
        refuse(t("noPrice"));
        continue;
      }
      if (final?.amounts.some((amount, i) => amount > lists[i]!)) {
        refuse(t("saleTooHigh"));
        continue;
      }
      const prices = lists.map((listPiastres, i) =>
        buildPriceObject({
          base: (base?.amounts[i] ?? listPiastres) / 100,
          list: listPiastres / 100,
          final: final ? final.amounts[i]! / 100 : undefined,
          discountType: record.price?.discountType || null,
          discountValue:
            record.price?.discountValue != null
              ? Number(record.price.discountValue)
              : null,
        }),
      );
      const price = prices[0]!;
      const amounts = optionCells.options.length > 0 ? prices.map((each, i) => ({ price: each.final, listPrice: each.list, stock: stocks.amounts[i]! })) : [];

      // Flattened Variants: variant{n}_title, variant{n}_price, ...
      const variantBuckets: Record<string, any> = {};
      for (const [key, val] of Object.entries(raw)) {
        const m = String(key)
          .toLowerCase()
          .match(
            /^variant(\d+)_(title|price|stock|sku|imageurl|option1|option2|option3|barcode|position)$/
          );
        if (!m) continue;
        const idx = m[1]!;
        const field = m[2]!;
        const bucket = (variantBuckets[idx] = variantBuckets[idx] || {});
        bucket[field] = val;
      }
      const variants: ParsedBulkRow["variants"] = Object.keys(variantBuckets)
        .sort((a, b) => Number(a) - Number(b))
        .map((k) => {
          const v = variantBuckets[k]!;
          return {
            title: String(v.title || "").trim(),
            price: Number(v.price ?? 0) || 0,
            stock: v.stock != null ? Number(v.stock) : undefined,
            sku: String(v.sku || "").trim(),
            imageUrl: v.imageurl ? String(v.imageurl) : undefined,
            option1: v.option1 ? String(v.option1) : undefined,
            option2: v.option2 ? String(v.option2) : undefined,
            option3: v.option3 ? String(v.option3) : undefined,
            barCode: v.barcode ? String(v.barcode) : undefined,
            position: v.position != null ? Number(v.position) : undefined,
          };
        })
        .filter((v) => v.title && v.sku);

      // Flattened Q&A: q{n}_question, q{n}_answer
      const qaBuckets: Record<string, any> = {};
      for (const [key, val] of Object.entries(raw)) {
        const m = String(key)
          .toLowerCase()
          .match(/^q(\d+)_(question|answer)$/);
        if (!m) continue;
        const idx = m[1]!;
        const field = m[2]!;
        const bucket = (qaBuckets[idx] = qaBuckets[idx] || {});
        bucket[field] = val;
      }
      const qa: ParsedBulkRow["qa"] = Object.keys(qaBuckets)
        .sort((a, b) => Number(a) - Number(b))
        .map((k) => {
          const q = qaBuckets[k]!;
          return {
            question: String(q.question || "").trim(),
            answer: q.answer ? String(q.answer) : undefined,
          };
        })
        .filter((q) => q.question);

      // Bullet points: bullet1..bullet10
      const bullets: string[] = [];
      for (let bi = 1; bi <= 10; bi++) {
        const k = `bullet${bi}`;
        const v = (raw as any)[k] ?? (raw as any)[k.toUpperCase()];
        if (v !== undefined && v !== "") bullets.push(String(v));
      }

      // Dimensions: dimensions_length|width|height|weight
      const dimensions: any = {};
      const parts = ["length", "width", "height", "weight"];
      for (const p of parts) {
        const k1 = `dimensions_${p}`;
        const k2 = `dimension_${p}`;
        const val =
          (raw as any)[k1] ??
          (raw as any)[k2] ??
          (raw as any)[k1.toUpperCase()];
        if (val !== undefined && val !== "" && Number.isFinite(Number(val))) dimensions[p] = Number(val);
      }
      if (text("weight")) {
        const grams = parseStock(text("weight"));
        if (!grams) {
          refuse(t("badWeight"));
          continue;
        }
        dimensions.weight = grams;
        // Without a unit a weight is read as kilograms.
        dimensions.weightUnit = "g";
      }

      // SEO: seo_title, seo_description, seo_keywords
      const seo: any = {};
      const seoTitle = text("seoTitle").slice(0, 60);
      const seoDesc = text("seoDescription").slice(0, 160);
      const seoKeywords =
        (raw as any)["seo_keywords"] ?? (raw as any)["SEO_KEYWORDS"];
      if (seoTitle) seo.title = seoTitle;
      if (seoDesc) seo.description = seoDesc;
      if (seoKeywords)
        seo.keywords = String(seoKeywords)
          .split(/[;,\n]/)
          .map((s) => s.trim())
          .filter(Boolean);

      // Build product payload (no DB writes here)
      const slugBase = `${title}-${sku}`;
      const slug = slugify(slugBase, { lower: true, strict: true });
      valid.push({
        row,
        product: {
          title,
          slug,
          description: description || undefined,
          sku,
          brandId: brandId ?? undefined,
          ...(brandName ? { brandName } : {}),
          categoryId: category.categoryId,
          sellerCategoryId: category.sellerCategoryId,
          newCategoryName: category.newCategoryName,
          categoryLabel: category.label,
          keepDraft: isDraftCell(record.isActive),
          price,
          quantity,
          images: imagesArr,
          status: importStatus,
          isFeatured,
          condition,
          conditionDescription: record.conditionDescription
            ? String(record.conditionDescription)
            : undefined,
          fulfillmentType: record.fulfillmentType
            ? String(record.fulfillmentType)
            : undefined,
          handlingTime:
            record.handlingTime !== undefined && record.handlingTime !== ""
              ? Number(record.handlingTime)
              : undefined,
          maxOrderQuantity:
            record.maxOrderQuantity !== undefined &&
            record.maxOrderQuantity !== ""
              ? Number(record.maxOrderQuantity)
              : undefined,
          isPlatformChoice:
            String(record.isPlatformChoice ?? "").toLowerCase() === "true" ||
            String(record.isPlatformChoice).toLowerCase() === "yes"
              ? true
              : undefined,
          isMostSelling:
            String(record.isMostSelling ?? "").toLowerCase() === "true" ||
            String(record.isMostSelling).toLowerCase() === "yes"
              ? true
              : undefined,
          taxClass: record.taxClass ? String(record.taxClass) : undefined,
          bulletPoints: bullets.length ? bullets : undefined,
          dimensions: Object.keys(dimensions).length ? dimensions : undefined,
          seo: Object.keys(seo).length ? seo : undefined,
          ...(arabicTitle || arabicDescription
            ? { arabic: { title: arabicTitle, description: arabicDescription || undefined, metaTitle: seo.title, metaDescription: seo.description } }
            : {}),
        },
        options: optionCells.options,
        amounts,
        variants,
        qa,
      });
    }

    return {
      success: true,
      valid,
      invalid,
      summary: { valid: valid.length, invalid: invalid.length },
    };
  } catch (error) {
    console.error("bulkUploadProductsAction (preview) error:", error);
    return {
      success: false,
      valid: [],
      invalid: [
        {
          row: 0,
          message: error instanceof Error ? error.message : "Unknown error",
          raw: {},
        },
      ],
      summary: { valid: 0, invalid: 1 },
    };
  }
}

// Confirm: take parsed records and insert into DB (includes variants and Q&A)
export async function bulkInsertProductsAction(storeId: string, records: ParsedBulkRow[]) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    const results: {
      inserted: number;
      failed: number;
      errors: Array<{ row: number; message: string }>;
      /** Added, but at least one of their photo links could not be copied. */
      photosMissing: number[];
    } = {
      inserted: 0,
      failed: 0,
      errors: [],
      photosMissing: [],
    };

    // A staff member of this shared store imports into the OWNER's account (F-09d);
    // createProductInStore checks the store again for each row. The owner's own id otherwise.
    const { sellerId } = await requireProductSeller(storeId, "products.add");
    const priceRounding = await loadStorePriceRounding(sellerId, storeId);
    const t = await getTranslations("products.importExport.problems");
    const saveTaxonomy = sheetTaxonomySaver(storeId);
    // Pages show photos from our own storage only, so a link to another site is copied there first.
    const isOutside = (image: string) => /^https?:\/\//i.test(image) && !isOptimizableImage(image);
    const storage = records.some((rec) => rec.product.images?.some(isOutside)) ? getServiceClient() : null;
    const copied = storage
      ? await importRowImages(storage, records.map((rec, row) => ({ row, images: (rec.product.images ?? []).filter(isOutside) })), PHOTOS_BUDGET_MS)
      : null;
    for (const [index, rec] of records.entries()) {
      const photos = copied?.get(index);
      // Nothing points at a photo whose product was not saved.
      const dropPhotos = async () => {
        if (storage && photos) await removeImages(storage, photos.paths);
      };
      let saved = false;
      try {
        // Read again: the rows come back from the browser.
        const checked = readSheetOptions(rec.options ?? []);
        if (!checked.ok) throw new Error(t(checked.problem));
        // A page opened before a deploy sends no amounts: then the row's are for every variant.
        const amounts = rec.amounts ?? [];
        if (amounts.length > 0 && !areVariantAmounts(amounts, variantCount(checked.options))) throw new Error(t("notSaved"));
        const { price, arabic, seo } = rec.product;
        const optionVariants = buildOptionVariants(checked.options, { sku: rec.product.sku, price: price.final, listPrice: price.list, stock: rec.product.quantity }, amounts);
        const [sellerCategoryId, sellerBrandId] = await Promise.all([
          rec.product.sellerCategoryId ?? (rec.product.newCategoryName ? saveTaxonomy("category", rec.product.newCategoryName) : null),
          rec.product.brandName ? saveTaxonomy("brand", rec.product.brandName) : null,
        ]);
        const res = await createProductInStore(storeId, {
          addedVia: "file",
          localized: {
            en: {
              title: rec.product.title,
              slug: rec.product.slug,
              description: rec.product.description,
              bulletPoints: rec.product.bulletPoints,
              metaTitle: seo?.title,
              metaDescription: seo?.description,
              metaKeywords: seo?.keywords,
            },
            ar: { ...arabic },
          },
          sku: rec.product.sku,
          brandId: rec.product.brandId,
          categoryId: rec.product.categoryId,
          sellerCategoryId,
          sellerBrandId,
          price: price as any,
          // With options, the stock is for each variant.
          quantity: optionVariants.length > 0 ? optionVariants.reduce((total, variant) => total + variant.stock, 0) : rec.product.quantity,
          images: photos ? [...photos.paths, ...(rec.product.images ?? []).filter((image) => !isOutside(image))] : rec.product.images,
          dimensions: rec.product.dimensions,
          condition: rec.product.condition,
          conditionDescription: undefined,
          fulfillmentType: "seller_fulfilled",
          handlingTime: 1,
          maxOrderQuantity: undefined,
          status: rec.product.status,
          isPlatformChoice: false,
          isMostSelling: false,
          isFeatured: rec.product.isFeatured,
          taxClass: "standard",
          variants: optionVariants.length > 0 ? optionVariants : rec.variants || [],
        } as any, { stockReason: "import", willHide: rec.product.keepDraft }, priceRounding);

        if (!res.success || !res.data?.id) {
          results.failed++;
          results.errors.push({
            row: rec.row,
            message: /\bSKU\b/.test(res.error ?? "") ? t("skuUsed", { sku: rec.product.sku }) : t("notSaved"),
          });
          await dropPhotos();
          continue;
        }

        saved = true;
        if (photos?.failed) results.photosMissing.push(rec.row);

        const productId = res.data.id as string;
        if (rec.product.keepDraft && res.data.status === "active") {
          const hidden = await setProductPublished(storeId, productId, false);
          // Never leave the seller thinking a product they wanted hidden is hidden.
          if (!hidden.success) results.errors.push({ row: rec.row, message: t("notHidden") });
        }

        if (rec.qa && rec.qa.length) {
          for (const qa of rec.qa) {
            const q = await db
              .insert(productQuestions)
              .values({
                productId,
                userId: session.user.id,
                question: qa.question,
                isAnonymous: false,
                status: "approved" as any,
              } as any)
              .returning();
            const questionId = q[0]?.id as string | undefined;
            if (questionId && qa.answer) {
              await db.insert(productAnswers).values({
                questionId,
                userId: session.user.id,
                sellerId,
                answer: qa.answer,
                isAnonymous: false,
                isVerified: true,
                status: "approved" as any,
              } as any);
              await db
                .update(productQuestions)
                .set({ isAnswered: true })
                .where(eq(productQuestions.id as any, questionId as any));
            }
          }
        }

        results.inserted++;
      } catch (err) {
        if (!saved) await dropPhotos();
        results.failed++;
        results.errors.push({
          row: rec.row,
          message: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    // Each createProduct() call above already invalidates and broadcasts
    // its own product's caches; only the local (uncached) dashboard list needs a nudge.
    revalidateDashboardPath(STORE_PRODUCTS_PATTERN, "page");
    return { success: true, ...results };
  } catch (error) {
    console.error("bulkInsertProductsAction error:", error);
    return {
      success: false,
      inserted: 0,
      failed: 0,
      photosMissing: [] as number[],
      errors: [
        {
          row: 0,
          message: error instanceof Error ? error.message : "Unknown error",
        },
      ],
    };
  }
}

/** Bulk-create products from add-product form payloads (URL bulk import). */
export async function bulkCreateProductsAction(
  storeId: string,
  products: Array<Record<string, unknown>>
) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    const results: {
      inserted: number;
      failed: number;
      errors: Array<{ index: number; message: string }>;
    } = {
      inserted: 0,
      failed: 0,
      errors: [],
    };

    // A staff member of this shared store creates in the OWNER's account (F-09d), as bulkInsertProductsAction.
    const { sellerId } = await requireProductSeller(storeId, "products.add");
    const priceRounding = await loadStorePriceRounding(sellerId, storeId);
    for (let index = 0; index < products.length; index++) {
      const product = products[index];
      if (!product) continue;

      try {
        const res = await createProductInStore(storeId, { ...product, addedVia: "url" } as any, { stockReason: "import" }, priceRounding);
        if (!res.success || !res.data?.id) {
          results.failed++;
          results.errors.push({
            index,
            message: res.error || "Failed to create product",
          });
          continue;
        }
        results.inserted++;
      } catch (err) {
        results.failed++;
        results.errors.push({
          index,
          message: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    revalidateDashboardPath(STORE_PRODUCTS_PATTERN, "page");
    return { success: true as const, ...results };
  } catch (error) {
    console.error("bulkCreateProductsAction error:", error);
    return {
      success: false as const,
      inserted: 0,
      failed: 0,
      errors: [
        {
          index: 0,
          message: error instanceof Error ? error.message : "Unknown error",
        },
      ],
    };
  }
}

/** One product of the store `storeId` (checked against the session, F-87c slice 2); outside it: "Product not found". */
export async function getProduct(storeId: string, productId: string) {
  try {
    const { seller, inStore } = await requireProductStore(storeId, { read: true, staff: "products.lookup" });

    const product = await db.query.products.findFirst({
      where: and(
        eq(products.id, productId),
        eq(products.sellerId, seller.sellerId),
        inStore
      ),
      // The edit form reads the product, its variants and translations only.
      with: {
        productVariants: true,
        productTranslations: true,
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    // Build localized map from productTranslations for edit form
    const translations =
      (
        product as {
          productTranslations?: Array<{
            locale: string;
            title: string;
            slug: string | null;
            description: string | null;
            content: string | null;
            bulletPoints: unknown;
            metaTitle: string | null;
            metaDescription: string | null;
            metaKeywords: string[] | null;
          }>;
        }
      ).productTranslations ?? [];
    const enRow = translations.find((t) => t.locale === "en");
    const arRow = translations.find((t) => t.locale === "ar");
    const localized = {
      en: {
        title: enRow?.title ?? "",
        slug: enRow?.slug ?? "",
        description: enRow?.description ?? undefined,
        content: enRow?.content ?? "",
        bulletPoints: enRow
          ? Array.isArray(enRow.bulletPoints)
            ? enRow.bulletPoints
            : []
          : [],
        metaTitle: enRow?.metaTitle ?? undefined,
        metaDescription: enRow?.metaDescription ?? undefined,
        metaKeywords: enRow?.metaKeywords ?? [],
      },
      ar: arRow
        ? {
            title: arRow.title,
            slug: arRow.slug ?? "",
            description: arRow.description ?? undefined,
            content: arRow.content ?? "",
            bulletPoints: Array.isArray(arRow.bulletPoints)
              ? arRow.bulletPoints
              : [],
            metaTitle: arRow.metaTitle ?? undefined,
            metaDescription: arRow.metaDescription ?? undefined,
            metaKeywords: arRow.metaKeywords ?? [],
          }
        : {
            title: "",
            slug: "",
            description: "",
            content: "",
            bulletPoints: [],
            metaTitle: "",
            metaDescription: "",
          },
    };

    return {
      success: true,
      data: { ...product, localized },
    };
  } catch (error) {
    console.error("Error fetching product:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

type CreateProductLegacy = {
  /** How the product was added (0199); a missing or unknown value saves as "manual". */
  addedVia?: ProductAddedVia;
  productUrl?: string;
  title: string;
  slug: string;
  description?: string;
  sku?: string;
  brandId?: string;
  categoryId: string;
  price: any;
  quantity: number;
  bulletPoints?: any;
  images?: any;
  dimensions?: any;
  seo?: any;
  condition?: string;
  conditionDescription?: string;
  fulfillmentType?: string;
  handlingTime?: number;
  maxOrderQuantity?: number;
  status?: "draft" | "pending" | "active" | "rejected";
  isPlatformChoice?: boolean;
  isMostSelling?: boolean;
  isFeatured?: boolean;
  isTrending?: boolean;
  isSeasonal?: boolean;
  taxClass?: string;
  variants?: Array<{
    title: string;
    sku: string;
    price: number;
    listPrice?: number;
    discountValue?: number;
    discountType?: "amount" | "percent";
    stock?: number;
    imageUrl?: string;
    isDefault?: boolean;
    option1?: string;
    option2?: string;
    option3?: string;
    barCode?: string;
    position?: number;
  }>;
};

type CreateProductNew = Omit<
  CreateProductLegacy,
  "title" | "slug" | "description" | "bulletPoints" | "seo"
> & {
  localized: {
    en: {
      title: string;
      slug: string;
      description?: string;
      content?: string;
      bulletPoints?: string[];
      metaTitle?: string;
      metaDescription?: string;
      metaKeywords?: string[];
    };
    ar: {
      title?: string;
      slug?: string;
      description?: string;
      content?: string;
      bulletPoints?: string[];
      metaTitle?: string;
      metaDescription?: string;
      metaKeywords?: string[];
    };
  };
};

function hasLocalized(
  data: CreateProductLegacy | CreateProductNew
): data is CreateProductNew {
  return "localized" in data && data.localized != null;
}

export async function createProduct(
  /** The store the product is added to (F-87c): checked against the session, written to products.store_id. */
  storeId: string,
  data: CreateProductLegacy | CreateProductNew,
  /**
   * Stock history label (0125): the bulk imports below pass "import".
   * `willHide`: the caller hides the product right after (an import that keeps
   * it as a draft), so it must not put a new store live. `productId`: the id
   * the form gives its product, so the same form never makes two.
   */
  options?: { stockReason?: "import"; willHide?: boolean; productId?: string }
) {
  return createProductInStore(storeId, data, options, undefined);
}

/**
 * createProduct's body. Not exported (not a server action), so the client can
 * never send `preloadedRule`: the store's price rounding rule (F-112b) a bulk
 * caller in this file loaded once for its batch; `undefined` = read it now.
 */
async function createProductInStore(
  storeId: string,
  data: CreateProductLegacy | CreateProductNew,
  options: { stockReason?: "import"; willHide?: boolean; productId?: string } | undefined,
  preloadedRule: PriceRoundingRule | null | undefined
) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }
    const productStore = await requireProductStore(storeId, { staff: "products.add" });
    const { store } = productStore;
    // F-09d: the store OWNER's account for every row; the signed-in user (the owner or staff) for the stock history.
    const sellerId = productStore.seller.sellerId;
    const actorId = productStore.seller.userId;

    const { productUrl: _productUrl, ...rest } = data as CreateProductLegacy & {
      productUrl?: string;
      localized?: CreateProductNew["localized"];
    };

    const sku =
      (typeof rest.sku === "string" && rest.sku.trim()) ||
      (await generateRandomSKU());

    // products table: shared data only (content lives in product_translations),
    // and only the columns a seller may set. Products go live without admin
    // review; status comes from nextProductStatus, never from what `rest` carries.
    const columns = productCreateColumns(rest);
    const productPayload = {
      ...columns,
      ...(options?.productId && { id: options.productId }),
      sku,
      // How it was added (0199), for Admin only. Set here, not in the picked columns, so a bad value never reaches the check.
      addedVia: parseProductAddedVia(rest.addedVia) ?? "manual",
      sellerId,
      // Set after the spread, so the client never picks the store (rule 5). No
      // store_products row: today a new product shows in "all" stores only.
      storeId: store.id,
      status: nextProductStatus({
        previous: null,
        hasImage: hasProductImage(columns.images),
        canPublish: await canPublishProducts(sellerId),
      }),
    } as any;

    // The store's price rounding rule (F-112b), applied to the product and variant prices.
    const priceRounding = await resolveProductStoreRounding(productStore, preloadedRule);
    if (productPayload.price != null) {
      productPayload.price = roundPricePayload(normalizeProductPricePayload(productPayload.price), priceRounding);
    }
    // The bulk imports send their own category and brand here: both must be this store's (F-87d).
    await assertProductTaxonomyInStore(productStore, productPayload);
    await assertCategoryKindForProduct(rest as { categoryId?: unknown; categoryKind?: unknown }); // F-108e

    const slugsForSnapshot: { locale: string; slug: string | null }[] = [];

    const createdProduct = await db.transaction(async (tx) => {
      await setStockContext(tx, { reason: options?.stockReason === "import" ? "import" : "edit", actorId });
      const newProduct = await tx
        .insert(products)
        .values(productPayload)
        .returning();
      const created = newProduct[0];
      if (!created) return created;

      // Insert variants if provided
      if (Array.isArray(rest.variants) && rest.variants.length > 0) {
        const normalizedVariants = applyDefaultVariantProductImages(
          normalizeVariantDefaultFlags(rest.variants),
          Array.isArray(rest.images) ? rest.images : null
        );
        const variantValues = normalizedVariants.map((v: any, index: number) => ({
          productId: created.id,
          ...roundVariantPriceRow(mapVariantFormToDb(v, index), priceRounding),
        }));
        await tx.insert(productVariants).values(variantValues);
      }

      // Insert product_translations for en (always) and ar (if has content)
      let localizedData: CreateProductNew["localized"] | undefined;
      if (hasLocalized(data)) {
        localizedData = data.localized;
      } else {
        // Legacy flow: build localized from top-level fields
        localizedData = {
          en: {
            title: (data.title ?? "").trim() || "Untitled",
            slug:
              (data.slug ?? "").trim() ||
              slugify(data.title ?? "untitled", { lower: true, strict: true }),
            description: data.description?.trim(),
            content: "",
            bulletPoints: Array.isArray(data.bulletPoints)
              ? data.bulletPoints
              : [],
            metaTitle: (data.seo as any)?.metaTitle,
            metaDescription: (data.seo as any)?.metaDescription,
          },
          ar: {
            title: "",
            slug: "",
            description: "",
            content: "",
            bulletPoints: [],
            metaTitle: "",
            metaDescription: "",
          },
        };
      }

      if (localizedData) {
        const enTitle = (localizedData.en.title ?? "").trim() || "Untitled";
        const enSlug = await resolveProductSlug(tx, {
          sellerId: sellerId,
          productId: created.id,
          desired:
            (localizedData.en.slug ?? "").trim() ||
            slugify(localizedData.en.title ?? "untitled", {
              lower: true,
              strict: true,
            }),
        });
        const enRow = {
          productId: created.id,
          locale: "en" as const,
          title: enTitle,
          description: localizedData.en.description?.trim() || null,
          content: normalizeRichTextContent(localizedData.en.content),
          bulletPoints: localizedData.en.bulletPoints ?? [],
          slug: enSlug,
          metaTitle: localizedData.en.metaTitle?.trim() || null,
          metaDescription: localizedData.en.metaDescription?.trim() || null,
          metaKeywords: cleanKeywords(localizedData.en.metaKeywords),
        };
        await tx.insert(productTranslations).values(enRow);
        slugsForSnapshot.push({ locale: "en", slug: enSlug });

        const arHasContent =
          (localizedData.ar?.title ?? "").trim() !== "" ||
          (localizedData.ar?.description ?? "").trim() !== "" ||
          (localizedData.ar?.content ?? "").trim() !== "" ||
          (localizedData.ar?.slug ?? "").trim() !== "" ||
          (localizedData.ar?.bulletPoints ?? []).length > 0 ||
          (localizedData.ar?.metaTitle ?? "").trim() !== "" ||
          (localizedData.ar?.metaDescription ?? "").trim() !== "" ||
          (localizedData.ar?.metaKeywords ?? []).length > 0;

        if (arHasContent) {
          // One slug per product: the English one, in both languages.
          const arSlug = enSlug;
          const arRow = {
            productId: created.id,
            locale: "ar" as const,
            title: (localizedData.ar!.title ?? "").trim() || enTitle,
            description: localizedData.ar?.description?.trim() || null,
            content: normalizeRichTextContent(localizedData.ar?.content),
            bulletPoints: localizedData.ar?.bulletPoints ?? [],
            slug: arSlug,
            metaTitle: localizedData.ar?.metaTitle?.trim() || null,
            metaDescription: localizedData.ar?.metaDescription?.trim() || null,
            metaKeywords: cleanKeywords(localizedData.ar?.metaKeywords),
          };
          await tx.insert(productTranslations).values(arRow);
          slugsForSnapshot.push({ locale: "ar", slug: arSlug });
        }
      }

      return created;
    });

    if (createdProduct) {
      if (createdProduct.categoryId) {
        await syncCategoryProductCountForProductChange({
          categoryId: createdProduct.categoryId,
          previousStatus: null,
          nextStatus: createdProduct.status,
        });
      }
      await applyInvalidation(
        invalidateProduct(null, {
          id: createdProduct.id,
          sellerId: createdProduct.sellerId,
          storeId: createdProduct.storeId,
          categoryId: createdProduct.categoryId,
          brandId: createdProduct.brandId,
          slugs: slugsForSnapshot,
          status: createdProduct.status,
          isFeatured: createdProduct.isFeatured ?? false,
          isTrending: createdProduct.isTrending ?? false,
          isSeasonal: createdProduct.isSeasonal ?? false,
          isMostSelling: createdProduct.isMostSelling ?? false,
          isPlatformChoice: createdProduct.isPlatformChoice ?? false,
          sponsored: createdProduct.sponsored ?? false,
          priceKey: JSON.stringify(createdProduct.price ?? null),
        }),
        { from: "dashboard", mode: "action" }
      );
      // A new store with a chosen template goes live with its first published product (owner, 2026-11-17).
      // `live`: the store went live just now, for the "Your store is live!" dialog (owner, 2026-11-18).
      const live = createdProduct.status === "active" && !options?.willHide ? await autoPublishStoreIfReady(productStore.seller.sellerId, store.id, productStore.seller.userId) : null;
      return { success: true, data: createdProduct, live: live ?? undefined };
    }

    return { success: true, data: createdProduct };
  } catch (error: any) {
    console.error("Error creating product:", error);

    const skuUsed = (data as CreateProductLegacy).sku || "generated";

    // Drizzle wraps driver errors: the Postgres fields are on `.cause`.
    const pgError = error?.cause ?? error;

    if (pgError?.code === "23505" && pgError?.constraint_name?.includes("slug")) {
      const slugUsed = hasLocalized(data)
        ? data.localized.en.slug
        : (data as CreateProductLegacy).slug;
      return {
        success: false,
        error: `A product with the slug "${slugUsed}" already exists. Please use a different slug.`,
      };
    }
    if (pgError?.code === "23505" && pgError?.constraint_name?.includes("sku")) {
      return {
        success: false,
        error: `A product with the SKU "${skuUsed}" already exists. Please use a different SKU.`,
      };
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

export async function updateProduct(
  storeId: string,
  productId: string,
  data: Partial<typeof products.$inferInsert> & {
    variants?: Array<{
      title: string;
      sku: string;
      price: number;
      listPrice?: number;
      discountValue?: number;
      discountType?: "amount" | "percent";
      stock?: number;
      images?: string[];
      imageUrl?: string;
      isDefault?: boolean;
      option1?: string;
      option2?: string;
      option3?: string;
      barCode?: string;
      position?: number;
    }>;
    localized?: {
      en: {
        title: string;
        slug: string;
        description?: string;
        content?: string;
        bulletPoints?: string[];
        metaTitle?: string;
        metaDescription?: string;
        metaKeywords?: string[];
      };
      ar: {
        title?: string;
        slug?: string;
        description?: string;
        content?: string;
        bulletPoints?: string[];
        metaTitle?: string;
        metaDescription?: string;
        metaKeywords?: string[];
      };
    };
  }
) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    const productStore = await requireStoreProduct(storeId, productId, { staff: "products.edit" });
    // F-09d: the store OWNER's account for every row; the signed-in user for the stock history.
    const sellerId = productStore.seller.sellerId;
    const actorId = productStore.seller.userId;
    const before = await toSnapshot(productId);
    if (!before || before.sellerId !== sellerId) {
      throw new Error("Product not found or unauthorized");
    }
    const canPublish = await canPublishProducts(sellerId);

    // Only the columns a seller may set: the owner, the store, the status and
    // Admin's flags stay as they are (rule 5). Content lives in product_translations.
    const { variants, localized: localizedData } = data;
    const productData = productUpdateColumns(data);

    // Only prices this save writes are rounded (F-112b): the product price and, when sent, the variants.
    const priceRounding = productData.price != null || variants ? await loadProductStoreRounding(productStore) : null;
    if (productData.price != null) {
      (productData as any).price = roundPricePayload(normalizeProductPricePayload(
        productData.price
      ), priceRounding);
    }
    // A category or brand in the payload must be this store's (F-87d).
    await assertProductTaxonomyInStore(productStore, productData as { sellerCategoryId?: unknown; sellerBrandId?: unknown });
    await assertCategoryKindForProduct(data as { categoryId?: unknown; categoryKind?: unknown }, { productId, sellerId }); // F-108e

    // The status this save set; null when it left the status alone.
    let wrote: ProductStatus | null = null as ProductStatus | null;
    const updatedProduct = await db.transaction(async (tx) => {
      await setStockContext(tx, { reason: "edit", actorId });
      // Update the main product (shared fields only). Status comes from
      // nextProductStatus, never from `productData` (the seller form cannot
      // set it): a live product stays live, a draft stays a draft.
      const images =
        productData.images !== undefined
          ? productData.images
          : (
              await tx.query.products.findFirst({
                where: eq(products.id, productId),
                columns: { images: true },
              })
            )?.images;
      const nextStatus = nextProductStatus({
        previous: before.status as ProductStatus,
        hasImage: hasProductImage(images),
        canPublish,
      });
      // An unchanged status isn't written, and a changed one only over the status read
      // above, so a save never undoes an admin takedown made meanwhile.
      const statusChanges = nextStatus !== before.status;
      const updated = await tx
        .update(products)
        .set({
          ...productData,
          status: statusChanges ? nextStatus : undefined,
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(products.id, productId),
            eq(products.sellerId, sellerId),
            productStore.inStore,
            isNull(products.deletedAt),
            statusChanges ? eq(products.status, before.status as ProductStatus) : undefined,
          )
        )
        .returning();

      if (!updated.length) {
        throw new Error(statusChanges ? "The product changed in the meantime. Reload the page and try again." : "Product not found or unauthorized");
      }
      wrote = statusChanges ? nextStatus : null;

      // Update product_translations for en and ar when localized is provided
      if (localizedData) {
        const enTitle = (localizedData.en?.title ?? "").trim() || "Untitled";
        const enSlug = await resolveProductSlug(tx, {
          sellerId,
          productId,
          desired:
            (localizedData.en?.slug ?? "").trim() ||
            slugify(localizedData.en?.title ?? "untitled", {
              lower: true,
              strict: true,
            }),
        });
        await tx
          .update(productTranslations)
          .set({
            title: enTitle,
            slug: enSlug,
            description: localizedData.en?.description?.trim() || null,
            content: normalizeRichTextContent(localizedData.en?.content),
            bulletPoints: localizedData.en?.bulletPoints ?? [],
            metaTitle: localizedData.en?.metaTitle?.trim() || null,
            metaDescription: localizedData.en?.metaDescription?.trim() || null,
            metaKeywords: cleanKeywords(localizedData.en?.metaKeywords),
          })
          .where(
            and(
              eq(productTranslations.productId, productId),
              eq(productTranslations.locale, "en")
            )
          );

        const arHasContent =
          (localizedData.ar?.title ?? "").trim() !== "" ||
          (localizedData.ar?.description ?? "").trim() !== "" ||
          (localizedData.ar?.content ?? "").trim() !== "" ||
          (localizedData.ar?.slug ?? "").trim() !== "" ||
          (localizedData.ar?.bulletPoints ?? []).length > 0 ||
          (localizedData.ar?.metaTitle ?? "").trim() !== "" ||
          (localizedData.ar?.metaDescription ?? "").trim() !== "" ||
          (localizedData.ar?.metaKeywords ?? []).length > 0;

        if (arHasContent && localizedData.ar) {
          const arRow = await tx.query.productTranslations.findFirst({
            where: and(
              eq(productTranslations.productId, productId),
              eq(productTranslations.locale, "ar")
            ),
          });
          const arPayload = {
            title: (localizedData.ar.title ?? "").trim() || enTitle,
            // One slug per product: the English one, in both languages.
            slug: enSlug,
            description: localizedData.ar.description?.trim() || null,
            content: normalizeRichTextContent(localizedData.ar.content),
            bulletPoints: localizedData.ar.bulletPoints ?? [],
            metaTitle: localizedData.ar.metaTitle?.trim() || null,
            metaDescription: localizedData.ar.metaDescription?.trim() || null,
            metaKeywords: cleanKeywords(localizedData.ar.metaKeywords),
          };
          if (arRow) {
            await tx
              .update(productTranslations)
              .set(arPayload)
              .where(
                and(
                  eq(productTranslations.productId, productId),
                  eq(productTranslations.locale, "ar")
                )
              );
          } else {
            await tx.insert(productTranslations).values({
              productId,
              locale: "ar",
              ...arPayload,
            });
          }
        } else {
          // An older Arabic row keeps no slug of its own either.
          await tx
            .update(productTranslations)
            .set({ slug: enSlug })
            .where(
              and(
                eq(productTranslations.productId, productId),
                eq(productTranslations.locale, "ar")
              )
            );
        }
      }

      // Handle variants if provided. Reconciled in place (not delete +
      // re-insert) so variant ids stay stable for carts, orders and cached
      // storefront pages.
      if (variants && Array.isArray(variants)) {
        if (variants.length === 0) {
          await syncProductVariants(tx, productId, []);
        } else {
          const productImages = Array.isArray(productData.images)
            ? productData.images.filter(
                (image): image is string =>
                  typeof image === "string" && image.length > 0
              )
            : Array.isArray(updated[0]?.images)
              ? updated[0].images.filter(
                  (image): image is string =>
                    typeof image === "string" && image.length > 0
                )
              : null;
          const normalizedVariants = applyDefaultVariantProductImages(
            normalizeVariantDefaultFlags(variants),
            productImages
          );
          const variantValues = normalizedVariants.map((v, index) => ({
            id: (v as { id?: string }).id,
            ...roundVariantPriceRow(mapVariantFormToDb(v, index), priceRounding),
          }));

          await syncProductVariants(tx, productId, variantValues);
        }
      }

      return updated;
    });

    revalidateDashboardPath(STORE_PRODUCTS_PATTERN, "page");
    revalidateDashboardPath(`${STORE_PRODUCTS_PATTERN}/[productId]/edit`, "page");

    const after = await toSnapshot(productId);
    if (before.categoryId && after?.categoryId) {
      await syncCategoryProductCountForProductMutation({
        previousCategoryId: before.categoryId,
        nextCategoryId: after.categoryId,
        // Only this save's own status change: whoever else changed it meanwhile counted theirs.
        previousStatus: wrote ? before.status : after.status,
        nextStatus: wrote ?? after.status,
      });
    }
    await applyInvalidation(invalidateProduct(before, after), {
      from: "dashboard",
      mode: "action",
    });
    // A legacy "pending" product goes live on save: that can be a new store's first published product.
    const live = wrote === "active" ? await autoPublishStoreIfReady(productStore.seller.sellerId, productStore.store.id, productStore.seller.userId) : null;

    return { success: true, data: updatedProduct[0], live: live ?? undefined };
  } catch (error) {
    console.error("Error updating product:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function toggleProductStatus(storeId: string, productId: string) {
  const session = await getUser();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }
  try {
    await requireStoreProduct(storeId, productId);
  } catch {
    return { success: false, error: "not_found" };
  }

  const product = await db.query.products.findFirst({
    where: and(
      eq(products.id, productId),
      eq(products.sellerId, session.user.id),
      // A product in Trash (F-35) is restored first, never switched on here.
      isNull(products.deletedAt)
    ),
    columns: { status: true },
  });

  if (!product) {
    return { success: false, error: "Product not found" };
  }

  return setProductPublished(storeId, productId, product.status !== "active");
}

export async function setProductPublished(storeId: string, productId: string, published: boolean) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }
    // Hiding a product that was just added is part of adding it.
    await requireProductExtras(storeId, productId);
    const productStore = await requireStoreProduct(storeId, productId, { staff: "products.write" });
    // F-09d: the store OWNER's account, and only a product of this store.
    const sellerId = productStore.seller.sellerId;
    const { inStore } = productStore;

    const product = await db.query.products.findFirst({
      where: and(
        eq(products.id, productId),
        eq(products.sellerId, sellerId),
        inStore,
        isNull(products.deletedAt)
      ),
    });

    if (!product) {
      throw new Error("Product not found");
    }

    const nextStatus = published ? "active" : "draft";

    if (product.status === nextStatus) {
      return { success: true, data: product };
    }

    // "pending" rows are legacy approval-era products the seller can publish
    // now; "rejected" is an admin takedown and stays locked.
    if (product.status === "rejected") {
      return {
        success: false,
        error: `Cannot publish or unpublish a product with status "${product.status}"`,
      };
    }

    if (published && !hasProductImage(product.images)) {
      return {
        success: false,
        error: "Add at least one image before publishing",
      };
    }

    // A digital product is never live without a file (F-108b).
    const digitalError = published && product.productType === "digital" ? await digitalPublishError(product.sellerId, productId) : null;
    if (digitalError) return { success: false, error: digitalError };

    if (published && !(await canPublishProducts(sellerId))) {
      return {
        success: false,
        error: "Your account can't publish products right now",
      };
    }

    const before = await toSnapshot(productId);

    const updatedProduct = await db
      .update(products)
      .set({
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      })
      // Only over the status checked above: an admin may have taken the product down meanwhile.
      .where(and(eq(products.id, productId), eq(products.sellerId, sellerId), inStore, isNull(products.deletedAt), eq(products.status, product.status)))
      .returning();
    if (!updatedProduct.length) {
      return { success: false, error: "The product changed in the meantime. Reload the page and try again." };
    }

    if (before?.categoryId) {
      await syncCategoryProductCountForProductChange({
        categoryId: before.categoryId,
        previousStatus: product.status,
        nextStatus,
      });
    }

    const after = await toSnapshot(productId);
    await applyInvalidation(invalidateProduct(before, after), {
      from: "dashboard",
      mode: "action",
    });
    // A new store with a chosen template goes live with its first published product (owner, 2026-11-17).
    const live = published ? await autoPublishStoreIfReady(productStore.seller.sellerId, productStore.store.id, productStore.seller.userId) : null;

    return { success: true, data: updatedProduct[0], live: live ?? undefined };
  } catch (error) {
    console.error("Error setting product published state:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function createProductVariant(data: {
  /** The page's store (F-87c): checked against the session, and the product must be in it. */
  storeId: string;
  productId: string;
  title: string;
  price: string;
  stock: number;
  sku: string;
  option1?: string;
  option2?: string;
  option3?: string;
  imageUrl?: string;
}) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    // Verify product ownership: the store is the session seller's and the product is in it.
    const productStore = await requireStoreProduct(data.storeId, data.productId);
    const { inStore } = productStore;
    const product = await db.query.products.findFirst({
      where: and(
        eq(products.id, data.productId),
        eq(products.sellerId, session.user.id),
        inStore
      ),
    });

    if (!product) {
      throw new Error("Product not found or unauthorized");
    }

    const finalPrice = Number(data.price);
    const price = roundPricePayload(buildPriceObject({
      base: finalPrice,
      list: finalPrice,
      final: finalPrice,
    }), await loadProductStoreRounding(productStore));

    const newVariant = await db
      .insert(productVariants)
      .values({
        productId: data.productId,
        title: data.title,
        price,
        stock: data.stock,
        sku: data.sku,
        option1: data.option1,
        option2: data.option2,
        option3: data.option3,
        imageUrl: data.imageUrl,
      })
      .returning();

    return { success: true, data: newVariant[0] };
  } catch (error) {
    console.error("Error creating variant:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function answerProductQuestion(data: {
  /** The store the page works on (F-87c; the selected store on pages without one): the question's product must be in it. */
  storeId: string | null;
  questionId: string;
  answer: string;
}) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    // The store must be the session seller's (a foreign or forged one is not_found).
    const { inStore, seller } = await requireProductStore(data.storeId, { staff: "products.edit" });

    // Verify the question exists and belongs to a product of this seller in that store
    const questionRow = await db
      .select({ productId: productQuestions.productId })
      .from(productQuestions)
      .where(eq(productQuestions.id, data.questionId));

    if (!questionRow.length) {
      throw new Error("Question not found");
    }

    const productRow = await db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.id, questionRow[0].productId as any),
          eq(products.sellerId, seller.sellerId),
          inStore
        )
      );

    if (!productRow.length) {
      throw new Error("Unauthorized to answer this question");
    }

    const newAnswer = await db
      .insert(productAnswers)
      .values({
        questionId: data.questionId,
        answer: data.answer,
        // F-09d: the store owner's answer, written by the signed-in user (owner or staff).
        sellerId: seller.sellerId,
        userId: seller.userId,
        isVerified: true,
      })
      .returning();

    await db
      .update(productQuestions)
      .set({ isAnswered: true })
      .where(eq(productQuestions.id, data.questionId));

    return { success: true, data: newAnswer[0] };
  } catch (error) {
    console.error("Error answering question:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function updateProductAnswer(data: {
  /** As in answerProductQuestion: the answer's question must be on a product in this store. */
  storeId: string | null;
  answerId: string;
  answer: string;
}) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }
    const { inStore, seller } = await requireProductStore(data.storeId, { staff: "products.edit" });
    const storeQuestions = db
      .select({ id: productQuestions.id })
      .from(productQuestions)
      .innerJoin(products, eq(products.id, productQuestions.productId))
      .where(and(eq(products.sellerId, seller.sellerId), inStore));

    const updated = await db
      .update(productAnswers)
      .set({
        answer: data.answer,
        updatedAt: new Date().toISOString(),
      } as any)
      .where(
        and(
          eq(productAnswers.id, data.answerId),
          eq(productAnswers.sellerId, seller.sellerId),
          inArray(productAnswers.questionId, storeQuestions)
        )
      )
      .returning();

    if (!updated.length) {
      throw new Error("Answer not found or unauthorized");
    }

    return { success: true, data: updated[0] };
  } catch (error) {
    console.error("Error updating answer:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// Form wrappers for use with <form action={...}>
export async function answerProductQuestionAction(formData: FormData) {
  try {
    const questionId = String(formData.get("questionId") || "");
    const answer = String(formData.get("answer") || "");
    const productId = String(formData.get("productId") || "");
    const storeId = String(formData.get("storeId") || "");
    if (!questionId || !answer) {
      throw new Error("Missing fields");
    }
    const res = await answerProductQuestion({ storeId, questionId, answer });
    if (productId) {
      revalidateDashboardPath(`${STORE_PRODUCTS_PATTERN}/[productId]/edit`, "page");
    }
    return res;
  } catch (error) {
    console.error("answerProductQuestionAction error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function updateProductAnswerAction(formData: FormData) {
  try {
    const answerId = String(formData.get("answerId") || "");
    const answer = String(formData.get("answer") || "");
    const productId = String(formData.get("productId") || "");
    const storeId = String(formData.get("storeId") || "");
    if (!answerId || !answer) {
      throw new Error("Missing fields");
    }
    const res = await updateProductAnswer({ storeId, answerId, answer });
    if (productId) {
      revalidateDashboardPath(`${STORE_PRODUCTS_PATTERN}/[productId]/edit`, "page");
    }
    return res;
  } catch (error) {
    console.error("updateProductAnswerAction error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function deleteProduct(storeId: string, productId: string) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }
    await requireStoreProduct(storeId, productId);

    const product = await db.query.products.findFirst({
      where: and(
        eq(products.id, productId),
        eq(products.sellerId, session.user.id)
      ),
    });

    if (!product) {
      throw new Error("Product not found");
    }

    const before = await toSnapshot(productId);

    // Scope the delete itself by sellerId — previously guarded only by the
    // findFirst above, not by the delete's own WHERE clause.
    await db
      .delete(products)
      .where(
        and(eq(products.id, productId), eq(products.sellerId, session.user.id))
      );

    if (before?.categoryId) {
      await syncCategoryProductCountOnDelete({
        categoryId: before.categoryId,
        status: before.status,
      });
    }

    if (before) {
      await applyInvalidation(invalidateProduct(before, null), {
        from: "dashboard",
        mode: "action",
      });
    }

    return { success: true, data: product };
  } catch (error) {
    console.error("Error deleting product:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function getSellerUnansweredQuestions(params?: {
  /** Only this store's products (F-87c, checked against the session); omitted = the whole account, as before. */
  storeId?: string | null;
  limit?: number;
  offset?: number;
}) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }
    const inStore = params?.storeId ? (await requireProductStore(params.storeId, { read: true })).inStore : undefined;

    const limit = params?.limit ?? 5;
    const offset = params?.offset ?? 0;

    const rows = await db
      .select({
        id: productQuestions.id,
        question: productQuestions.question,
        createdAt: productQuestions.createdAt,
        productId: products.id,
        productTitle: productTranslations.title,
        productSku: products.sku,
        productImages: products.images,
      })
      .from(productQuestions)
      .leftJoin(products, eq(productQuestions.productId as any, products.id))
      .leftJoin(
        productTranslations,
        and(
          eq(productTranslations.productId, products.id),
          eq(productTranslations.locale, "en")
        )
      )
      .where(
        and(
          eq(products.sellerId, session.user.id),
          eq(productQuestions.isAnswered, false),
          inStore
        )
      )
      .orderBy(desc(productQuestions.createdAt))
      .limit(limit)
      .offset(offset);

    const total = await db
      .select({ count: sql`count(*)` })
      .from(productQuestions)
      .leftJoin(products, eq(productQuestions.productId as any, products.id))
      .where(
        and(
          eq(products.sellerId, session.user.id),
          eq(productQuestions.isAnswered, false),
          inStore
        )
      );

    return {
      success: true,
      data: rows,
      totalCount: Number((total[0] as any)?.count ?? 0),
    };
  } catch (error) {
    console.error("Error fetching unanswered questions:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function getSellerQuestions(params?: {
  /** Only this store's products (F-87c, checked against the session); omitted = the whole account, as before. */
  storeId?: string | null;
  limit?: number;
  offset?: number;
}) {
  try {
    const session = await getUser();
    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }
    // With a store, a staff member of that shared store reads the OWNER's questions there (F-09d).
    const scope = params?.storeId ? await requireProductStore(params.storeId, { read: true, staff: "products.lookup" }) : null;
    const inStore = scope?.inStore;
    const sellerId = scope ? scope.seller.sellerId : session.user.id;

    const limit = params?.limit ?? 50;
    const offset = params?.offset ?? 0;

    const rows = await db
      .select({
        id: productQuestions.id,
        question: productQuestions.question,
        createdAt: productQuestions.createdAt,
        isAnswered: productQuestions.isAnswered,
        productId: products.id,
        productTitle: productTranslations.title,
        productSku: products.sku,
        productImages: products.images,
      })
      .from(productQuestions)
      .leftJoin(products, eq(productQuestions.productId as any, products.id))
      .leftJoin(
        productTranslations,
        and(
          eq(productTranslations.productId, products.id),
          eq(productTranslations.locale, "en")
        )
      )
      .where(and(eq(products.sellerId, sellerId), inStore))
      .orderBy(
        asc(productQuestions.isAnswered),
        desc(productQuestions.createdAt)
      )
      .limit(limit)
      .offset(offset);

    const qids = rows.map((r) => r.id);
    const answersByQuestion: Record<string, any[]> = {};
    if (qids.length > 0) {
      const answers = await db
        .select({
          id: productAnswers.id,
          questionId: productAnswers.questionId,
          answer: productAnswers.answer,
          createdAt: productAnswers.createdAt,
          sellerId: productAnswers.sellerId,
        })
        .from(productAnswers)
        .where(inArray(productAnswers.questionId as any, qids as any))
        .orderBy(desc(productAnswers.createdAt));

      for (const a of answers) {
        const key = String(a.questionId);
        if (!answersByQuestion[key]) answersByQuestion[key] = [];
        answersByQuestion[key]!.push(a);
      }
    }

    return {
      success: true,
      data: rows.map((r) => ({
        ...r,
        answers: answersByQuestion[String(r.id)] ?? [],
      })),
      totalCount: rows.length,
    };
  } catch (error) {
    console.error("Error fetching questions:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
