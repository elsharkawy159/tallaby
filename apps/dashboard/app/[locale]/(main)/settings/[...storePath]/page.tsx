import { redirectStorelessPath } from "@/lib/navigation/storeless-redirect.server";

// Redirect page: reads the session and the URL and answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

/**
 * Store-less `/settings/<store settings page>/…` link (`/settings/payments`):
 * the same page of the sidebar's selected store (storeless-routes.lib.ts).
 * `/settings` (a redirect to Store settings), `/settings/plan` and
 * `/settings/fulfillment` are their own pages and never reach here; any
 * other path 404s.
 */
export default async function StorelessStoreSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ storePath: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ storePath }, query] = await Promise.all([params, searchParams]);
  return redirectStorelessPath(["settings", ...storePath], query);
}
