/** Actionable counts only — each one is something an admin should look at. */
export interface SidebarCounts {
  /** Customers (not sellers or staff) who signed up today (Cairo time). */
  newCustomers: number;
  /** Sellers who signed up today (Cairo time). */
  newSellers: number;
  /** Active carts with items that haven't been sent a reminder yet. */
  unremindedCarts: number;
  pendingOrders: number;
  /** Products awaiting approval. */
  pendingProducts: number;
  /** Sellers awaiting approval. */
  pendingSellers: number;
  /** Manual store-wallet top-ups (Vodafone Cash / InstaPay) waiting for review. */
  pendingStoreTopUps: number;
  /** Apps sellers asked for, waiting for review (0143, F-62). */
  pendingAppRequests: number;
  /** Theme requests sellers sent that nobody started yet (status `new`, 0156, F-77). */
  newThemeRequests: number;
  /** Media buyer profiles waiting for review plus open seller reports (0215, F-149). */
  mediaBuyersToReview: number;
  /** Sellers with at least one fulfillment service requested, under review or awaiting agreement. */
  fulfillmentOpenSellers: number;
  /** Ad campaign requests in `pending`. */
  pendingAdRequests: number;
  /** Store integrations in `error`. */
  integrationErrors: number;
  /** Custom domains that are not `active`. */
  failingDomains: number;
  /** Tallaby Pay open withdrawals + refunds to make + identities to review (F-100g). */
  tallabyPayQueue: number;
}

/** The signed-in admin, shown in the sidebar footer. */
export interface SidebarUser {
  name: string;
  email: string;
}

export interface SidebarProps {
  counts: SidebarCounts;
  user: SidebarUser;
}

export const SIDEBAR_COUNT_BADGE_CLASS =
  "ml-2 shrink-0 tabular-nums text-xs px-1.5 py-0 h-4 min-w-4 font-normal leading-none";

export const EMPTY_SIDEBAR_COUNTS: SidebarCounts = {
  newCustomers: 0,
  newSellers: 0,
  unremindedCarts: 0,
  pendingOrders: 0,
  pendingProducts: 0,
  pendingSellers: 0,
  pendingStoreTopUps: 0,
  pendingAppRequests: 0,
  newThemeRequests: 0,
  mediaBuyersToReview: 0,
  fulfillmentOpenSellers: 0,
  pendingAdRequests: 0,
  integrationErrors: 0,
  failingDomains: 0,
  tallabyPayQueue: 0,
};
