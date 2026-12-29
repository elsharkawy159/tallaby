import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old Store settings › Tracking & pixels URL (F-145c): under Marketing since F-193. */
export default async function StoreTrackingRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStorePage(params, searchParams, "marketing/tracking");
}
