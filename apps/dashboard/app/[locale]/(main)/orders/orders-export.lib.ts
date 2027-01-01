import { answerText } from "@workspace/lib/orders/checkout-answers";
import type { DeliveryMethod } from "@workspace/lib/stores/fulfillment-options";
import type { ManualCameFrom } from "@workspace/lib/orders/manual";
import { amountToCollect } from "@/app/[locale]/print/orders/print-orders.lib";
import { shownOrderStage, type SellerOrderStage } from "./order-flow.lib";
import type { SellerOrderRow } from "./orders.types";

/** Columns of the orders .xlsx export (ROADMAP.md F-04b), in sheet order. */
export const ORDER_EXPORT_COLUMNS = [
  "orderNumber",
  "date",
  "channel",
  "cameFrom",
  "stage",
  "customer",
  "phone",
  "email",
  "deliveryMethod",
  "address",
  "area",
  "items",
  "quantity",
  "itemsTotal",
  "shipping",
  "discount",
  "total",
  "paymentMethod",
  "paymentStatus",
  "collect",
  "currency",
  "tracking",
  "answers",
  "notes",
] as const;
export type OrderExportColumn = (typeof ORDER_EXPORT_COLUMNS)[number];

/** Translated values, so the sheet reads in the dashboard's language. */
export interface OrderExportLabels {
  marketplace: string;
  cameFrom: (from: ManualCameFrom) => string;
  stage: (stage: SellerOrderStage | "confirmed", pickup?: boolean) => string;
  deliveryMethod: (method: DeliveryMethod) => string;
  /** The dashboard's language, for "Yes" and "No" answers. */
  locale: string;
  paymentMethod: (method: string) => string;
  paymentStatus: (status: string) => string;
}

/** `2026-10-30 14:05` in Cairo time, so the sheet sorts as text too. */
const cairoStamp = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
};

const toPiastres = (value: string | null | undefined) => Math.round((Number(value) || 0) * 100);
/** An amount as a number, so the sheet can sum it; the `currency` column says what it is in. */
const egp = (value: string | null | undefined) => toPiastres(value) / 100;

/**
 * One order as a sheet row. Items and their total are this seller's lines only;
 * shipping, discount and total are the whole order, as the order panel shows them.
 */
export function orderExportRow(
  order: SellerOrderRow,
  labels: OrderExportLabels,
): Record<OrderExportColumn, string | number> {
  const collect = amountToCollect({
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalAmount: order.totalAmount,
    depositAmount: order.deposit?.amount,
    depositStatus: order.deposit?.status,
  });
  return {
    orderNumber: order.orderNumber,
    date: cairoStamp(order.createdAt),
    channel: order.storeName ?? labels.marketplace,
    cameFrom: order.cameFrom ? labels.cameFrom(order.cameFrom) : "",
    stage: labels.stage(shownOrderStage(order), order.pickup),
    customer: order.address?.fullName || order.customerName,
    // Text, so Excel keeps the leading 0.
    phone: order.address?.phone || order.customerPhone || "",
    email: order.customerEmail ?? "",
    deliveryMethod: order.isDigitalOnly ? "" : labels.deliveryMethod(order.pickup ? "pickup" : "delivery"),
    address: order.address?.line ?? "",
    area: order.address?.area ?? "",
    items: order.lines
      .map((l) => `${l.productName}${l.variantName ? ` (${l.variantName})` : ""} × ${l.quantity}`)
      .join(" | "),
    quantity: order.itemCount,
    itemsTotal: order.lines.reduce((sum, l) => sum + toPiastres(l.total), 0) / 100,
    shipping: egp(order.shippingCost),
    discount: egp(order.discountAmount),
    total: egp(order.totalAmount),
    paymentMethod: order.paymentMethod ? labels.paymentMethod(order.paymentMethod) : "",
    paymentStatus: order.paymentStatus ? labels.paymentStatus(order.paymentStatus) : "",
    collect: collect === null ? 0 : egp(collect),
    currency: order.currency,
    tracking: order.bosta?.trackingNumber ?? order.shipblu?.trackingNumber ?? order.wassalhaTracking ?? "",
    answers: (order.answers ?? []).map((answer) => `${answer.label}: ${answerText(answer, labels.locale)}`).join(" | "),
    notes: order.notes ?? "",
  };
}
