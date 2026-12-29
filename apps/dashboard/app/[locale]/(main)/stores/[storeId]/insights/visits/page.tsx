import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** The old Insights address of Reports › Statistics (F-191). The query is kept (`?range=30`). */
export default async function InsightsRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStorePage(params, searchParams.then((query) => ({ metric: "visits", ...query })), "reports/statistics");
}
