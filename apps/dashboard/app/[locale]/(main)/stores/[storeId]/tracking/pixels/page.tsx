import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old Tracking tools › Pixel settings URL: the pixel ids live in Store settings › Tracking & pixels since F-145c (owner, 2026-12-13). */
export default async function PixelSettingsRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStorePage(params, searchParams, "settings/tracking");
}
