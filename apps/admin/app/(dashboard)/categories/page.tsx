import { Suspense } from "react";
import { AdminPage } from "@/components/admin-ui";
import { CategoriesData } from "./categories.data";
import { CategoriesSkeleton } from "./categories.skeleton";
import type { CategoriesPageProps } from "./categories.types";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/categories");
export const instant = true;

// CategoriesData awaits searchParams before its own <Suspense>, so it streams under this one.
export default function CategoriesPage({ searchParams }: CategoriesPageProps) {
  return (
    <AdminPage title={menuPage("/categories").title} description="The category tree every product is filed under">
      <Suspense fallback={<CategoriesSkeleton />}>
        <CategoriesData searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
