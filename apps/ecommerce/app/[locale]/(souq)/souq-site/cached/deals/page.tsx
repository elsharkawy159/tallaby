import type { Metadata } from "next";
import { souqDealsMetadata, SouqDealsPageView } from "../../_pages/deals-page.data";

/**
 * The clean deals URL (no filter, sort or page): ISR every 300 s, like the
 * catalog cache it reads. Reached only through lib/souq-routing.ts.
 */
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return souqDealsMetadata({});
}

export default function SouqCachedDealsPage() {
  return <SouqDealsPageView raw={{}} />;
}
