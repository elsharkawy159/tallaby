import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SouqPageFallback } from "@/components/souq/souq-page-fallback";
import { isPlaceholderParam, PLACEHOLDER_PARAM } from "@/lib/static-params.lib";
import { souqCategoryMetadata, SouqCategoryPageView } from "../../_pages/category-page.data";
import type { SouqRawQuery } from "../../_pages/souq-page-props";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SouqRawQuery>;
};

// The shell (header, footer, fallback) is kept per slug; the query streams in.
export function generateStaticParams() {
  return [{ slug: PLACEHOLDER_PARAM }];
}

/**
 * A filtered, sorted or paged category (dynamic). The clean URL is served from
 * `cached/c/[slug]` instead (lib/souq-routing.ts).
 */
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  return souqCategoryMetadata(slug, raw);
}

export default function SouqCategoryPage(props: Props) {
  return (
    <Suspense fallback={<SouqPageFallback />}>
      <SouqCategoryPageContent {...props} />
    </Suspense>
  );
}

async function SouqCategoryPageContent({ params, searchParams }: Props) {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  if (isPlaceholderParam(slug)) notFound();
  return <SouqCategoryPageView slug={slug} raw={raw} />;
}
