import { isPaymentSettled } from "@/app/[locale]/(main)/orders/order-flow.lib";
import { cashDuePiastres } from "@workspace/lib/orders/cod-deposit";
import { parseCustomerInputsSnapshot } from "@workspace/lib/products/customer-fields";

/**
 * The printouts: an A4 invoice and an A6 packing slip per order (ROADMAP.md
 * F-04a), and one A4 picking list for all of them (F-04d).
 */
export const PRINT_DOCS = ["invoice", "slip", "picking"] as const;
export type PrintDoc = (typeof PRINT_DOCS)[number];

/** Most orders in one print job; also keeps the URL short. */
export const PRINT_MAX_ORDERS = 50;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COD_METHODS = new Set(["cod", "cash_on_delivery"]);

export function parsePrintDoc(value: unknown): PrintDoc {
  return value === "slip" || value === "picking" ? value : "invoice";
}

export function parsePrintLocale(value: unknown, fallback: "ar" | "en"): "ar" | "en" {
  return value === "ar" || value === "en" ? value : fallback;
}

/** `ids=a,b,c` → unique, valid UUIDs in the given order, at most PRINT_MAX_ORDERS. */
export function parsePrintIds(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join(",") : typeof value === "string" ? value : "";
  const ids = raw
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter((id) => UUID.test(id));
  return [...new Set(ids)].slice(0, PRINT_MAX_ORDERS);
}

/** The print page URL for these orders; `autoPrint` opens the print dialog on load. */
export function printOrdersHref(doc: PrintDoc, ids: readonly string[], autoPrint = false): string {
  const params = new URLSearchParams({ doc, ids: ids.slice(0, PRINT_MAX_ORDERS).join(",") });
  if (autoPrint) params.set("print", "1");
  return `/print/orders?${params.toString()}`;
}

/**
 * What the courier collects at the door: the order total for an unpaid cash
 * order, minus a paid COD deposit (F-21), else null (paid, or paid another way
 * such as InstaPay).
 */
export function amountToCollect(order: {
  paymentMethod: string | null;
  paymentStatus: string | null;
  totalAmount: string;
  depositAmount?: string | null;
  depositStatus?: string | null;
}): string | null {
  if (!order.paymentMethod || !COD_METHODS.has(order.paymentMethod)) return null;
  if (isPaymentSettled(order.paymentStatus)) return null;
  if (order.depositStatus === "paid" && order.depositAmount != null) {
    return (cashDuePiastres({ totalAmount: order.totalAmount, depositAmount: order.depositAmount, depositStatus: "paid" }) / 100).toFixed(2);
  }
  return order.totalAmount;
}

/**
 * What the total has beyond the rows above it on the invoice: a total the seller
 * typed higher (F-188b), the online payment fee or tax. Null when nothing.
 */
export function invoiceExtra(order: { subtotal: string; shippingCost: string; discountAmount: string; totalAmount: string }): string | null {
  const piastres = (value: string) => Math.round((Number(value) || 0) * 100);
  const extra = piastres(order.totalAmount) - piastres(order.subtotal) - piastres(order.shippingCost) + piastres(order.discountAmount);
  return extra > 0 ? (extra / 100).toFixed(2) : null;
}

export interface PickingRow {
  key: string;
  productName: string;
  variantName: string | null;
  sku: string | null;
  /** The customer requirements of a made-to-order line (F-91): such a line is its own row. */
  customerInputs?: unknown;
  quantity: number;
  /** Order numbers with this item, in print order. */
  orderNumbers: string[];
}

type PickingOrder = {
  orderNumber: string;
  lines: {
    productId: string | null;
    variantId: string | null;
    productName: string;
    variantName: string | null;
    sku: string | null;
    quantity: number;
    customerInputs?: unknown;
  }[];
};

/**
 * What to take off the shelf for these orders (F-04d): one row per product and
 * variant (by id, else by name), quantities added up, sorted by product name
 * then variant so the same product's sizes and colours sit together.
 */
export function pickingList(orders: readonly PickingOrder[], locale: "ar" | "en"): PickingRow[] {
  const rows = new Map<string, PickingRow>();
  for (const order of orders) {
    for (const line of order.lines) {
      // Another name or photo (F-91) is another thing to make: its own row.
      const inputs = parseCustomerInputsSnapshot(line.customerInputs);
      const key =
        (line.productId
          ? `${line.productId}:${line.variantId ?? ""}`
          : `name:${line.productName}:${line.variantName ?? ""}:${line.sku ?? ""}`) + (inputs ? `:${inputs.key}` : "");
      const row = rows.get(key);
      if (row) {
        row.quantity += line.quantity;
        if (!row.orderNumbers.includes(order.orderNumber)) row.orderNumbers.push(order.orderNumber);
      } else {
        rows.set(key, {
          key,
          productName: line.productName,
          variantName: line.variantName,
          sku: line.sku,
          ...(inputs && { customerInputs: inputs }),
          quantity: line.quantity,
          orderNumbers: [order.orderNumber],
        });
      }
    }
  }
  const compare = new Intl.Collator(locale, { numeric: true, sensitivity: "base" }).compare;
  return [...rows.values()].sort(
    (a, b) => compare(a.productName, b.productName) || compare(a.variantName ?? "", b.variantName ?? ""),
  );
}
