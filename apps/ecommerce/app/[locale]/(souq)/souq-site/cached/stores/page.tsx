import type { Metadata } from "next";
import { souqStoresMetadata, SouqStoresPageView } from "../../_pages/stores-page.data";

/**
 * The clean stores index URL (no department or page): ISR every 300 s, like
 * the catalog cache it reads. Reached only through lib/souq-routing.ts.
 */
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return souqStoresMetadata({});
}

export default function SouqCachedStoresPage() {
  return <SouqStoresPageView raw={{}} />;
}
