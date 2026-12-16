/**
 * The store the sidebar's store-scoped links open (PLAN.md §3 item 5, §7.1).
 * NAVIGATION ONLY: the cookie is a preference, never the target of a write.
 * Its own module so the staff reads (lib/staff) can use it without importing
 * the store list.
 */
export const SELECTED_STORE_COOKIE = "tallaby_store";
