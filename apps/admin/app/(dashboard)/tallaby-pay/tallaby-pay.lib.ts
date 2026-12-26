/**
 * Admin › Tallaby Pay display helpers (ROADMAP.md F-100g). Pure: used by the
 * server pages and the client dialogs. Admin copy is English only.
 */
import { ADMIN_DEFAULT_REASON } from "@workspace/lib/admin";
import type { TallabyPayDestination } from "@workspace/lib/tallaby-pay";
import type { UrlTab } from "@/components/admin-ui/url-tabs";
import type { PillTone } from "@/components/admin-ui/status";
import type { DataTableFilter } from "../_components/data-table/data-table.types";

export interface PayQueueCounts {
  openPayouts: number;
  refunds: number;
  kyc: number;
}

const TABS: { href: string; label: string; count?: keyof PayQueueCounts }[] = [
  { href: "/tallaby-pay", label: "Overview" },
  { href: "/tallaby-pay/sales", label: "Sales" },
  { href: "/tallaby-pay/payouts", label: "Withdrawals", count: "openPayouts" },
  { href: "/tallaby-pay/refunds", label: "Refunds", count: "refunds" },
  { href: "/tallaby-pay/kyc", label: "Identity checks", count: "kyc" },
  { href: "/tallaby-pay/wallets", label: "Wallets" },
  { href: "/tallaby-pay/settings", label: "Settings" },
];

/** The pages of the section as tabs. No counts (loading, or they failed) means no badges. */
export function payTabs(counts: PayQueueCounts | null): UrlTab[] {
  return TABS.map(({ href, label, count }) => ({ key: href, href, label, count: count && counts ? counts[count] : 0 }));
}

/** The tab of an address: the page itself or one under it. */
export function payTab(pathname: string): string {
  return TABS.find(({ href }) => href !== "/tallaby-pay" && (pathname === href || pathname.startsWith(`${href}/`)))?.href ?? "/tallaby-pay";
}

/** `?from=` and `?to=`, the Cairo days a payment was made. */
export const PAID_RANGE_FILTER: DataTableFilter = { id: "paid", title: "Dates", type: "dateRange", params: ["from", "to"] };

export const PAYOUT_VIEWS = ["waiting", "history"] as const;
export type PayoutView = (typeof PAYOUT_VIEWS)[number];

/**
 * Withdrawals: waiting ones, or `?view=history`. `?page=` has always paged the
 * history, so an old link with a page and no view still opens it.
 */
export function payoutView(params: { view?: unknown; page?: unknown }): PayoutView {
  if (params.view === "history") return "history";
  return params.view === undefined && Number(params.page) > 1 ? "history" : "waiting";
}

/** The admin's own words about a decision; the audit log's placeholder says nothing, so it is left out. */
export function writtenReason(reason: string | null | undefined): string | null {
  const text = reason?.trim();
  return text && text !== ADMIN_DEFAULT_REASON ? text : null;
}

export function isNegativeAmount(value: string | null | undefined): boolean {
  return Number(value ?? 0) < 0;
}

/** "3%" or "2.75%" from basis points. */
export function bpsPercent(bps: number): string {
  return `${Number((bps / 100).toFixed(2))}%`;
}

const WALLET_PROVIDER_LABEL: Record<string, string> = {
  vodafone_cash: "Vodafone Cash",
  e_cash: "e& Cash",
  orange_cash: "Orange Cash",
  we_pay: "WE Pay",
};

/** One label/value line per field, in the order the team types them into the bank or wallet app. */
export function destinationLines(d: TallabyPayDestination): { label: string; value: string; mono?: boolean }[] {
  switch (d.method) {
    case "instapay":
      return [
        { label: "Method", value: "InstaPay" },
        { label: "Holder", value: d.holderName },
        { label: "Address", value: d.address, mono: true },
      ];
    case "bank":
      return [
        { label: "Method", value: "Bank transfer" },
        { label: "Holder", value: d.holderName },
        { label: "Bank", value: d.bankName },
        { label: d.accountNumber.startsWith("EG") ? "IBAN" : "Account", value: d.accountNumber, mono: true },
      ];
    case "mobile_wallet":
      return [
        { label: "Method", value: WALLET_PROVIDER_LABEL[d.provider] ?? d.provider },
        { label: "Holder", value: d.holderName },
        { label: "Phone", value: d.phone, mono: true },
      ];
  }
}

/** How a sale reads in the Admin list. */
export function saleStatusLabel(s: { status: "pending" | "available" | "refunded"; refundState: string | null; orderStatus: string | null }): {
  label: string;
  tone: PillTone;
} {
  if (s.status === "refunded") return { label: "Refunded", tone: "neutral" };
  if (s.status === "available") return { label: "Available", tone: "success" };
  if (s.refundState === "requested") return { label: "Refund requested", tone: "warning" };
  if (s.refundState === "declined") return { label: "Pending (refund declined)", tone: "neutral" };
  return { label: s.orderStatus === "delivered" ? "Pending (delivered)" : "Pending delivery", tone: "neutral" };
}

/** Why a refund is in the queue. */
export function refundReasonLabel(reason: string | null): string {
  if (reason === "paid_after_cancel") return "Paid after the order was cancelled";
  if (reason === "seller_cancelled") return "Seller cancelled the order";
  return reason?.trim() || "Seller asked for a refund";
}

/** "#1042", or the start of the id for an order with no number. */
export function orderLabel(orderId: string, orderNumber: string | null): string {
  return `#${orderNumber ?? orderId.slice(0, 8)}`;
}
