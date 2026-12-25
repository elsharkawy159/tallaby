import { Suspense } from "react";
import { RefreshCw } from "lucide-react";
import { AdminPage } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { ProductsPageData } from "./products.data";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/products");
export const instant = true;

interface ProductsPageProps {
  searchParams: Promise<RawSearchParams>;
}

export default function ProductsPage({ searchParams }: ProductsPageProps) {
  return (
    <AdminPage title={menuPage("/products").title} description="Every product across all stores. The ones waiting for approval come first.">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <ProductsPageData searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
