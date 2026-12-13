import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old SEO URL: SEO is Store settings › SEO since F-145c (owner, 2026-12-13; its own page since 2026-11-09). */
export default async function StoreSeoRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStorePage(params, searchParams, "settings/seo");
}
