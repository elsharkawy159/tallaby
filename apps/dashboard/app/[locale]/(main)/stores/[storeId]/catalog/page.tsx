import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** The catalog choice moved to Store settings › General (2026-10-18); old links land there. */
export default async function StoreCatalogPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  redirect({ href: `/stores/${encodeURIComponent(storeId)}/settings#catalog-mode`, locale: await getLocale() });
}
