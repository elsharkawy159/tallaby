import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPlaceholderParam, PLACEHOLDER_PARAM } from "@/lib/static-params.lib";
import { souqStoreMetadata, SouqStorePageView } from "../../../_pages/store-page.data";

type Props = { params: Promise<{ subdomain: string }> };

/**
 * A store's clean Souq URL (no filter, sort or page): ISR, rendered on the
 * first visit and refreshed with the catalog cache it reads (300 s).
 * Reached only through lib/souq-routing.ts; filtered URLs go to `s/[subdomain]`.
 */
export function generateStaticParams() {
  return [{ subdomain: PLACEHOLDER_PARAM }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subdomain } = await params;
  if (isPlaceholderParam(subdomain)) notFound();
  return souqStoreMetadata(subdomain, {});
}

export default async function SouqCachedStorePage({ params }: Props) {
  const { subdomain } = await params;
  if (isPlaceholderParam(subdomain)) notFound();
  return <SouqStorePageView subdomain={subdomain} raw={{}} />;
}
