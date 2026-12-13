import { getLocale } from "next-intl/server";
import { getPathname } from "@/i18n/navigation";
import { storePageHref } from "@/lib/navigation/storeless-routes.lib";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { accountPageHref } from "@/lib/stores/open-store.lib";
import type { HomeChannel } from "./home.shared";

/**
 * A home link to a page about the store the home shows (`?channel=<id>`), else
 * the sidebar's selected store (owner, 2026-11-29).
 * - Pages under their store since F-145d (/orders…, /orders/customers;
 *   `storePageHref`) link straight to `/stores/<id>/…`; the page checks the store.
 * - Account-level pages (/coupons…) show the selected store: when the home
 *   shows one store that isn't the selected one, the link goes through the
 *   open-store route, which selects that store first (docs/dashboard-ux-map.md
 *   §5.1 B3); for every store, or the selected one, it is the plain path.
 * Render the result with `isRouteHandlerHref` in mind (a plain `<a>`).
 */
export async function homeAccountHref(path: string, channel: HomeChannel): Promise<string> {
  const single = channel !== "all" && channel !== "marketplace";
  const [{ selected }, locale] = await Promise.all([getSellerStores(), getLocale()]);
  const direct = storePageHref(single ? channel : (selected?.id ?? null), path);
  if (direct !== path || !single) return direct;
  return accountPageHref(path, channel, selected?.id ?? null, (p) => getPathname({ href: p, locale }));
}
