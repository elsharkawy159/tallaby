import { Suspense } from "react";
import { AdminPage, PageSkeleton } from "@/components/admin-ui";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { AddCategoryButton, RefreshCategoriesButton } from "./categories.client";
import { CategoriesData } from "./categories.data";
import type { CategoriesPageProps } from "./categories.types";

export const metadata = pageMetadata("/categories");
export const instant = true;

export default function CategoriesPage({ searchParams }: CategoriesPageProps) {
  return (
    <AdminPage
      title={menuPage("/categories").title}
      description="The category tree every product is filed under"
      actions={
        <>
          <RefreshCategoriesButton />
          <AddCategoryButton />
        </>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <CategoriesData searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
