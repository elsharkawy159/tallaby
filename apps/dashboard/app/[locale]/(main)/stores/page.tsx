import { Suspense } from "react";
import { PageContainer } from "@/components/seller-ui";
import { StoresData } from "./stores.data";
import { StoresSkeleton } from "./stores.skeleton";

export const instant = true;

type SearchParams = { create?: string };

export default function StoresPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <PageContainer>
      <Suspense fallback={<StoresSkeleton />}>
        <StoresContent searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function StoresContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { create } = await searchParams;
  return <StoresData openCreate={create === "1"} />;
}
