import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { listStoreCheckoutLeads, listStoreLeadSettings } from "@workspace/lib/checkout-leads/server";
import type { LeadRange, LeadStatus } from "@workspace/lib/checkout-leads";
import { Note, PageHeader } from "@/components/seller-ui";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { MissedOrdersView } from "./missed-orders.client";

/**
 * Orders › Not completed (0120, ROADMAP.md F-03): open missed-order leads of
 * the store selected in the sidebar, newest first (stores are separate, owner
 * 2026-11-29; an old `?store=` link is ignored). A seller with no store reads
 * the account, which has no lead. Read fresh on every request (personal data,
 * never cached).
 */
export async function MissedOrdersData({
  range,
  status,
}: {
  range: LeadRange;
  status: LeadStatus;
}) {
  const [seller, t, { selected }] = await Promise.all([requireSeller(), getTranslations("missedOrders"), getSellerStores()]);
  const [allStores, storeMoney] = await Promise.all([listStoreLeadSettings(seller.sellerId), loadStoreMoney(seller.sellerId)]);
  // getSellerStores returns only this seller's stores; the lead query re-checks the seller.
  const selectedStore = selected?.id ?? null;
  const stores = selectedStore ? allStores.filter((s) => s.storeId === selectedStore) : allStores;
  const leads = await listStoreCheckoutLeads(seller.sellerId, { storeId: selectedStore, range, status });

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Note>
        {t("pendingCartsHint")}{" "}
        <Link
          href="/orders/pending-carts"
          className="text-(--s-link) underline-offset-4 hover:underline max-[600px]:inline-flex max-[600px]:min-h-10 max-[600px]:items-center"
        >
          {t("pendingCartsLink")}
        </Link>
      </Note>
      <MissedOrdersView storeMoney={storeMoney} leads={leads} stores={stores} storeId={selectedStore} range={range} status={status} />
    </>
  );
}
