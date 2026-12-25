import type { Category, Locale } from "./categories.types";

/** The name in the language on show, or the other one when it is missing. */
export function categoryName(category: Pick<Category, "name" | "nameAr">, locale: Locale): string {
  const [shown, other] = locale === "ar" ? [category.nameAr, category.name] : [category.name, category.nameAr];
  return shown || other || "Unnamed";
}

/** Generates a slug from a category name */
export function generateCategorySlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-");
}
