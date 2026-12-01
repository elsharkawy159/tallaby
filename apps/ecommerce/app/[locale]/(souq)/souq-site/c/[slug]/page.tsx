import type { Metadata } from "next";
import { souqCategoryMetadata, SouqCategoryPageView } from "../../_pages/category-page.data";
import type { SouqRawQuery } from "../../_pages/souq-page-props";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SouqRawQuery>;
};

/**
 * A filtered, sorted or paged category (dynamic). The clean URL is served from
 * `cached/c/[slug]` instead (lib/souq-routing.ts).
 */
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  return souqCategoryMetadata(slug, raw);
}

export default async function SouqCategoryPage({ params, searchParams }: Props) {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  return <SouqCategoryPageView slug={slug} raw={raw} />;
}
