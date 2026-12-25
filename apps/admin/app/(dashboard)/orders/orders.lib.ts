import { realEmail, realName } from "@workspace/lib/customers";
import { TOP_UP_PROVIDER_LABELS } from "../wallets/store-wallets.lib";
import type { Order } from "./orders.types";
import { formatCurrency as formatCurrencyValue, type CurrencyLabel } from "@workspace/lib";

/** An amount in its order's own currency; missing means EGP. Admin is English text, so the code is the label. */
export const formatCurrency = (amount: number, currency?: string | null): string => {
  return formatCurrencyValue(amount, undefined, undefined, (currency || "EGP") as CurrencyLabel);
};

export const formatDate = (dateString: string): string => {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(dateString));
};

export const getStatusColor = (status: string): string => {
  switch (status) {
    case "pending":
      return "bg-yellow-100 text-yellow-800";
    case "payment_processing":
      return "bg-orange-100 text-orange-800";
    case "confirmed":
    case "shipping_soon":
      return "bg-blue-100 text-blue-800";
    case "shipped":
    case "out_for_delivery":
      return "bg-purple-100 text-purple-800";
    case "delivered":
      return "bg-green-100 text-green-800";
    case "cancelled":
      return "bg-red-100 text-red-800";
    case "refund_requested":
      return "bg-amber-100 text-amber-800";
    case "refunded":
    case "returned":
      return "bg-gray-100 text-gray-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
};

export const getPaymentStatusColor = (status: string): string => {
  switch (status) {
    case "pending":
      return "bg-yellow-100 text-yellow-800";
    case "authorized":
      return "bg-blue-100 text-blue-800";
    case "paid":
      return "bg-green-100 text-green-800";
    case "failed":
      return "bg-red-100 text-red-800";
    case "refunded":
    case "partially_refunded":
      return "bg-orange-100 text-orange-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
};

export const getStatusLabel = (status: string): string => {
  return status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
};

/** Manual transfer / card methods admins can mark as paid after collecting funds. */
export const ADMIN_EDITABLE_PAYMENT_METHODS = [
  "instapay",
  "vodafone_cash",
  "e_cash",
  "online_payment",
  "online", // legacy
] as const;

export type AdminEditablePaymentMethod =
  (typeof ADMIN_EDITABLE_PAYMENT_METHODS)[number];

export const isAdminEditablePaymentMethod = (method: string): boolean => {
  return (ADMIN_EDITABLE_PAYMENT_METHODS as readonly string[]).includes(method);
};

/** Wallets, InstaPay and the card gateways share their names with the wallet pages. */
const PAYMENT_METHOD_LABELS: Record<string, string> = {
  ...TOP_UP_PROVIDER_LABELS,
  online_payment: "Online Payment",
  online: "Online Payment",
  cod: "Cash on Delivery",
  cash_on_delivery: "Cash on Delivery",
  cod_deposit: "Cash on Delivery deposit",
  seller_collected: "Paid to the seller",
  wallet: "Wallet",
  cash: "Cash",
};

export const formatPaymentMethodLabel = (method: string): string => {
  if (PAYMENT_METHOD_LABELS[method]) {
    return PAYMENT_METHOD_LABELS[method];
  }
  return method.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
};

/**
 * Who placed an order. A guest has no name or phone on the account, only on the
 * delivery address, and a made-up `…@temp.local` email that is never shown.
 */
export const orderCustomer = (order: Pick<Order, "user" | "address">) => ({
  name:
    realName(order.user?.fullName) ??
    realName(order.address?.fullName) ??
    (order.user?.isGuest ? "Guest" : "No name"),
  phone: order.address?.phone?.trim() || order.user?.phone?.trim() || null,
  email: realEmail(order.user?.email),
});

export type OrdersExportRow = Record<
  "Order Number" | "Customer Name" | "Customer Email" | "Total Amount" | "Status" | "Payment Status" | "Items Count" | "Created At",
  string | number | null
>;

const EXPORT_COLUMNS = [
  "Order Number",
  "Customer Name",
  "Customer Email",
  "Total Amount",
  "Status",
  "Payment Status",
  "Items Count",
  "Created At",
] as const;

/** The orders export as CSV text; guests' made-up emails are left empty. */
export function ordersCsv(rows: OrdersExportRow[]): string {
  const cell = (value: string | number | null) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return [
    EXPORT_COLUMNS.join(","),
    ...rows.map((row) =>
      EXPORT_COLUMNS.map((column) =>
        cell(column === "Customer Email" ? realEmail(row[column] as string | null) : row[column]),
      ).join(","),
    ),
  ].join("\n");
}
