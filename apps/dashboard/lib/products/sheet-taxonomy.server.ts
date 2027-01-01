import { loadSellerTaxonomyOptions } from "@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/categories-brands.data";
import { ensureTaxonomyItem } from "@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/categories-brands.server";
import { suggestCategories } from "@/app/[locale]/(main)/stores/[storeId]/products/add/add-product.lib";
import { indexTallabyCategories, tallabyCategoryFor } from "@/app/[locale]/(main)/stores/[storeId]/products/add/category-search.lib";
import { loadAllCategories } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file-categories.server";
import { categorySegments, matchStoreCategory } from "@/lib/product-sheet.lib";
import { taxonomyScopeOf, type ProductStoreContext } from "./product-store.server";

export type SheetCategory = {
  /** Tallaby's category, which every product still needs; picked as the product form picks it. */
  categoryId: string;
  /** The store's own category; absent when the cell names a new one. */
  sellerCategoryId?: string;
  /** A category the store doesn't have yet: added when the product is saved. */
  newCategoryName?: string;
  label: string;
};

/** Reads the "Category" cells of one sheet, against the lists of a store that was already checked. */
export async function sheetCategoryReader(ctx: Pick<ProductStoreContext, "seller" | "store" | "catalogSplit">) {
  const [{ categories: storeCategories }, categories] = await Promise.all([
    loadSellerTaxonomyOptions(taxonomyScopeOf(ctx), { brands: false }),
    loadAllCategories(),
  ]);
  const tallaby = indexTallabyCategories(categories, "en");

  return (cell: string, titles: string[]): SheetCategory | null => {
    const option = matchStoreCategory(storeCategories, cell);
    if (option) {
      const categoryId = tallabyCategoryFor({ kind: "store", option }, { categories, tallaby, titles });
      return categoryId ? { categoryId, sellerCategoryId: option.id, label: cell } : null;
    }
    const name = categorySegments(cell).pop();
    if (!name) {
      const guess = suggestCategories(categories, { titles }, 1)[0]?.category;
      return guess ? { categoryId: guess.id, label: guess.nameAr || guess.name } : null;
    }
    const exact = tallaby.find(({ category }) => [category.name, category.nameAr].some((label) => label?.trim().toLowerCase() === name.toLowerCase()));
    const categoryId = exact?.category.id ?? tallabyCategoryFor({ kind: "new", name }, { categories, tallaby, titles });
    return categoryId ? { categoryId, newCategoryName: name, label: name } : null;
  };
}

/** Finds or adds a category or brand of the store by name, each name once per request. */
export function sheetTaxonomySaver(storeId: string) {
  const seen = new Map<string, Promise<string | null>>();
  return (kind: "category" | "brand", name: string) => {
    const key = `${kind}:${name.toLowerCase()}`;
    let found = seen.get(key);
    if (!found) {
      found = ensureTaxonomyItem(storeId, kind, { name }).then((result) => (result.success ? result.data.id : null));
      seen.set(key, found);
    }
    return found;
  };
}
