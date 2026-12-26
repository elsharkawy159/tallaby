import { z } from "zod";
import { categoryPageTextSchema, type CategoryPageText } from "@workspace/lib/store-sites/category-page-text";

/** Products › Categories and Products › Brands: the seller's own lists (0068). */

export type TaxonomyKind = "category" | "brand";

/** Most items one store can keep in each list (categories: F-125). */
export const TAXONOMY_MAX_ITEMS: Record<TaxonomyKind, number> = { category: 1000, brand: 300 };
export const TAXONOMY_NAME_MAX = 80;
export const TAXONOMY_IMAGE_URL_MAX = 1000;

/** An item in the seller's own list. */
export type SellerTaxonomyItem = {
  id: string;
  name: string;
  nameAr: string | null;
  /** The pack item it was picked from; null for the seller's own. */
  sourceId: string | null;
  image: string | null;
  /** The category it sits in (categories only, up to five levels, 0201); null for a main category and for every brand. */
  parentId: string | null;
  /** Products in this item and in every category inside it. */
  productCount: number;
  /** Products in this item alone (what deleting it unlinks). */
  ownProductCount: number;
  /** The description and search texts of its page (categories only, F-165). */
  pageText?: CategoryPageText;
};

/** A slim item for the product form's category picker. */
export type SellerTaxonomyOption = {
  id: string;
  name: string;
  nameAr: string | null;
  /** The Tallaby category it was picked from (categories only); null for the seller's own. */
  sourceId?: string | null;
  /** The category it sits in; null or absent for a main category. */
  parentId?: string | null;
  parentName?: string | null;
  parentNameAr?: string | null;
  /** The categories it sits in, main one first, for "Main › Sub › Sub" labels (F-125); absent on an option read alone. */
  path?: { name: string; nameAr: string | null }[];
};

/** A Tallaby pack suggestion shown while the seller types. */
export type PackSuggestion = {
  id: string;
  name: string;
  nameAr: string | null;
  image: string | null;
  /** Parent category name, to tell apart same-named categories. */
  parentName: string | null;
  parentNameAr: string | null;
};

const name = z.string().trim().min(1).max(TAXONOMY_NAME_MAX);
const optionalName = z
  .string()
  .trim()
  .max(TAXONOMY_NAME_MAX)
  .optional()
  .transform((v) => v || null);
/**
 * An uploaded image's public URL, or null to remove it. Leaving it out keeps
 * the current image. The server also checks it points at the seller uploads
 * folder (isSellerTaxonomyImage).
 */
const image = z.string().trim().max(TAXONOMY_IMAGE_URL_MAX).nullable().optional();
/**
 * The category to put it in (categories only, up to five levels): an id, or
 * null for a main category. Left out on add means a main category, on edit
 * keeps the current one. The server checks it (same store, levels, no loop).
 */
const parentId = z.uuid().nullable().optional();

/** Add: either a pack item (sourceId) or the seller's own name. */
export const addTaxonomyItemSchema = z.union([
  z.object({ sourceId: z.uuid(), parentId }).strict(),
  z.object({ name, nameAr: optionalName, image, parentId }).strict(),
]);

/**
 * The product form's category: a typed-in name, or a Tallaby category the
 * seller picked. Found in the seller's list, or added to it.
 */
export const ensureTaxonomyItemSchema = z.union([z.object({ name }).strict(), z.object({ sourceId: z.uuid() }).strict()]);

/** `pageText` (categories only) replaces the saved texts; left out, they stay. */
export const updateTaxonomyItemSchema = z.object({ name, nameAr: optionalName, image, parentId, pageText: categoryPageTextSchema.optional() }).strict();

/** The full list of the store's item ids, in the new order. The action checks the kind's own limit. */
export const reorderTaxonomySchema = z
  .array(z.uuid())
  .max(TAXONOMY_MAX_ITEMS.category)
  .refine((ids) => new Set(ids).size === ids.length);

export const productTaxonomySchema = z
  .object({
    sellerCategoryId: z.uuid().nullable(),
    sellerBrandId: z.uuid().nullable(),
  })
  .strict();

/** Error keys live under `categoriesBrands.errors`. */
export type TaxonomyErrorKey =
  | "invalidInput"
  | "invalidImage"
  | "invalidParent"
  | "childNameTaken"
  | "nameTakenThere"
  | "duplicate"
  | "limit"
  | "notFound"
  | "readOnly"
  | "generic";

export type TaxonomyResult<T = undefined> =
  | ({ success: true } & (T extends undefined ? object : { data: T }))
  | { success: false; error: TaxonomyErrorKey };
