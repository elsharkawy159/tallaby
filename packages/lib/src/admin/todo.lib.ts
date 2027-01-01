/**
 * Admin › To do (ROADMAP.md F-156d): the kinds of work that wait on the Tallaby
 * team. The menu badges, Home and the /todo list all count from this list; what
 * makes a row "waiting" is in `todo.server.ts`. Safe to import anywhere.
 */
export const TODO_TYPES = [
  "top_up",
  "pay_payout",
  "pay_refund",
  "pay_kyc",
  "referral_payout",
  "partner_identity",
  "sales_case",
  "sales_cleanup",
  "account_deletion",
  "theme_request",
  "theme_review",
  "app_request",
  "freelancer_service",
  "freelancer_report",
  "talent_review",
  "talent_chat_report",
  "talent_review_report",
  "ad_request",
  "fulfillment",
  "domain",
  "integration",
  "product",
  "seller",
] as const;
export type TodoType = (typeof TODO_TYPES)[number];

/** One waiting thing. `data` holds the few facts its line needs, never contact or payout details. */
export interface TodoItem {
  type: TodoType;
  id: string;
  sellerId: string | null;
  sellerName: string | null;
  storeId: string | null;
  storeName: string | null;
  subdomain: string | null;
  /** ISO time it started waiting (domains: last checked; integrations: last changed). Null when unknown. */
  since: string | null;
  data: Record<string, unknown>;
}

/** Waiting rows per type. `null`: that count failed. Absent: this admin can't open the page that handles it. */
export type TodoCounts = Partial<Record<TodoType, number | null>>;

/** The rows of `types` (every counted type when omitted); a failed count adds nothing. */
export function todoTotal(counts: TodoCounts, types: readonly TodoType[] = TODO_TYPES): number {
  return types.reduce((sum, type) => sum + (counts[type] ?? 0), 0);
}

const startedAt = (item: TodoItem) => (item.since ? Date.parse(item.since) : Number.NEGATIVE_INFINITY);

/**
 * One oldest-first list from the sources' own oldest-first lists. An unknown
 * start counts as the oldest. Ties keep the order the lists came in, so page 2
 * never repeats or skips a row of page 1.
 */
export function mergeTodo(lists: readonly (readonly TodoItem[])[]): TodoItem[] {
  return lists.flat().sort((a, b) => {
    const [x, y] = [startedAt(a), startedAt(b)];
    return x === y ? 0 : x - y;
  });
}
