import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SouqPageFallback } from "@/components/souq/souq-page-fallback";
import { isPlaceholderParam, PLACEHOLDER_PARAM } from "@/lib/static-params.lib";
import { souqStoreMetadata, SouqStorePageView } from "../../_pages/store-page.data";
import type { SouqRawQuery } from "../../_pages/souq-page-props";

type Props = {
  params: Promise<{ subdomain: string }>;
  searchParams: Promise<SouqRawQuery>;
};

// The shell (header, footer, fallback) is kept per subdomain; the query streams in.
export function generateStaticParams() {
  return [{ subdomain: PLACEHOLDER_PARAM }];
}

/**
 * A store's page with a filter, sort or page (dynamic). The clean URL is served
 * from `cached/s/[subdomain]` instead (lib/souq-routing.ts).
 */
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ subdomain }, raw] = await Promise.all([params, searchParams]);
  return souqStoreMetadata(subdomain, raw);
}

export default function SouqStorePage(props: Props) {
  return (
    <Suspense fallback={<SouqPageFallback />}>
      <SouqStorePageContent {...props} />
    </Suspense>
  );
}

async function SouqStorePageContent({ params, searchParams }: Props) {
  const [{ subdomain }, raw] = await Promise.all([params, searchParams]);
  if (isPlaceholderParam(subdomain)) notFound();
  return <SouqStorePageView subdomain={subdomain} raw={raw} />;
}
