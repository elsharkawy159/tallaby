import { orderNoteWithAnswers } from "../../orders/checkout-answers.lib";
import { realEmail, realName } from "../../customers/customers.lib";
import { readOrderDeposit } from "../../orders/cod-deposit.lib";
import { parseBundleSnapshot } from "../../products/bundles.lib";
import { describeCustomerInputs, parseCustomerInputsSnapshot } from "../../products/customer-fields.lib";
import type { SupplierStanding } from "../../suppliers/supplier-order.lib";
import { StoreApiError } from "../errors.lib";
import { isoOrNull, maskEmail, maskName, maskPhone, money } from "../format.lib";
import type { ApiOrder, ApiOrderAction, ApiOrderSummary } from "./orders.dto";
import { isOrderMoneyIn, isSellerHandledLine, resolveSellerOrderFlow, type SellerOrderFlow } from "./order-flow.lib";
import { canRestockReturn } from "./order-stock.lib";

/** Order rows as the API and the assistants see them (ROADMAP.md F-17b). Pure. */

/** What `loadOrderRows` (orders.server.ts) reads; every seller's lines, so a shared order is recognised. */
export type OrderRow = {
  id: string;
  orderNumber: string;
  status: string | null;
  paymentStatus: string | null;
  paymentMethod: string;
  subtotal: string;
  shippingCost: string | null;
  discountAmount: string | null;
  totalAmount: string;
  paymentFeeAmount: string;
  couponCode: string | null;
  depositAmount: string | null;
  depositPercent: number | null;
  depositStatus: string | null;
  currency: string | null;
  notes: string | null;
  isDigitalOnly: boolean | null;
  isTest: boolean;
  metadata: unknown;
  orderSource: ApiOrderSummary["source"];
  createdAt: string | null;
  updatedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  user: { email: string | null; fullName: string | null; phone: string | null; isGuest: boolean | null } | null;
  userAddress_shippingAddressId: {
    fullName: string | null;
    phone: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    deliveryInstructions: string | null;
  } | null;
  shipments: {
    status: string;
    sellerId: string | null;
    externalId: string | null;
    carrier: string | null;
    trackingNumber: string | null;
    failureReason: string | null;
    updatedAt: string | null;
  }[];
  orderItems: {
    id: string;
    sellerId: string;
    productId: string;
    variantId: string | null;
    productName: string;
    variantName: string | null;
    sku: string | null;
    quantity: number;
    price: string;
    total: string;
    fulfillmentType: string | null;
    customerInputs: unknown;
    preorderShipsAt: string | null;
    bundleItems: unknown;
  }[];
};

export type OrderView = {
  sellerId: string;
  locale: "ar" | "en";
  canReadCustomers: boolean;
  /** Part of it was paid from the customer's Tallaby wallet. */
  walletPaid: boolean;
  /** Where it stands with a supplier (F-99). */
  supplier?: SupplierStanding;
};

type FlowOrder = Pick<OrderRow, "status" | "paymentStatus" | "isDigitalOnly" | "isTest" | "depositStatus"> & {
  orderItems: { sellerId: string; fulfillmentType: string | null }[];
  shipments: { status: string; sellerId: string | null; externalId: string | null }[];
};

export function orderFlowOf(order: FlowOrder, sellerId: string, walletPaid: boolean, supplier?: SupplierStanding): SellerOrderFlow {
  const shipment = order.shipments[0] ?? null;
  return resolveSellerOrderFlow({
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
    isDigitalOnly: order.isDigitalOnly,
    allLinesOwned: order.orderItems.every((i) => i.sellerId === sellerId),
    sellerFulfilled: order.orderItems.some((i) => i.sellerId === sellerId && isSellerHandledLine(i.fulfillmentType)),
    shipment: shipment
      ? { status: shipment.status, ownedBySeller: shipment.sellerId === sellerId, carrierManaged: Boolean(shipment.externalId) }
      : null,
    walletPaid,
    isTest: order.isTest,
    depositStatus: order.depositStatus,
    supplier,
  });
}

