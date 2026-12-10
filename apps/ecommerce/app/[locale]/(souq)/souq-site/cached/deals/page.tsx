import type { Metadata } from "next";
import { souqDealsMetadata, SouqDealsPageView } from "../../_pages/deals-page.data";

/**
 * The clean deals URL (no filter, sort or page): prerendered, refreshed with
 * the catalog cache it reads (300 s). Reached only through lib/souq-routing.ts.
 */

export async function generateMetadata(): Promise<Metadata> {
  return souqDealsMetadata({});
}

export default function SouqCachedDealsPage() {
  return <SouqDealsPageView raw={{}} />;
}
