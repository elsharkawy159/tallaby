/** The sidebar badges: to-do counts only (F-145b). */
export interface SidebarCounts {
  /** Orders waiting to be prepared. */
  orders: number;
  /** Active deliveries (assigned or out for delivery). */
  shipping: number;
  /** New (unread) store form submissions of the selected store (P4-10). */
  forms: number;
}

export interface SidebarProps {
  counts: SidebarCounts;
}

export const EMPTY_SIDEBAR_COUNTS: SidebarCounts = {
  orders: 0,
  shipping: 0,
  forms: 0,
};