/**
 * The dashboard's moves on one order, less cancelling when money is in (that
 * stays in the dashboard), plus "put back in stock" on a return.
 */
export function apiOrderActions(
  flow: SellerOrderFlow,
  order: { metadata: unknown; paymentStatus: string | null; depositStatus: string | null },
): { actions: ApiOrderAction[]; cancelInDashboardOnly: boolean } {
  const moneyIn = isOrderMoneyIn(order, flow.prepaid);
  const moves = [...flow.actions, ...flow.corrections];
  const actions: ApiOrderAction[] = moneyIn ? moves.filter((action) => action !== "cancel") : moves;
  if (canRestockReturn(flow.stage, order.metadata, Boolean(flow.readOnly))) actions.push("restock");
  const couldCancel = !flow.readOnly && !flow.carrierManaged && ["awaiting_deposit", "new", "to_ship"].includes(flow.stage);
  return { actions, cancelInDashboardOnly: moneyIn && (couldCancel || moves.includes("cancel")) };
}

export const viewOnlyReason = (flow: SellerOrderFlow): ApiOrder["viewOnly"] => flow.readOnly ?? (flow.carrierManaged ? "carrier" : null);

const text = (value: string | null | undefined) => value?.trim() || null;

/** The later of two Postgres times, as ISO. */
function latest(a: string | null, b: string | null): string | null {
  const [x, y] = [isoOrNull(a), isoOrNull(b)];
  return !x || (y && y > x) ? y : x;
}

function toItems(order: OrderRow, view: OrderView): ApiOrder["items"] {
  return order.orderItems
    .filter((item) => item.sellerId === view.sellerId)
    .map((item) => {
      const snapshot = view.canReadCustomers ? parseCustomerInputsSnapshot(item.customerInputs) : null;
      return {
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        name: item.productName,
        variantName: text(item.variantName),
        sku: text(item.sku),
        quantity: item.quantity,
        unitPrice: money(item.price),
        total: money(item.total),
        preorderShipsAt: item.preorderShipsAt,
        bundleItems: parseBundleSnapshot(item.bundleItems)?.map((i) => ({ ...i, sku: text(i.sku) })) ?? null,
        customerAnswers: snapshot
          ? describeCustomerInputs(snapshot, view.locale, (n) => (view.locale === "ar" ? `عدد الصور: ${n}` : `Photos: ${n}`))
          : null,
      };
    });
}

export function toOrderSummary(order: OrderRow, view: OrderView, options: { items?: boolean } = {}): ApiOrderSummary {
  const flow = orderFlowOf(order, view.sellerId, view.walletPaid, view.supplier);
  const address = order.userAddress_shippingAddressId;
  // The shipping address names the customer best: guests are users called "Guest User".
  const name = realName(address?.fullName) ?? realName(order.user?.fullName);
  const phone = text(address?.phone) ?? text(order.user?.phone);
  const email = order.user?.isGuest ? null : realEmail(order.user?.email);
  const open = view.canReadCustomers;
  const createdAt = isoOrNull(order.createdAt) ?? new Date(0).toISOString();
  return {
    id: order.id,
    number: order.orderNumber,
    status: flow.stage,
    paymentStatus: (order.paymentStatus ?? "pending") as ApiOrderSummary["paymentStatus"],
    paymentMethod: order.paymentMethod,
    source: order.orderSource,
    isTest: order.isTest,
    currency: order.currency ?? "EGP",
    total: money(order.totalAmount),
    itemCount: order.orderItems.reduce((n, item) => (item.sellerId === view.sellerId ? n + item.quantity : n), 0),
    customer: {
      name: open ? name : maskName(name),
      phone: open ? phone : maskPhone(phone),
      email: open ? email : maskEmail(email),
      masked: !open,
    },
    allowedActions: apiOrderActions(flow, order).actions,
    createdAt,
    updatedAt: latest(order.updatedAt, order.shipments[0]?.updatedAt ?? null) ?? createdAt,
    ...(options.items ? { items: toItems(order, view) } : {}),
  };
}

