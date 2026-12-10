import { Suspense } from "react";
import { VendorProductsData } from "./_components/vendor-products.data";
import { VendorProductsSkeleton } from "./_components/vendor-products.skeleton";
import { PageContainer } from "@/components/seller-ui";

export const instant = true;

type Props = {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Products of the store in the URL (ROADMAP.md F-87c slice 2); VendorProductsData checks it against the session. */
export default function ProductsPage({ params, searchParams }: Props) {
  return (
    <PageContainer>
      <Suspense fallback={<VendorProductsSkeleton />}>
        <ProductsContent params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function ProductsContent({ params, searchParams }: Props) {
  const [{ storeId }, query] = await Promise.all([params, searchParams]);
  return <VendorProductsData storeId={storeId} searchParams={query} />;
}
