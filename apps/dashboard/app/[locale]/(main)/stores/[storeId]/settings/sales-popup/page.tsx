import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/**
 * The old Store settings › Sales pop-up URL (ROADMAP.md F-22): a Marketing tool
 * since F-193. The page it opens checks the store against the session.
 */
export default async function StoreSalesPopupPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  redirect({ href: `/stores/${encodeURIComponent(storeId)}/marketing/tools/sales-popup`, locale: await getLocale() });
}
