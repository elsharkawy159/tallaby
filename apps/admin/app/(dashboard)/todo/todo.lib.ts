import type { TodoItem, TodoType } from "@workspace/lib/admin";
import { date, money } from "@/components/admin-ui/format";
import { buildHref } from "../_components/admin-pager";
import { PROVIDER_LABELS } from "../stores/stores.lib";
import { topUpProviderLabel } from "../wallets/store-wallets.lib";

/** Admin › To do: its tabs, and what each row says and opens. Pure. */

export const TODO_PAGE_SIZE = 25;

/** Types whose page only opens for `canManageUsers`; the others open for every admin. */
export const MANAGER_TYPES: ReadonlySet<TodoType> = new Set<TodoType>([
  "top_up",
  "pay_payout",
  "pay_refund",
  "referral_payout",
  "identity_check",
  "theme_request",
  "theme_review",
  "app_request",
  "freelancer_service",
  "freelancer_report",
  "talent_review",
  "talent_chat_report",
  "talent_review_report",
  "sales_case",
  "sales_cleanup",
]);

/** Types whose page also needs `sales.manage`, which not every manager has (F-202d). */
export const SALES_TYPES: ReadonlySet<TodoType> = new Set<TodoType>(["sales_case", "sales_cleanup"]);

/** `?type=`, and the rows of Home's "Needs attention". Every type is in exactly one tab. */
export const TODO_TABS = [
  { key: "top-ups", label: "Top-ups", types: ["top_up"] },
  { key: "tallaby-pay", label: "Tallaby Pay", types: ["pay_payout", "pay_refund"] },
  { key: "referrals", label: "Partners", types: ["referral_payout"] },
  { key: "identity", label: "ID checks", types: ["identity_check"] },
  { key: "sales-team", label: "Sales team", types: ["sales_case", "sales_cleanup"] },
  { key: "account-deletions", label: "Account deletions", types: ["account_deletion"] },
  { key: "domains", label: "Domains", types: ["domain"] },
  { key: "integrations", label: "Integrations", types: ["integration"] },
  { key: "fulfillment", label: "Fulfillment", types: ["fulfillment"] },
  { key: "ads", label: "Ad campaigns", types: ["ad_request"] },
  { key: "freelancers", label: "Freelancers", types: ["freelancer_service", "freelancer_report", "talent_review", "talent_chat_report", "talent_review_report"] },
  { key: "themes", label: "Themes", types: ["theme_request", "theme_review"] },
  { key: "apps", label: "App requests", types: ["app_request"] },
  { key: "products", label: "Products", types: ["product"] },
  { key: "sellers", label: "Sellers", types: ["seller"] },
] as const satisfies readonly { key: string; label: string; types: readonly TodoType[] }[];

export type TodoTabKey = "all" | (typeof TODO_TABS)[number]["key"];

/** What a type is called on its row. */
export const TODO_LABELS: Record<TodoType, string> = {
  top_up: "Top-up",
  pay_payout: "Withdrawal",
  pay_refund: "Refund",
  referral_payout: "Partner withdrawal",
  identity_check: "ID check",
  sales_case: "Conflicts and requests",
  sales_cleanup: "Daily cleanup",
  account_deletion: "Account deletion",
  theme_request: "Theme request",
  theme_review: "Theme review",
  app_request: "App request",
  freelancer_service: "Freelancer service",
  freelancer_report: "Freelancer report",
  talent_review: "Refused text",
  talent_chat_report: "Reported chat",
  talent_review_report: "Reported review",
  ad_request: "Ad campaign",
  fulfillment: "Fulfillment",
  domain: "Domain",
  integration: "Integration",
  product: "Product",
  seller: "Seller",
};

/** What its time means when it isn't how long the row has waited. */
export const SINCE_LABELS: Partial<Record<TodoType, string>> = { domain: "Last checked", integration: "Last changed", sales_cleanup: "First failed" };

const text = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

const ID_SOURCES: Record<string, string> = { partners: "Partners", tallaby_pay: "Tallaby Pay", talent: "Talent" };

const SALES_CASES: Record<string, string> = {
  conflict: "Two claims on one merchant",
  phone_match: "A merchant has the phone of a lead",
  request: "An employee asks for a merchant",
  left: "A merchant of an employee who left",
};

