import type { Metadata } from "next";
import { souqStoreMetadata, SouqStorePageView } from "../../../_pages/store-page.data";

type Props = { params: Promise<{ subdomain: string }> };

/**
 * A store's clean Souq URL (no filter, sort or page): ISR, rendered on the
 * first visit and refreshed every 300 s, like the catalog cache it reads.
 * Reached only through lib/souq-routing.ts; filtered URLs go to `s/[subdomain]`.
 */
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return souqStoreMetadata((await params).subdomain, {});
}

export default async function SouqCachedStorePage({ params }: Props) {
  return <SouqStorePageView subdomain={(await params).subdomain} raw={{}} />;
}
