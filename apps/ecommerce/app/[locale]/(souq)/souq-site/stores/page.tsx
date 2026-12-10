import type { Metadata } from "next";
import { Suspense } from "react";
import { SouqPageFallback } from "@/components/souq/souq-page-fallback";
import { souqStoresMetadata, SouqStoresPageView } from "../_pages/stores-page.data";
import type { SouqRawQuery } from "../_pages/souq-page-props";

type Props = { searchParams: Promise<SouqRawQuery> };

/** The stores index with a department or page (dynamic). The clean URL is `cached/stores` (lib/souq-routing.ts). */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return souqStoresMetadata(await searchParams);
}

export default function SouqStoresPage(props: Props) {
  return (
    <Suspense fallback={<SouqPageFallback />}>
      <SouqStoresPageContent {...props} />
    </Suspense>
  );
}

async function SouqStoresPageContent({ searchParams }: Props) {
  return <SouqStoresPageView raw={await searchParams} />;
}
