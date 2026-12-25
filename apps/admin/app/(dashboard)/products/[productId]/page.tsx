import { Suspense } from "react";
import type { RawSearchParams } from "../../_components/data-table/search-params";
import { ProductDetailData } from "./product-detail.data";
import { ProductDetailSkeleton } from "./product-detail.skeleton";

export const metadata = { title: "Product" };
export const instant = true;

interface ProductPageProps {
  params: Promise<{ productId: string }>;
  searchParams: Promise<RawSearchParams>;
}

export default function ProductDetailsPage({ params, searchParams }: ProductPageProps) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProductDetailContent({ params, searchParams }: ProductPageProps) {
  const { productId } = await params;
  const { tab } = await searchParams;

  return <ProductDetailData productId={productId} tab={tab} />;
}
