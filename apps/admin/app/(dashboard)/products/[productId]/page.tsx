import { Suspense } from "react";
import { ProductDetailData } from "./product-detail.data";
import { ProductDetailSkeleton } from "./product-detail.skeleton";

export const metadata = { title: "Product" };
export const instant = true;

interface ProductPageProps {
  params: Promise<{ productId: string }>;
}

export default function ProductDetailsPage({ params }: ProductPageProps) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailContent params={params} />
    </Suspense>
  );
}

async function ProductDetailContent({ params }: ProductPageProps) {
  const { productId } = await params;

  return <ProductDetailData productId={productId} />;
}
