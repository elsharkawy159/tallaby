import { money } from "@/components/admin-ui/format";
import { statusMeta, type StatusMeta } from "@/components/admin-ui/status";
import { auditActionLabel } from "../../sellers/[id]/seller-admin.lib";
import { parseProductImages } from "../../products/products.lib";

/** The photo of an order line: its variant's, else the product's first. */
export function orderItemImage(item: {
  product: { images?: unknown } | null;
  productVariant: { imageUrl?: string | null } | null;
}): string | null {
  return item.productVariant?.imageUrl?.trim() || parseProductImages(item.product?.images)[0] || null;
}

/** `orders.deposit_status` (COD deposit, paid to the seller). */
const DEPOSIT_STATUS: Record<string, StatusMeta> = {
  awaiting: { label: "Not sent yet", tone: "warning" },
  reported: { label: "Customer says sent", tone: "primary" },
  paid: { label: "Received", tone: "success" },
};

export const depositMeta = (status: string): StatusMeta => DEPOSIT_STATUS[status] ?? { label: status, tone: "neutral" };

const COUPON_TYPES: Record<string, string> = {
  percentage: "Percentage",
  fixed_amount: "Fixed amount",
  free_shipping: "Free shipping",
  buy_x_get_y: "Buy X get Y",
};

export const couponTypeLabel = (type: string | null | undefined): string | null => (type && COUPON_TYPES[type]) || null;

const ORDER_SOURCES: Record<string, string> = {
  website: "tallaby.com",
  storefront: "Store website",
  manual: "Added by the seller",
  external: "Placed by our team",
};

export const orderSourceLabel = (source: string): string => ORDER_SOURCES[source] ?? source;

/** Sellers whose fee waits for delivery because their part looks fake or duplicated (`orders.metadata.feeHolds`). */
export function feeHeldSellers(metadata: unknown): string[] {
  const holds = (metadata as { feeHolds?: unknown } | null)?.feeHolds;
  if (!holds || typeof holds !== "object" || Array.isArray(holds)) return [];
  return Object.entries(holds)
    .filter(([, reasons]) => Array.isArray(reasons) && reasons.length > 0)
    .map(([sellerId]) => sellerId);
}

export interface OrderEvent {
  key: string;
  at: string;
  label: string;
  detail?: string;
  /** The admin who did it. */
  by?: string | null;
}

interface HistoryOrder {
  createdAt: string | null;
  processedAt: string | null;
  paidAt: string | null;
  depositPaidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  currency: string | null;
  metadata: unknown;
}

interface HistoryAudit {
  id: string;
  action: string;
  before: unknown;
  after: unknown;
  createdAt: string;
  actorName: string | null;
}

const near = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) < 60_000;
const field = (value: unknown, key: string): string | null => {
  const found = (value as Record<string, unknown> | null)?.[key];
  return typeof found === "string" || typeof found === "number" ? String(found) : null;
};

/** Everything that happened to an order, oldest first: its own dates, then our team's changes. */
export function orderHistory(order: HistoryOrder, audit: HistoryAudit[]): OrderEvent[] {
  const currency = order.currency ?? undefined;
  const change = (from: string | null, to: string | null) => (from && to ? `${from} → ${to}` : undefined);
  const events: OrderEvent[] = audit.map((row) => {
    const event = { key: row.id, at: row.createdAt, label: auditActionLabel(row.action), by: row.actorName ?? "Our team" };
    const values = (key: string, write: (value: string) => string) => {
      const [from, to] = [field(row.before, key), field(row.after, key)];
      return change(from && write(from), to && write(to));
    };
    if (row.action === "set_order_status") return { ...event, detail: values("status", (value) => statusMeta("order", value).label) };
    if (row.action === "set_order_payment_status") {
      return { ...event, detail: values("paymentStatus", (value) => statusMeta("payment", value).label) };
    }
    if (row.action === "update_order_pricing") return { ...event, detail: values("totalAmount", (value) => money(value, currency)) };
    return event;
  });

  // Price edits from before the audit log knew about orders are only in the order's metadata.
  const edits = (order.metadata as { priceEdits?: unknown } | null)?.priceEdits;
  for (const [index, edit] of (Array.isArray(edits) ? edits : []).entries()) {
    const at = field(edit, "at");
    if (!at || audit.some((row) => row.action === "update_order_pricing" && near(row.createdAt, at))) continue;
    const [from, to] = [field(edit, "previousTotal"), field(edit, "newTotal")];
    events.push({
      key: `edit-${index}`,
      at,
      label: auditActionLabel("update_order_pricing"),
      detail: change(from && money(from, currency), to && money(to, currency)),
      by: "Our team",
    });
  }

  const dates: [label: string, at: string | null, status?: string][] = [
    ["Placed", order.createdAt],
    ["Paid", order.paidAt],
    ["Deposit received", order.depositPaidAt],
    ["Processed", order.processedAt],
    ["Shipped", order.shippedAt, "shipped"],
    ["Delivered", order.deliveredAt, "delivered"],
    ["Cancelled", order.cancelledAt, "cancelled"],
  ];
  for (const [label, at, status] of dates) {
    if (!at) continue;
    // Our team's own change already says it.
    if (status && audit.some((row) => field(row.after, "status") === status && near(row.createdAt, at))) continue;
    events.push({ key: label, at, label });
  }
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
