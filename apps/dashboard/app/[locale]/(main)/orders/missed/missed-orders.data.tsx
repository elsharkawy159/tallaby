import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { listStoreCheckoutLeads, listStoreLeadSettings } from "@workspace/lib/checkout-leads/server";
import type { LeadRange, LeadStatus } from "@workspace/lib/checkout-leads";
import { Note, PageHeader } from "@/components/seller-ui";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { storePageHref } from "@/lib/navigation/storeless-routes.lib";
import { MissedOrdersView } from "./missed-orders.client";

/**
 * Orders › Not completed (0120, ROADMAP.md F-03): open missed-order leads of
 * the store in the address, newest first (F-145d; stores are separate, owner
 * 2026-11-29; an old `?store=` link is ignored). Read fresh on every request
 * (personal data, never cached).
 */
export async function MissedOrdersData({
  storeId,
  range,
  status,
}: {
  /** Already checked against the session's seller (loadStorePageAccess). */
  storeId: string;
  range: LeadRange;
  status: LeadStatus;
}) {
  const [seller, t] = await Promise.all([requireSeller(), getTranslations("missedOrders")]);
  const [allStores, storeMoney] = await Promise.all([listStoreLeadSettings(seller.sellerId), loadStoreMoney(seller.sellerId)]);
  // The lead query re-checks the seller.
  const stores = allStores.filter((s) => s.storeId === storeId);
  const leads = await listStoreCheckoutLeads(seller.sellerId, { storeId, range, status });

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Note>
        {t("pendingCartsHint")}{" "}
        <Link
          href={storePageHref(storeId, "/orders/pending-carts")}
          className="text-(--s-link) underline-offset-4 hover:underline max-[600px]:inline-flex max-[600px]:min-h-10 max-[600px]:items-center"
        >
          {t("pendingCartsLink")}
        </Link>
      </Note>
      <MissedOrdersView storeMoney={storeMoney} leads={leads} stores={stores} storeId={storeId} range={range} status={status} />
    </>
  );
}