/** One plain line: what is waiting. */
export function describeTodo({ type, data }: Pick<TodoItem, "type" | "data">): string {
  const amount = data.amount == null ? "" : money(text(data.amount));
  const order = text(data.orderNumber) && `order ${text(data.orderNumber)}`;
  switch (type) {
    case "top_up":
      return [amount, text(data.method) && `by ${topUpProviderLabel(text(data.method))}`].filter(Boolean).join(" ") || "Transfer to check";
    case "pay_payout":
    case "referral_payout":
      return `${amount} to pay out`;
    case "pay_refund":
      return [amount, "to refund", order && `for ${order}`, data.paidTwice === true && "(paid twice)"].filter(Boolean).join(" ");
    case "identity_check":
      return [`Name and ID to check for ${ID_SOURCES[text(data.source)] ?? "Tallaby"}`, text(data.person)].filter(Boolean).join(": ");
    case "sales_case":
      return SALES_CASES[text(data.kind)] ?? "Decide who a merchant counts for";
    case "sales_cleanup":
      return "Daily cleanup failed: personal data may still be there. Send it to the developer.";
    case "account_deletion":
      return `Delete the account after ${date(text(data.purgeAfter))}`;
    case "theme_request":
      return text(data.description) || "Photos only";
    case "theme_review":
      return `${text(data.rating)} of 5 stars for ${text(data.theme)}`;
    case "app_request":
      return `Asked for ${text(data.app).replaceAll("_", " ") || "an app"}`;
    case "freelancer_service":
      return `${data.edit === true ? "Edited" : "New"} service${text(data.title) && `: ${text(data.title)}`}`;
    case "freelancer_report":
      return `Reported ${text(data.freelancer) || "a freelancer"}`;
    case "talent_review":
      return `Look at a refused ${data.about === "proposal" ? "proposal" : "job"}`;
    case "talent_chat_report":
      return "Someone reported a conversation";
    case "talent_review_report":
      return "A freelancer reported a review";
    case "ad_request":
      return `${amount} campaign to review`;
    case "fulfillment":
      return data.services === 1 ? "1 service asked for" : `${text(data.services)} services asked for`;
    case "domain":
      return `${text(data.domain)} isn't working`;
    case "integration":
      return `${PROVIDER_LABELS[text(data.provider)] ?? text(data.provider)} stopped with an error`;
    case "product":
      return text(data.title) || "Product with no name";
    case "seller":
      return "Account waiting for approval";
  }
}

/** The page that handles it, showing only this item where that page can. */
export function todoHref({ type, id, sellerId, subdomain, data }: Pick<TodoItem, "type" | "id" | "sellerId" | "subdomain" | "data">): string {
  switch (type) {
    case "top_up":
      return "/store-top-ups";
    case "pay_payout":
      return "/tallaby-pay/payouts";
    case "pay_refund":
      return "/tallaby-pay/refunds";
    case "referral_payout":
      return "/referrals?view=requests";
    case "identity_check":
      return "/identity-checks";
    case "sales_case":
      return buildHref("/sales/conflicts", { kind: text(data.kind) });
    case "sales_cleanup":
      return "/system";
    case "account_deletion":
      return "/account-deletions";
    case "theme_request":
      return `/theme-requests/${id}`;
    case "theme_review":
      return "/theme-reviews";
    case "app_request":
      return "/app-requests";
    case "freelancer_service":
      return "/freelancers";
    case "freelancer_report":
      return "/freelancers?tab=reports";
    case "talent_review":
      return "/freelancers?tab=refused";
    case "talent_chat_report":
      return "/freelancers?tab=chats";
    case "talent_review_report":
      return "/freelancers?tab=ratings";
    case "ad_request":
      return buildHref("/ad-requests", { status: "pending", seller: sellerId });
    case "fulfillment":
      return `/fulfillment/${id}`;
    case "domain":
      return buildHref("/domains", { status: "failed", q: text(data.domain) });
    case "integration":
      return buildHref("/integrations", { tab: "errors", provider: text(data.provider), q: subdomain });
    case "product":
      return `/products/${id}`;
    case "seller":
      return `/sellers/${id}`;
  }
}
