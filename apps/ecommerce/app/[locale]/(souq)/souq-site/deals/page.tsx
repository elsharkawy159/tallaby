import type { Metadata } from "next";
import { Suspense } from "react";
import { SouqPageFallback } from "@/components/souq/souq-page-fallback";
import { souqDealsMetadata, SouqDealsPageView } from "../_pages/deals-page.data";
import type { SouqRawQuery } from "../_pages/souq-page-props";

type Props = { searchParams: Promise<SouqRawQuery> };

/** Filtered, sorted or paged deals (dynamic). The clean URL is `cached/deals` (lib/souq-routing.ts). */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return souqDealsMetadata(await searchParams);
}

export default function SouqDealsPage(props: Props) {
  return (
    <Suspense fallback={<SouqPageFallback />}>
      <SouqDealsPageContent {...props} />
    </Suspense>
  );
}

async function SouqDealsPageContent({ searchParams }: Props) {
  return <SouqDealsPageView raw={await searchParams} />;
}
