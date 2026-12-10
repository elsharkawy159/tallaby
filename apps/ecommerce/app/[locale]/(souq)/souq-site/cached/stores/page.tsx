import type { Metadata } from "next";
import { souqStoresMetadata, SouqStoresPageView } from "../../_pages/stores-page.data";

/**
 * The clean stores index URL (no department or page): prerendered, refreshed
 * with the catalog cache it reads (300 s). Reached only through lib/souq-routing.ts.
 */

export async function generateMetadata(): Promise<Metadata> {
  return souqStoresMetadata({});
}

export default function SouqCachedStoresPage() {
  return <SouqStoresPageView raw={{}} />;
}
