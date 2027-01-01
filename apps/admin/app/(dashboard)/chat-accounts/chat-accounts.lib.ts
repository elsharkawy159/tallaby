import type { PillTone } from "@/components/admin-ui/status";

/** Admin › Tallaby Chat: what the page says (ROADMAP.md F-206f). Pure. */

export const CHAT_TABS = [
  { key: "accounts", label: "Accounts" },
  { key: "readings", label: "Failed readings" },
  { key: "payments", label: "Payments" },
  { key: "problems", label: "Payments to check" },
] as const;
export type ChatTab = (typeof CHAT_TABS)[number]["key"];

export const ACCOUNT_STATES: Record<string, { label: string; tone: PillTone }> = {
  new: { label: "Not started", tone: "neutral" },
  trial: { label: "Trial", tone: "primary" },
  paying: { label: "Paying", tone: "success" },
  ended: { label: "Ended", tone: "neutral" },
};

export const ITEM_LABELS: Record<string, string> = { start: "Start", grow: "Grow", scale: "Scale", replies_1000: "1,000 replies", replies_5000: "5,000 replies" };

export const READ_REASONS: Record<string, string> = {
  unreachable: "The website didn't answer",
  blocked: "The website refuses readers",
  moved: "The address moved to another website",
  needs_browser: "Its pages need JavaScript",
  sitemap_off: "Its site map is off (Easy Orders)",
  no_products: "No products found",
  too_few: "Far fewer products than last time",
};

export const PAYMENT_PROBLEMS: Record<string, string> = {
  wrong_amount: "Paid another amount or currency. Nothing was given: refund it in Paymob.",
  wrong_mode: "A test payment on the live site, or the other way round. Nothing was given.",
  paid_again: "Paid twice on one page. Refund the second payment in Paymob.",
  no_account: "Paid after the account was deleted. Refund it in Paymob.",
};
