import { realEmail, realName } from "@workspace/lib/customers";
import { TOP_UP_PROVIDER_LABELS } from "../wallets/store-wallets.lib";
import type { Order } from "./orders.types";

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

type OrderBuyer = Pick<Order, "user" | "address">;

/** The buyer's real name, from the account or else the delivery address; null when neither has one. */
export const orderCustomerName = (order: OrderBuyer): string | null =>
  realName(order.user?.fullName) ?? realName(order.address?.fullName);

/**
 * Who placed an order. A guest has no name or phone on the account, only on the
 * delivery address, and a made-up `…@temp.local` email that is never shown.
 */
export const orderCustomer = (order: OrderBuyer) => ({
  name: orderCustomerName(order) ?? (order.user?.isGuest ? "Guest" : "No name"),
  phone: order.address?.phone?.trim() || order.user?.phone?.trim() || null,
  email: realEmail(order.user?.email),
});

/** How many pieces the lines add up to, as the list counts "Items". */
export const orderPieces = (items: { quantity: number }[]): number => items.reduce((sum, item) => sum + item.quantity, 0);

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
