import { Link } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { listStoreLeadSettings } from "@workspace/lib/checkout-leads/server";
import { Note, PageHeader } from "@/components/seller-ui";
import { requireOrdersStoreAccess } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { storePageHref } from "@/lib/navigation/storeless-routes.lib";
import { PendingCartsView } from "./pending-carts.client";
import { parsePendingCartsFilters, PENDING_CART_MAX_AGE_DAYS } from "./pending-carts.lib";
import { listStorePendingCarts } from "./pending-carts.query";

/**
 * Orders › Pending carts (ROADMAP.md F-67): one page of the carts of a store the
 * session's seller owns: the store in the address (F-145d; stores are separate,
 * owner 2026-11-29; an old `?store=` link is ignored), or of a store shared
 * with a staff member whose role has orders.view (F-09d). Read fresh on every
 * request (personal data).
 */
export async function PendingCartsData({
  storeId,
  searchParams,
}: {
  /** Already checked by the page; requireOrdersStoreAccess checks it again below. */
  storeId: string;
  searchParams: { page?: unknown; size?: unknown };
}) {
  const [access, t, locale] = await Promise.all([
    requireOrdersStoreAccess(storeId, "orders.view"),
    getTranslations("pendingCarts"),
    getLocale(),
  ]);
  // The owner's other stores are none of a staff member's business (F-09d).
  const { stores } = access.actor.kind === "owner" ? await getSellerStores() : { stores: [access.store] };
  const picked = stores.find((s) => s.id === storeId) ?? null;
  const missedHref = storePageHref(storeId, "/orders/missed");
  const couponsHref = storePageHref(storeId, "/coupons");

  const header = (
    <>
      <PageHeader title={t("title")} description={t("description", { days: PENDING_CART_MAX_AGE_DAYS })} />
      <Note>
        {t("notCompletedHint")}{" "}
        <Link href={missedHref} className="text-(--s-link) underline-offset-4 hover:underline max-[600px]:inline-flex max-[600px]:min-h-10 max-[600px]:items-center">
          {t("notCompletedLink")}
        </Link>
      </Note>
    </>
  );

  if (!picked) {
    return (
      <>
        {header}
        <PendingCartsView list={{ carts: [], total: 0, page: 1, pages: 1, size: 20 }} store={null} storeName={null} couponsHref={couponsHref} />
      </>
    );
  }

  const { seller, store } = access;
  const filters = parsePendingCartsFilters(searchParams);
  // Sequential on purpose: the serverless pool is small.
  const list = await listStorePendingCarts(seller.sellerId, store.id, filters, locale);
  const settings = list.total > 0 ? await listStoreLeadSettings(seller.sellerId) : [];

  return (
    <>
      {header}
      <PendingCartsView
        key={store.id}
        list={list}
        store={settings.find((s) => s.storeId === store.id) ?? null}
        storeName={stores.length > 1 ? store.name : null}
        couponsHref={couponsHref}
      />
    </>
  );
}
