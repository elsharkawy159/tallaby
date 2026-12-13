import { storeProductsHref } from "@/lib/products/product-routes.lib";
import type { SetupNextStep } from "@/app/[locale]/(main)/_components/setup-next-step.lib";

/**
 * What the "product added" toast offers next (ROADMAP.md F-145f/g,
 * docs/dashboard-ux-map.md §6 #21): add another product, and set delivery
 * prices while that is the store's next setup step. `next` is the header's
 * next step (/api/setup-next-step, the sidebar's selected store), so the
 * delivery link shows only when it is for this store.
 */
export function productNextActions(storeId: string, next: SetupNextStep | null): { addHref: string; deliveryHref: string | null } {
  const ownStore = `/stores/${encodeURIComponent(storeId)}/`;
  const deliveryHref = next && !next.done && next.key === "delivery" && next.href.startsWith(ownStore) ? next.href : null;
  return { addHref: storeProductsHref(storeId, "/add"), deliveryHref };
}
