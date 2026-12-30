import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/** Old address of Round prices: an app again (owner, 2026-12-30). */
export default async function PriceRoundingRedirect({ params }: { params: Promise<{ storeId: string }> }) {
  return redirectToStorePage(params, undefined, "apps/price-rounding/settings");
}
