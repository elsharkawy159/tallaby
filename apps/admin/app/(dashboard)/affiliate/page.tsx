import { AffiliateData } from "./affiliate.data";
import type { AffiliatesPageProps } from "./affiliate.types";

export const instant = true;

/** AffiliateData streams the list inside its own <Suspense>. */
export default function AffiliatePage({ searchParams }: AffiliatesPageProps) {
  return <AffiliateData searchParams={searchParams} />;
}
