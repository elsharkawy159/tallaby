import { storePageHref } from "@/lib/navigation/storeless-routes.lib";
import { getSellerStores } from "@/lib/stores/current-store.server";
import type { HomeChannel } from "./home.shared";

/**
 * A home link to a page about the store the home shows (`?channel=<id>`), else
 * the sidebar's selected store (owner, 2026-11-29). The pages it links (/orders,
 * /coupons, /reviews, …) live under their store since F-145d (`storePageHref`), so
 * the link goes straight to `/stores/<id>/…`; the page checks the store belongs to
 * the session's seller. With no store it is the old address, which sends the
 * seller to My stores.
 */
export async function homeAccountHref(path: string, channel: HomeChannel): Promise<string> {
  const single = channel !== "all" && channel !== "marketplace";
  if (single) return storePageHref(channel, path);
  const { selected } = await getSellerStores();
  return storePageHref(selected?.id ?? null, path);
}
