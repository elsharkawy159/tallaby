import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old address of Contact: it is a section of General (owner, 2026-12-30). */
export default async function StoreContactRedirect({ params }: { params: Promise<{ storeId: string }> }) {
  return redirectToStorePage(params, undefined, "settings#contact");
}
