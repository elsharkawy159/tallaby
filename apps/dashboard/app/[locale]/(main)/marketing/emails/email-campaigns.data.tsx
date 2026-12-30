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
import { listUsableStoreCoupons } from "@workspace/lib/orders/usable-coupons/server";
import { publicStoreSocialLinks } from "@workspace/lib/stores";
import { isAutomaticEmailPaused } from "@workspace/lib/emails/policy";
import { getStore } from "@workspace/lib/stores/server";
import { requireSellerOrStaff } from "@/lib/auth/store-or-staff.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { productImageUrl } from "../../_components/home.queries";
import { EmailCampaignsView } from "./email-campaigns.client";

/**
 * Marketing › Email campaigns (ROADMAP.md F-16a, F-16e): campaigns and the
 * win-back settings of the store in the address (`/stores/<id>/marketing/emails`,
 * F-145d), already checked by the page as the session seller's own. Read
 * fresh on every request (personal data; counts only, never addresses).
 */
export async function EmailCampaignsData({ storeId }: { storeId: string }) {
  // A store shared with the session user (F-09d, marketing.view): the OWNER's account and that store only.
  const [{ seller, shared }, locale] = await Promise.all([requireSellerOrStaff(storeId, "marketing.view"), getLocale()]);
  const store = shared
    ? await getStore(seller.sellerId, shared.store.id)
    : // Only one of the seller's own stores (the page checked it; this list is the seller's).
      ((await getSellerStores()).stores.find((s) => s.id === storeId) ?? null);
  const [allowance, winbackPaused] = await Promise.all([getEmailAllowance(seller.sellerId), isAutomaticEmailPaused("store_winback")]);

  const data = store
    ? await Promise.all([
        listStoreCampaigns(seller.sellerId, store.id),
        getStoreWinback(seller.sellerId, store.id),
        listCampaignProductOptions(seller.sellerId, store.id, locale),
        countStoreUnsubscribed(seller.sellerId, store.id),
        countCampaignsQueuedToday(seller.sellerId, store.id),
        listUsableStoreCoupons({ sellerId: seller.sellerId, storeId: store.id }),
        getStore(seller.sellerId, store.id),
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
        // Buying emails and topping up the wallet are the owner's (F-09d).
        canBuy={!shared}
        data={
          data
            ? {
                campaigns: data[0],
                winback: data[1],
                products: data[2].map((product) => ({ ...product, image: productImageUrl(product.image) })),
                unsubscribed: data[3],
                queuedToday: data[4],
                coupons: data[5],
                hasSocial: publicStoreSocialLinks(data[6]?.contact).length > 0,
              }
            : null
        }
      />
    </>
  );
}
