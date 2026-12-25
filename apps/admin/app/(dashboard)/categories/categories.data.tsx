import { getAllCategories } from "@/actions/categories";
import { LoadError } from "@/components/admin-ui";
import { CategoriesContent } from "./categories.client";
import { parseCategoriesParams } from "./categories.params";
import type { CategoriesPageProps, Category } from "./categories.types";

/** Only the main categories; a branch loads its own when it opens. */
export async function CategoriesData({ searchParams }: CategoriesPageProps) {
  const { locale, search, limit, offset } = parseCategoriesParams(await searchParams);
  const result = await getAllCategories({ locale, parentId: null, search, limit, offset });
  if (!result.success) return <LoadError message="The categories could not be loaded." />;
  return <CategoriesContent rootCategories={(result.data ?? []) as Category[]} locale={locale} search={search} />;
}
