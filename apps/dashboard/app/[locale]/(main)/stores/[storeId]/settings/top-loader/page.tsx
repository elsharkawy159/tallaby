import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old address of the top loader: it is in Brand & style › Loading screen (owner, 2026-12-30). */
export default async function TopLoaderRedirect({ params }: { params: Promise<{ storeId: string }> }) {
  return redirectToStorePage(params, undefined, "website/design#loading");
}
