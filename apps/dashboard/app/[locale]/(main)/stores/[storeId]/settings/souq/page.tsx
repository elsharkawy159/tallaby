import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old address of the Tallaby Souq switches: sellers no longer manage Souq (owner, 2026-12-30); Admin still can. */
export default async function StoreSouqRedirect({ params }: { params: Promise<{ storeId: string }> }) {
  return redirectToStorePage(params, undefined, "settings");
}
