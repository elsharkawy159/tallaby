import { MAX_CATEGORY_DEPTH } from "@workspace/lib/store-sites/category-tree";
import { z } from "zod";
import { TAXONOMY_MAX_ITEMS, TAXONOMY_NAME_MAX, type SellerTaxonomyItem } from "./categories-brands.dto";

/** Products › Categories as a tree (ROADMAP.md F-125): moves, pasted lists, deletes and the products in a category. */

/** Everything the Categories page shows: the tree in order, and the products with no category. */
export type CategoryTreeData = { items: SellerTaxonomyItem[]; noCategoryCount: number };

/**
 * One move: the category, where it goes (null: a main category) and every
 * category of that place in its new order, the moved one included.
 */
export const moveCategorySchema = z
  .object({
    id: z.uuid(),
    parentId: z.uuid().nullable(),
    orderedIds: z.array(z.uuid()).min(1).max(TAXONOMY_MAX_ITEMS.category),
  })
  .strict()
  .refine((v) => v.parentId !== v.id && v.orderedIds.includes(v.id) && new Set(v.orderedIds).size === v.orderedIds.length);

/** Lines one pasted list may have. */
export const PASTE_MAX_LINES = 200;

/** A pasted list, top to bottom; `level` 0 sits directly in `parentId`, and a line is at most one level below the one above it. */
export const addCategoriesBulkSchema = z
  .object({
    parentId: z.uuid().nullable().optional(),
    rows: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(TAXONOMY_NAME_MAX),
            level: z
              .number()
              .int()
              .min(0)
              .max(MAX_CATEGORY_DEPTH - 1),
          })
          .strict(),
      )
      .min(1)
      .max(PASTE_MAX_LINES)
      .refine((rows) => rows.every((row, i) => row.level <= (i === 0 ? 0 : rows[i - 1]!.level + 1))),
  })
  .strict();

/**
 * Deleting a category that isn't empty. `productsTo`: the category its own
 * products move to, null for none. `childrenTo`: where the categories directly
 * inside it go, "up" for the place it sits in itself.
 */
export const deleteCategorySchema = z
  .object({
    productsTo: z.uuid().nullable().default(null),
    childrenTo: z.union([z.literal("up"), z.uuid()]).default("up"),
  })
  .strict();
export type DeleteCategoryChoices = { productsTo: string | null; childrenTo: "up" | string };

export const CATEGORY_PRODUCTS_PAGE_SIZE = 24;
/** Products moved at once. */
export const MOVE_PRODUCTS_MAX = 200;

export const listCategoryProductsSchema = z
  .object({
    /** The category whose own products to list; null for products with none. */
    categoryId: z.uuid().nullable(),
    query: z.string().trim().max(80).default(""),
    page: z.number().int().min(1).max(10_000).default(1),
  })
  .strict();

export type CategoryProductRow = { id: string; title: string; image: string | null; status: string };
export type CategoryProductsPage = { products: CategoryProductRow[]; total: number; page: number };

export const moveProductsSchema = z
  .object({
    productIds: z.array(z.uuid()).min(1).max(MOVE_PRODUCTS_MAX),
    /** Where they go; null takes them out of their category. */
    categoryId: z.uuid().nullable(),
  })
  .strict();
