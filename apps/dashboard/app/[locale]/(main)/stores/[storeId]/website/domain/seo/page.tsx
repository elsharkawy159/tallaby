import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old SEO URL: SEO has its own page, Website › SEO, since 2026-11-09. */
export default async function StoreSeoRedirect({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  redirect({ href: `/stores/${encodeURIComponent(storeId)}/website/seo`, locale: await getLocale() });
}
