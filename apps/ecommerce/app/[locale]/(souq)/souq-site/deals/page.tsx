import type { Metadata } from "next";
import { souqDealsMetadata, SouqDealsPageView } from "../_pages/deals-page.data";
import type { SouqRawQuery } from "../_pages/souq-page-props";

type Props = { searchParams: Promise<SouqRawQuery> };

/** Filtered, sorted or paged deals (dynamic). The clean URL is `cached/deals` (lib/souq-routing.ts). */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return souqDealsMetadata(await searchParams);
}

export default async function SouqDealsPage({ searchParams }: Props) {
  return <SouqDealsPageView raw={await searchParams} />;
}