export function toOrder(order: OrderRow, view: OrderView): ApiOrder {
  const open = view.canReadCustomers;
  const address = order.userAddress_shippingAddressId;
  const shipment = order.shipments[0] ?? null;
  const deposit = readOrderDeposit(order);
  return {
    ...toOrderSummary(order, view),
    items: toItems(order, view),
    subtotal: money(order.subtotal),
    shippingCost: money(order.shippingCost),
    discount: money(order.discountAmount),
    paymentFee: money(order.paymentFeeAmount),
    couponCode: text(order.couponCode),
    deposit: deposit
      ? { amount: money(deposit.amountPiastres / 100), remainder: money(deposit.remainderPiastres / 100), status: deposit.status }
      : null,
    address: address
      ? {
          line: open ? text([address.addressLine1, address.addressLine2].filter(Boolean).join(", ")) : null,
          city: open ? text(address.city) : null,
          governorate: text(address.state),
          country: text(address.country),
          instructions: open ? text(address.deliveryInstructions) : null,
        }
      : null,
    // The answers of the store's checkout form (F-194) come with the note.
    customerNote: open ? text(orderNoteWithAnswers(order, "en")) : null,
    shipment: shipment ? { carrier: shipment.carrier, trackingNumber: text(shipment.trackingNumber), failureReason: text(shipment.failureReason) } : null,
    viewOnly: viewOnlyReason(orderFlowOf(order, view.sellerId, view.walletPaid, view.supplier)),
    shippedAt: isoOrNull(order.shippedAt),
    deliveredAt: isoOrNull(order.deliveredAt),
    cancelledAt: isoOrNull(order.cancelledAt),
  };
}

const READ_ONLY_MESSAGES: Record<string, string> = {
  multi_seller: "This order also has other sellers' items, so it can only be viewed.",
  tallaby: "Tallaby delivers this order, so it can only be viewed.",
  digital: "This order only has digital products, so there is nothing to ship.",
  test: "This is a test order, so it can only be viewed.",
};

/** `SellerOrderActionError.key` (the dashboard's messages) as an API error. */
export function orderActionError(key: string): StoreApiError {
  if (key.startsWith("readOnly.")) {
    const reason = key.slice("readOnly.".length);
    return new StoreApiError("not_allowed", READ_ONLY_MESSAGES[reason] ?? "This order can only be viewed.", { reason });
  }
  switch (key) {
    case "notFound":
      return new StoreApiError("not_found", "Order not found in this store.");
    case "alreadyUpdated":
      return new StoreApiError("conflict", "The order changed in the meantime. Read it again, then retry.");
    case "reasonRequired":
      return new StoreApiError("validation_failed", "reason: is needed for `fail`.", { issues: [{ path: "reason", message: "required" }] });
    case "outOfStock":
      return new StoreApiError("insufficient_stock", "There isn't enough stock to bring this order back. Send addMissingStock: true to add what it needs.");
    case "paidCancel":
      return new StoreApiError("not_allowed", "Money for this order is already in, so it can only be cancelled in the Tallaby dashboard.", { reason: "paid" });
    case "atSupplier":
      return new StoreApiError("not_allowed", "The supplier has this order, so it can't be changed or cancelled here.", { reason: "supplier" });
    case "supplierOrder":
      return new StoreApiError("not_allowed", "This order has supplier products. Send it to the supplier from the Tallaby dashboard.", { reason: "supplier" });
    default:
      return new StoreApiError("not_allowed", "That action isn't possible on this order now. Check its allowed actions.", { reason: "status" });
  }
}
