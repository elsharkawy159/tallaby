import { getLocale } from "next-intl/server";
import { emailCampaignLimits } from "@workspace/lib/email-campaigns";
import {
  countCampaignsQueuedToday,
  countStoreUnsubscribed,
  getEmailAllowance,
  getStoreWinback,
  listCampaignProductOptions,
  listStoreCampaigns,
} from "@workspace/lib/email-campaigns/server";
import { isAutomaticEmailPaused } from "@workspace/lib/emails/policy";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { EmailCampaignsView } from "./email-campaigns.client";

/**
 * Marketing › Email campaigns (ROADMAP.md F-16a, F-16e): campaigns and the
 * win-back settings of the store in the address (`/stores/<id>/marketing/emails`,
 * F-145d), already checked by the page as the session seller's own. Read
 * fresh on every request (personal data; counts only, never addresses).
 */
export async function EmailCampaignsData({ storeId }: { storeId: string }) {
  const [seller, { stores }, locale] = await Promise.all([
    requireSeller(),
    getSellerStores(),
    getLocale(),
  ]);
  // Only one of the seller's own stores (the page checked it; this list is the seller's).
  const store = stores.find((s) => s.id === storeId) ?? null;
  const [allowance, winbackPaused] = await Promise.all([getEmailAllowance(seller.sellerId), isAutomaticEmailPaused("store_winback")]);

  const data = store
    ? await Promise.all([
        listStoreCampaigns(seller.sellerId, store.id),
        getStoreWinback(seller.sellerId, store.id),
        listCampaignProductOptions(seller.sellerId, store.id, locale),
        countStoreUnsubscribed(seller.sellerId, store.id),
        countCampaignsQueuedToday(seller.sellerId, store.id),
      ])
    : null;

  return (
    <>
      <EmailCampaignsView
        key={store?.id ?? "none"}
        storeId={store?.id ?? null}
        storeName={store?.name ?? ""}
        storeLive={store ? store.status === "active" && store.siteStatus === "published" : false}
        limits={emailCampaignLimits(allowance.live ? allowance.plan : seller.plan)}
        allowance={allowance}
        winbackPaused={winbackPaused}
        data={
          data
            ? {
                campaigns: data[0],
                winback: data[1],
                products: data[2],
                unsubscribed: data[3],
                queuedToday: data[4],
              }
            : null
        }
      />
    </>
  );
}
