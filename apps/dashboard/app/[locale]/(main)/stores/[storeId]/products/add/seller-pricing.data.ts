import { db, eq, sellers } from "@workspace/db";
import { getSellerProfile } from "@/lib/sellers/seller-profile.server";
import { getBillingState } from "@workspace/lib/billing/server";
import { DEFAULT_COMMISSION_RATE, type SellerPricingSettings } from "@/lib/utils/product-pricing.lib";
import type { ProductStoreContext } from "@/lib/products/product-store.server";

type PricingProfile = {
  commissionRate: number;
  isCommissionExempt: boolean;
  freeDelivery: boolean;
  feeTrialStartedAt: string | null;
  feeTrialEndsAt: string | null;
  plan: string;
  planExpiresAt: string | null;
  planGraceUntil: string | null;
};

/**
 * The pricing columns of the store OWNER's account, for a staff member of a
 * shared store (F-09d): only what the form needs, never the whole row.
 */
async function loadOwnerPricingProfile(sellerId: string): Promise<PricingProfile | null> {
  const [row] = await db
    .select({
      commissionRate: sellers.commissionRate,
      isCommissionExempt: sellers.isCommissionExempt,
      freeDelivery: sellers.freeDelivery,
      feeTrialStartedAt: sellers.feeTrialStartedAt,
      feeTrialEndsAt: sellers.feeTrialEndsAt,
      plan: sellers.plan,
      planExpiresAt: sellers.planExpiresAt,
      planGraceUntil: sellers.planGraceUntil,
    })
    .from(sellers)
    .where(eq(sellers.id, sellerId))
    .limit(1);
  return row ?? null;
}

/**
 * The pricing settings the product form computes prices with, for the store
 * the page checked (`loadProductStorePage`). Display and form maths only: the
 * server recomputes every amount it stores. The owner reads their own profile
 * as before; a staff member gets the owner's (F-09d).
 */
export async function loadSellerPricing(access: Pick<ProductStoreContext, "actor" | "seller">): Promise<SellerPricingSettings> {
  const [profileResult, billing] = await Promise.all([
    access.actor.kind === "staff"
      ? loadOwnerPricingProfile(access.seller.sellerId).then((data) => (data ? { success: true as const, data } : { success: false as const }))
      : getSellerProfile(),
    getBillingState(),
  ]);
  const profile = profileResult.success ? (profileResult.data as PricingProfile) : null;
  return {
    commissionRate: profile?.commissionRate ?? DEFAULT_COMMISSION_RATE,
    isCommissionExempt: profile?.isCommissionExempt ?? false,
    sellerFreeDelivery: profile?.freeDelivery ?? false,
    feeTrialStartedAt: profile?.feeTrialStartedAt ?? null,
    feeTrialEndsAt: profile?.feeTrialEndsAt ?? null,
    feeBilling: { usdLive: billing.usdLive, marketRate: billing.marketRate },
    plan: profile?.plan ?? null,
    planExpiresAt: profile?.planExpiresAt ?? null,
    planGraceUntil: profile?.planGraceUntil ?? null,
  };
}
