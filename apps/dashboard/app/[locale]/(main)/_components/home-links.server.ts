import { getLocale } from "next-intl/server";
import { getPathname } from "@/i18n/navigation";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { accountPageHref } from "@/lib/stores/open-store.lib";
import type { HomeChannel } from "./home.shared";

/**
 * A home link to an account-level page (/orders, /coupons…), which shows the
 * sidebar's selected store (owner, 2026-11-29). When the home shows one store
 * that isn't the selected one (`?channel=<id>`), the link goes through the
 * open-store route, which selects that store first (docs/dashboard-ux-map.md
 * §5.1 B3); for every store, or the selected one, it is the plain path.
 * Render the result with `isRouteHandlerHref` in mind (a plain `<a>`).
 */
export async function homeAccountHref(path: string, channel: HomeChannel): Promise<string> {
  if (channel === "all" || channel === "marketplace") return path;
  const [{ selected }, locale] = await Promise.all([getSellerStores(), getLocale()]);
  return accountPageHref(path, channel, selected?.id ?? null, (p) => getPathname({ href: p, locale }));
}
