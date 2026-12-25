import { Suspense } from "react";
import { notFound } from "next/navigation";

import { getProductById } from "@/actions/products";
import { getProductFormOptions } from "@/actions/products-list";
import { ProductForm } from "../../_components/form";
import { getStorefrontBaseUrl, productNotFound, transformProductForForm } from "../../products.lib";
import { LoadError, PageSkeleton } from "@/components/admin-ui";
import { loadStoreOrigins } from "@/lib/products/store-origins.server";
import { isUuid } from "@workspace/lib/admin";

export const metadata = { title: "Edit product" };
export const instant = true;

interface EditProductPageProps {
  params: Promise<{ productId: string }>;
}

export default function EditProductPage({ params }: EditProductPageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="form" />}>
      <EditProductContent params={params} />
    </Suspense>
  );
}

async function EditProductContent({ params }: EditProductPageProps) {
  const { productId } = await params;
  if (!isUuid(productId)) notFound();

  // Sequential: the serverless DB pool is small (see products.data.tsx).
  const productResult = await getProductById(productId);
  if (!productResult.success || !productResult.data) {
    if (productNotFound(productResult)) notFound();
    return <LoadError message="The product could not be loaded." />;
  }
  const optionsResult = await getProductFormOptions();
  const { storeId } = productResult.data;
  const origins = await loadStoreOrigins([storeId]).catch(() => new Map<string, string>());

  // Without the lists the category can't be shown or changed, but every other field still saves.
  return (
    <>
      {!optionsResult.success && (
        <div className="mb-4">
          <LoadError message="The categories and brands could not be loaded." />
        </div>
      )}
      <ProductForm
        productId={productId}
        initialData={transformProductForForm(productResult.data)}
        brands={optionsResult.success ? optionsResult.data.brands : []}
        categories={optionsResult.success ? optionsResult.data.categories : []}
        storefrontBaseUrl={(storeId && origins.get(storeId)) || getStorefrontBaseUrl()}
      />
    </>
  );
}
