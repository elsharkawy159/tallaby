import { Suspense } from "react";
import { CategoriesData } from "./categories.data";
import { CategoriesSkeleton } from "./categories.skeleton";
import type { CategoriesPageProps } from "./categories.types";

export const instant = true;

// CategoriesData awaits searchParams before its own <Suspense>, so it streams under this one.
export default function CategoriesPage({ searchParams }: CategoriesPageProps) {
  return (
    <Suspense fallback={<CategoriesSkeleton />}>
      <CategoriesData searchParams={searchParams} />
    </Suspense>
  );
}
