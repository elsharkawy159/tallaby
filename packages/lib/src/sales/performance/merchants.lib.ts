/** The merchants somebody of the sales team brought, as their pages show them (ROADMAP.md F-202d). Safe on the client. */
import type { InviteIndustry } from "../invites/invites.lib";
import type { AcquisitionSource } from "../origin.lib";

/**
 * Where a merchant is, and so what to do next: help them open a store, help them in their trial,
 * ask about the payment, or nothing. Who paid is `paying`, whatever became of the store. A
 * merchant who deleted their account is in none.
 */
export const SALES_MERCHANT_STAGES = ["no_store", "trial", "no_payment", "paying"] as const;
export type SalesMerchantStage = (typeof SALES_MERCHANT_STAGES)[number];

/**
 * The first payment as it counts for who has the merchant. `elsewhere`: paid, and not counted for
 * them. Why, or for whom it is, is never said (ruling D-5). `below`: paid, but less than the
 * smallest first payment that counted that day (ruling D-7).
 */
export type SalesMerchantPayment = "none" | "below" | "waiting" | "counted" | "rejected" | "elsewhere";

/** Never a partner's. `admin` also stands for a merchant who was moved: the first source would say who had them before. */
export type SalesMerchantSource = Exclude<AcquisitionSource, "partner_link" | "partner_invite">;

export const SALES_MERCHANTS_PAGE_SIZE = 25;

export type SalesMerchant = {
  merchantId: string;
  /** Empty for a deleted merchant: each language has its own words for that. */
  name: string;
  deleted: boolean;
  stage: SalesMerchantStage | null;
  /** From this person's lead, else from their invite. */
  industry: InviteIndustry | null;
  registeredAt: string;
  source: SalesMerchantSource;
  payment: SalesMerchantPayment;
  /** Of a payment credited to this person. The amount is never answered. */
  paidAt: string | null;
  paidWith: "top_up" | "subscription" | null;
  plan: string;
  published: boolean;
  products: number;
  orders: number;
  /** What they did: a sign-in, a product they added, an order. */
  lastActivityAt: string | null;
  /** Null in a team's list, and once the merchant deleted their account. */
  contact: { phone: string | null; email: string | null } | null;
  /** The lead of who has the merchant. */
  leadId: string | null;
  /** In a team's list only. */
  owner: { memberId: string; name: string } | null;
};

export type SalesMerchantCounts = Record<"all" | SalesMerchantStage, number>;

export type SalesMerchantsQuery = {
  /** `team`: everybody whose manager this is today, and not the manager's own. */
  scope: "own" | "team";
  memberId?: string;
  stage?: SalesMerchantStage;
  /** A name, or in one's own list also the start of a phone or an email. */
  search?: string;
  page: number;
};
