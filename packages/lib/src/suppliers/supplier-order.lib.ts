import type { OrderDiscountLine } from "@workspace/db";
import { isSupplierProvider, type SupplierProvider } from "../integrations/registry";
import { toPiastres } from "../orders/platform-fee.lib";
import type { SupplierOrderRequest } from "./supplier.types";

/**
 * Which orders go to a supplier, and where an order stands with one
 * (docs/superpowers/specs/2026-12-30-supplier-apps-design.md §5). Pure.
 * Amounts are integer piastres.
 */

/** `shipments.external_state` while a send is in the air, and when its answer was lost. */
export const SUPPLIER_CREATING = "creating";
export const SUPPLIER_UNKNOWN = "unknown";

/** `orders.metadata` key: the time the seller chose to handle the order by hand. */
export const SELF_HANDLED_KEY = "supplierSelfHandled";

/** An active link between a store's product (or one option) and a supplier's. */
export type SupplierLink = {
  supplierProductId: string;
  productId: string;
  variantId: string | null;
  provider: SupplierProvider;
  minPricePiastres: number;
  currency: string;
  available: boolean;
};

export type SupplierOrderLine = {
  productId: string;
  variantId: string | null;
  name: string;
  quantity: number;
  /** What the customer pays for the line, after its discounts. */
  totalPiastres: number;
  /** The products inside, when the line is a bundle. */
  bundleProductIds: string[];
};

type StandingShipment = {
  carrier: string | null;
  status: string;
  externalId: string | null;
  externalState: string | null;
  riderId: string | null;
};

/**
 * - `none`: an ordinary order.
 * - `unsent`: has a supplier's product and nothing has left yet, so the
 *   store's own couriers must not take it.
 * - `held`: the supplier has it, or may have it.
 * - `released`: the supplier has it, but the store disconnected, so the seller
 *   moves it by hand.
 */
export type SupplierStanding = "none" | "unsent" | "held" | "released";

export function supplierStanding(input: {
  shipment: StandingShipment | null;
  connected: boolean;
  hasSupplierLine: boolean;
  selfHandled: boolean;
}): SupplierStanding {
  const { shipment } = input;
  if (shipment && isSupplierProvider(shipment.carrier)) {
    if (shipment.externalId) return input.connected ? "held" : "released";
    if (shipment.externalState === SUPPLIER_CREATING || shipment.externalState === SUPPLIER_UNKNOWN) return "held";
  }
  // Already on its way without the supplier.
  if (shipment && (shipment.externalId || shipment.riderId || shipment.status !== "pending")) return "none";
  return input.connected && input.hasSupplierLine && !input.selfHandled ? "unsent" : "none";
}

/** The active link of a line's own product and option, or null. */
export function linkOfLine(line: Pick<SupplierOrderLine, "productId" | "variantId">, links: SupplierLink[]): SupplierLink | null {
  return links.find((link) => link.productId === line.productId && link.variantId === line.variantId) ?? null;
}

/** Whether a line is a supplier's product, or a bundle holding one. */
export function isSupplierLine(line: Pick<SupplierOrderLine, "productId" | "variantId" | "bundleProductIds">, links: SupplierLink[]): boolean {
  return linkOfLine(line, links) !== null || links.some((link) => line.bundleProductIds.includes(link.productId));
}

export type SupplierBlocker =
  | {
      code:
        | "not_sendable"
        | "already_sent"
        | "unknown"
        | "self_handled"
        | "mixed"
        | "already_paid"
        | "awaiting_payment"
        | "awaiting_deposit"
        | "currency"
        | "piastres"
        | "total_mismatch"
        | "address_incomplete";
    }
  | { code: "below_minimum"; line: string; minimumPiastres: number }
  | { code: "not_available"; lines: string[] };

export type SupplierOrderInput = {
  status: string | null;
  paymentStatus: string | null;
  paymentMethod: string | null;
  depositStatus: string | null;
  walletPaid: boolean;
  isTest: boolean;
  deliveryMethod: string;
  currency: string;
  /** Made by the seller with a link the customer hasn't confirmed yet; it is cancelled by itself if they never do. */
  awaitingCustomer: boolean;
  selfHandled: boolean;
  /** Everything the customer pays besides the lines: delivery, tax, gift wrap, payment fee. */
  extrasPiastres: number;
  totalPiastres: number;
  customerName: string;
  phone: string;
  address: string;
  governorate: string;
  lines: SupplierOrderLine[];
  shipment: StandingShipment | null;
};

const SENDABLE_STATUSES = new Set(["pending", "confirmed", "shipping_soon"]);
/** Paid in cash at the door; the legacy default is `cash`. */
const CASH_METHODS = new Set(["cash_on_delivery", "cash"]);
/** Nothing has been taken from the customer yet. */
const UNPAID_STATUSES = new Set(["pending", "failed"]);
/** Shipment rows a supplier may take over while nothing has left. A Wassalha sheet may already be at the post office. */
const FREE_CARRIERS = new Set(["seller", "bosta", "shipblu"]);

