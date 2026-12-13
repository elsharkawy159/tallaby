import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old Tracking tools › Google Analytics URL: the Google Analytics app's own page in the App Center since F-145c (D7, owner 2026-12-13). */
export default async function GoogleAnalyticsRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStorePage(params, searchParams, "apps/google-analytics/settings");
}
