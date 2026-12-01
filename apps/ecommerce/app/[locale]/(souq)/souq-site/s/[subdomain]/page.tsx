import type { Metadata } from "next";
import { souqStoreMetadata, SouqStorePageView } from "../../_pages/store-page.data";
import type { SouqRawQuery } from "../../_pages/souq-page-props";

type Props = {
  params: Promise<{ subdomain: string }>;
  searchParams: Promise<SouqRawQuery>;
};

/**
 * A store's page with a filter, sort or page (dynamic). The clean URL is served
 * from `cached/s/[subdomain]` instead (lib/souq-routing.ts).
 */
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ subdomain }, raw] = await Promise.all([params, searchParams]);
  return souqStoreMetadata(subdomain, raw);
}

export default async function SouqStorePage({ params, searchParams }: Props) {
  const [{ subdomain }, raw] = await Promise.all([params, searchParams]);
  return <SouqStorePageView subdomain={subdomain} raw={raw} />;
}
