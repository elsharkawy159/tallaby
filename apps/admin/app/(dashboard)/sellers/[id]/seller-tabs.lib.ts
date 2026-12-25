import { pickTab } from "@/components/admin-ui/url-tabs";

/** The seller page's `?tab=` values. Never renamed: links and bookmarks use them. */
export const SELLER_TABS = [
  "overview",
  "plan",
  "stores",
  "integrations",
  "coupons",
  "wallet",
  "fulfillment",
  "ads",
  "ai",
  "audit",
] as const;
export type SellerPageTab = (typeof SELLER_TABS)[number];

export const SELLER_TAB_LABELS: Record<SellerPageTab, string> = {
  overview: "Overview",
  plan: "Plan and fees",
  stores: "Stores",
  integrations: "Integrations",
  coupons: "Coupons",
  wallet: "Wallet",
  fulfillment: "Fulfillment",
  ads: "Ads",
  ai: "AI usage",
  audit: "Audit",
};

type Param = string | string[] | undefined;

export const sellerTab = (value: Param): SellerPageTab => pickTab(value, SELLER_TABS);

/** `?page=` of the coupons tab. */
export function sellerCouponsPage(value: Param): number {
  const page = Number.parseInt((Array.isArray(value) ? value[0] : value) ?? "", 10);
  return page > 0 ? page : 1;
}
