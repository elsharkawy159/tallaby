import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Products › Trash moved to Store settings › Trash (owner, 2026-11-27); old links land there. */
export default async function ProductTrashRedirect({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  redirect({ href: `/stores/${encodeURIComponent(storeId)}/settings/trash`, locale: await getLocale() });
}