const POUND = 100;
const wholePounds = (piastres: number) => Math.floor(piastres / POUND) * POUND;

function shipmentBlocker(shipment: StandingShipment | null): "already_sent" | "unknown" | null {
  if (!shipment) return null;
  if (shipment.externalState === SUPPLIER_UNKNOWN && !shipment.externalId) return "unknown";
  const free = shipment.carrier === null || FREE_CARRIERS.has(shipment.carrier) || isSupplierProvider(shipment.carrier);
  const untouched =
    !shipment.externalId && shipment.externalState !== SUPPLIER_CREATING && !shipment.riderId && shipment.status === "pending";
  return free && untouched ? null : "already_sent";
}

function paymentBlocker(order: SupplierOrderInput): "already_paid" | "awaiting_deposit" | "awaiting_payment" | "not_sendable" | null {
  const status = order.paymentStatus ?? "pending";
  if (status === "paid" || status === "collected" || order.walletPaid || order.depositStatus === "paid") return "already_paid";
  if (order.depositStatus === "awaiting" || order.depositStatus === "reported") return "awaiting_deposit";
  if (!CASH_METHODS.has(order.paymentMethod ?? "cash")) return "awaiting_payment";
  return UNPAID_STATUSES.has(status) ? null : "not_sendable";
}

const DELIVERY_DISCOUNTS: ReadonlySet<string> = new Set<OrderDiscountLine["type"]>([
  "free_shipping_coupon",
  "threshold_free_shipping",
  "seller_free_shipping",
]);

/**
 * `extrasPiastres` of a stored order: delivery (less free delivery), tax, gift
 * wrap and payment fee. Other discounts are inside the line totals already; one
 * that isn't leaves the order's sum wrong, which stops the send.
 */
export function orderExtrasPiastres(order: {
  shippingCost: string | null;
  tax: string | null;
  giftWrapCost: string | null;
  paymentFeeAmount: string;
  discounts: OrderDiscountLine[] | null;
}): number {
  const freeDelivery = (order.discounts ?? []).reduce((sum, line) => (DELIVERY_DISCOUNTS.has(line.type) ? sum + toPiastres(line.amount) : sum), 0);
  return toPiastres(order.shippingCost) + toPiastres(order.tax) + toPiastres(order.giftWrapCost) + toPiastres(order.paymentFeeAmount) - freeDelivery;
}

/** What to send for this order, or the first reason it can't go. */
export function prepareSupplierOrder(
  order: SupplierOrderInput,
  links: SupplierLink[],
):
  | { ok: true; provider: SupplierProvider; lines: SupplierOrderRequest["lines"]; collectPiastres: number }
  | { ok: false; blocker: SupplierBlocker } {
  const stop = (blocker: SupplierBlocker) => ({ ok: false as const, blocker });

  const shipped = shipmentBlocker(order.shipment);
  if (shipped) return stop({ code: shipped });
  if (order.selfHandled) return stop({ code: "self_handled" });
  if (!SENDABLE_STATUSES.has(order.status ?? "pending") || order.awaitingCustomer || order.isTest || order.deliveryMethod !== "delivery") {
    return stop({ code: "not_sendable" });
  }
  if (!order.lines.some((line) => isSupplierLine(line, links))) return stop({ code: "not_sendable" });

  const payment = paymentBlocker(order);
  if (payment) return stop({ code: payment });

  const pairs: { line: SupplierOrderLine; link: SupplierLink }[] = [];
  for (const line of order.lines) {
    const link = linkOfLine(line, links);
    if (!link) return stop({ code: "mixed" });
    pairs.push({ line, link });
  }
  const { provider } = pairs[0]!.link;
  if (pairs.some(({ link }) => link.provider !== provider)) return stop({ code: "mixed" });
  if (pairs.some(({ link }) => link.currency !== order.currency)) return stop({ code: "currency" });

  const soldOut = pairs.filter(({ link }) => !link.available).map(({ line }) => line.name);
  if (soldOut.length > 0) return stop({ code: "not_available", lines: soldOut });

  const goods = order.lines.reduce((sum, line) => sum + line.totalPiastres, 0);
  if (goods + order.extrasPiastres !== order.totalPiastres) return stop({ code: "total_mismatch" });
  if (order.totalPiastres % POUND !== 0) return stop({ code: "piastres" });

  for (const { line, link } of pairs) {
    if (wholePounds(line.totalPiastres) < link.minPricePiastres * line.quantity) {
      return stop({ code: "below_minimum", line: line.name, minimumPiastres: link.minPricePiastres });
    }
  }
  if ([order.customerName, order.phone, order.address, order.governorate].some((value) => !value.trim())) {
    return stop({ code: "address_incomplete" });
  }

  return {
    ok: true,
    provider,
    lines: pairs.map(({ line, link }) => ({
      supplierProductId: link.supplierProductId,
      quantity: line.quantity,
      totalPiastres: wholePounds(line.totalPiastres),
    })),
    collectPiastres: order.totalPiastres,
  };
}
