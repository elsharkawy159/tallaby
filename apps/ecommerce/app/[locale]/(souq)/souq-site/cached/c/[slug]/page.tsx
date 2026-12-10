import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPlaceholderParam, PLACEHOLDER_PARAM } from "@/lib/static-params.lib";
import { souqCategoryMetadata, SouqCategoryPageView } from "../../../_pages/category-page.data";

type Props = { params: Promise<{ slug: string }> };

/**
 * The clean category URL (no filter, sort or page): ISR, rendered on the first
 * visit and refreshed with the catalog cache it reads (300 s). Reached only
 * through lib/souq-routing.ts; filtered URLs go to `c/[slug]`.
 */
export function generateStaticParams() {
  return [{ slug: PLACEHOLDER_PARAM }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (isPlaceholderParam(slug)) notFound();
  return souqCategoryMetadata(slug, {});
}

export default async function SouqCachedCategoryPage({ params }: Props) {
  const { slug } = await params;
  if (isPlaceholderParam(slug)) notFound();
  return <SouqCategoryPageView slug={slug} raw={{}} />;
}
