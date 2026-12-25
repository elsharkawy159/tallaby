"use client";

import { useQuery } from "@tanstack/react-query";
import { getAllCategories } from "@/actions/categories";
import type { Category } from "../categories.types";

export const CATEGORY_CHILDREN_KEY = "category-children";

/** The categories right under one, kept until the tree is refreshed. Call it only in an open branch. */
export function useCategoryChildren(categoryId: string) {
  return useQuery({
    queryKey: [CATEGORY_CHILDREN_KEY, categoryId],
    staleTime: Infinity,
    queryFn: async () => {
      const result = await getAllCategories({ parentId: categoryId });
      if (!result.success) throw new Error("The sub-categories could not be loaded.");
      return (result.data ?? []) as Category[];
    },
  });
}
