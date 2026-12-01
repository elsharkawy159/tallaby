import type { Metadata } from "next";
import { souqCategoryMetadata, SouqCategoryPageView } from "../../../_pages/category-page.data";

type Props = { params: Promise<{ slug: string }> };

/**
 * The clean category URL (no filter, sort or page): ISR, rendered on the first
 * visit and refreshed every 300 s, like the catalog cache it reads. Reached only
 * through lib/souq-routing.ts; filtered URLs go to `c/[slug]`.
 */
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return souqCategoryMetadata((await params).slug, {});
}

export default async function SouqCachedCategoryPage({ params }: Props) {
  return <SouqCategoryPageView slug={(await params).slug} raw={{}} />;
}
