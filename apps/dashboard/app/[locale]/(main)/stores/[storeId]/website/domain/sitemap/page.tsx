import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old Sitemap URL: the sitemap and robots addresses live in Apps › Google Search Console since 2026-11-27. */
export default async function StoreSitemapRedirect({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  redirect({ href: `/stores/${encodeURIComponent(storeId)}/apps/google-search-console/settings`, locale: await getLocale() });
}
