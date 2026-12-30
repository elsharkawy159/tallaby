import type { AffiliateActivity, AffiliateStats, StoreAffiliate } from "@workspace/lib/store-affiliates/server";

/** One affiliate as the page shows it, with the link they share. */
export type AffiliateView = StoreAffiliate & AffiliateStats & { link: string };

/** Keys of `affiliates.errors`. */
export type AffiliateError =
  | "name"
  | "email"
  | "phone"
  | "commission"
  | "cookieDays"
  | "emailTaken"
  | "tooMany"
  | "needsPlan"
  | "hasOrders"
  | "changed"
  | "notFound"
  | "readOnly"
  | "rateLimited"
  | "generic";

export type AffiliateResult = { success: true } | { success: false; error: AffiliateError };
export type AffiliateActivityResult = { success: true; activity: AffiliateActivity } | { success: false; error: AffiliateError };
