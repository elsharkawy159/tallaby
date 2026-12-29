import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// Redirect page: answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

type Props = { params: Promise<{ storeId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Store › Analytics moved to Insights › Visits (F-145d): `/stores/<id>/analytics` →
 * `/stores/<id>/reports/statistics`, same store, query kept (`?range=7`; weekly insights
 * emails already sent link here). The new page checks the store against the session.
 */
export default async function LegacyStoreAnalyticsPage({ params, searchParams }: Props) {
  // It was the visits page: open that number.
  return redirectToStorePage(params, searchParams.then((query) => ({ metric: "visits", ...query })), "reports/statistics");
}
