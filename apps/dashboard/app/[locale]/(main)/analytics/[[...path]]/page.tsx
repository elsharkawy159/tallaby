import { redirectStorelessPath } from "@/lib/navigation/storeless-redirect.server";

// Redirect page: reads the session and the URL and answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

/**
 * Store-less `/analytics/…` link: the same page of the sidebar's selected store
 * (storeless-routes.lib.ts). `/analytics` itself is Insights › Visits since F-145d,
 * so it goes straight there (one hop, not through `/stores/<id>/analytics`).
 */
export default async function StorelessAnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ path }, query] = await Promise.all([params, searchParams]);
  return path?.length
    ? redirectStorelessPath(["analytics", ...path], query)
    : redirectStorelessPath(["stores", "reports", "statistics"], { metric: "visits", ...query });
}
