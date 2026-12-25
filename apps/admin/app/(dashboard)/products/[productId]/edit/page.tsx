import { Suspense } from "react";
import { notFound } from "next/navigation";

import { getProductById } from "@/actions/products";
import { getProductFormOptions } from "@/actions/products-list";
import { ProductForm } from "../../_components/form";
import { getStorefrontBaseUrl, transformProductForForm } from "../../products.lib";
import { FormSkeleton } from "@/app/(dashboard)/_components/skeletons/page-skeletons";

export const metadata = { title: "Edit product" };
export const instant = true;

interface EditProductPageProps {
  params: Promise<{ productId: string }>;
}

export default function EditProductPage({ params }: EditProductPageProps) {
  return (
    <Suspense fallback={<FormSkeleton fields={8} />}>
      <EditProductContent params={params} />
    </Suspense>
  );
}

async function EditProductContent({ params }: EditProductPageProps) {
  const { productId } = await params;

  // Sequential: the serverless DB pool is small (see products.data.tsx).
  const productResult = await getProductById(productId);
  if (!productResult.success || !productResult.data) {
    notFound();
  }
  const optionsResult = await getProductFormOptions();

  return (
    <ProductForm
      productId={productId}
      initialData={transformProductForForm(productResult.data)}
      brands={optionsResult.success ? optionsResult.data.brands : []}
      categories={optionsResult.success ? optionsResult.data.categories : []}
      storefrontBaseUrl={getStorefrontBaseUrl()}
    />
  );
}
