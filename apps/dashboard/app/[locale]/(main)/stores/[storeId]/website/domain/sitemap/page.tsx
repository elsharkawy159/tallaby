import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old Sitemap URL: the sitemap and robots addresses are on Tracking & pixels › Google Search Console. */
export default async function StoreSitemapRedirect({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  redirect({ href: `/stores/${encodeURIComponent(storeId)}/marketing/tracking/google-search-console`, locale: await getLocale() });
}
