import type { LastSignIn } from "../sellers/[id]/seller-facts.lib";

export interface CustomerAddress {
  id: string;
  userId: string;
  addressType: "shipping" | "billing" | "both" | null;
  fullName: string;
  phone: string;
  company: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean | null;
  isBusinessAddress: boolean | null;
  deliveryInstructions: string | null;
  accessCode: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CustomerOriginStore {
  id: string;
  name: string;
  subdomain: string;
  /** draft | published | unpublished */
  siteStatus: string;
  sellerId: string;
  /** Active custom domain, if any. */
  domain?: string | null;
}

export interface Customer {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  avatarUrl: string | null;
  isVerified: boolean | null;
  isSuspended: boolean | null;
  isGuest: boolean;
  /** From Supabase Auth, on the list only; `unknown` for guests, who have no account to sign in to. */
  lastSignIn?: LastSignIn;
  timezone: string | null;
  preferredLanguage: string | null;
  referralCode: string | null;
  referredBy: string | null;
  defaultCurrency: string | null;
  receiveMarketingEmails: boolean | null;
  hasTwoFactorAuth: boolean | null;
  twoFactorMethod: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  isAvailable: boolean | null;
  /** The store of the customer's first order. Null for marketplace orders or no orders. */
  originStore?: CustomerOriginStore | null;
  totalOrders?: number;
  /** EGP orders that count as sales (counted-order.server.ts), and their average. */
  totalSpent?: number;
  averageOrder?: number;
  lastOrderDate?: string | null;
  addresses?: CustomerAddress[];
}

/** How many customers are in each view of the list, for one kind of account. */
export interface CustomerCounts {
  total: number;
  newToday: number;
  newThisMonth: number;
  newRecent: number;
  unverified: number;
  suspended: number;
  highValue: number;
}

export interface CustomerStats {
  counts: Record<"registered" | "guest" | "all", CustomerCounts>;
  /** Everything below counts buyers, and guests who ordered are buyers too. */
  /** Customers whose first order was on a seller's storefront. */
  customersFromStores: number;
  /** Distinct stores those customers came from. */
  originStoreCount: number;
  /** Customers with at least one order. */
  buyers: number;
  /** Customers with at least one order that counts as a sale; the average spend is over them. */
  spenders: number;
  averageSpendPerCustomer: number;
  averageOrderValue: number;
}

export interface CustomersPageProps {
  /** Next.js 16 passes searchParams as a Promise; it must be awaited. */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
