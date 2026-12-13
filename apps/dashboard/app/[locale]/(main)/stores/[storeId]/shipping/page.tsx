import { redirectToStorePage } from "@/lib/navigation/legacy-store-redirect.server";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/**
 * Old Store › Shipping URL: Delivery prices is a Store settings page since
 * F-145c (owner, 2026-12-13). The query and #free-shipping-style hashes are kept.
 */
export default async function StoreShippingRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStorePage(params, searchParams, "settings/delivery");
}
