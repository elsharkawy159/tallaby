import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old Tracking tools › Search Console URL: the Google Search Console app's own page in the App Center since F-145c (D7, owner 2026-12-13). */
export default async function SearchConsoleRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStorePage(params, searchParams, "apps/google-search-console/settings");
}
