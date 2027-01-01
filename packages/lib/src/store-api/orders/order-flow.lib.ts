import { TALLABY_SERVICES_ENABLED } from "../../fulfillment";
import { isDepositPending } from "../../orders/cod-deposit.lib";
import type { ShippingStatus } from "../../shipping/shipment-status.lib";
import type { SupplierStanding } from "../../suppliers/supplier-order.lib";

/**
 * Whether the seller ships this line. While Tallaby runs no fulfillment
 * services (TALLABY_SERVICES_ENABLED off, owner 2026-10-21) every line is the
 * seller's: a stale `platform_fulfilled` flag on a product (many live
 * products still carry one) must not lock the seller out of their orders.
 */
export function isSellerHandledLine(
  fulfillmentType: string | null | undefined,
  servicesEnabled: boolean = TALLABY_SERVICES_ENABLED,
): boolean {
  if (!servicesEnabled) return true;
  return fulfillmentType === "seller_fulfilled" || fulfillmentType == null;
}

/**
 * How a seller works an order from /orders (and the API and assistants, F-17b), now that the seller ships their
 * own orders (no rider needed). One model for the list, the order panel and
 * the server action, so the buttons a seller sees are exactly the moves the
 * server accepts.
 *
 * Shipment moves go through applySellerShipmentStatus (same graph as the
 * delivery workspace and apps/shipping); "confirm" and "cancel" happen before
 * anything leaves, so they write the order directly.
 */

export type SellerOrderStage =
  | "awaiting_payment"
  /** A COD order whose deposit (F-21) isn't paid yet: it must not ship. */
  | "awaiting_deposit"
  | "new"
  | "to_ship"
  | "out_for_delivery"
  | "failed"
  | "delivered"
  | "returned"
  | "cancelled"
  | "refund";

export type SellerOrderAction =
  | "confirm"
  | "ship"
  | "deliver"
  | "fail"
  | "return"
  | "cancel"
  /** Back to "ready to ship" from a closed order (owner, 2026-10-31). */
  | "reopen";

export const SELLER_ORDER_ACTIONS = [
  "confirm",
  "ship",
  "deliver",
  "fail",
  "return",
  "cancel",
  "reopen",
] as const satisfies readonly SellerOrderAction[];

/** Why an order is view-only for this seller. */
export type ReadOnlyReason = "multi_seller" | "tallaby" | "digital" | "test";

export interface SellerOrderFlowInput {
  orderStatus: string | null;
  paymentStatus: string | null;
  isDigitalOnly: boolean | null;
  /** Every line of the order belongs to this seller. */
  allLinesOwned: boolean;
  /** At least one of this seller's lines is seller-fulfilled. */
  sellerFulfilled: boolean;
  shipment: {
    status: string;
    ownedBySeller: boolean;
    /** A carrier delivery (Bosta) exists: the carrier moves the shipment, not the seller. */
    carrierManaged?: boolean;
  } | null;
  /** The customer already paid some of it from their Tallaby wallet. */
  walletPaid: boolean;
  /**
   * A test order (0155, ROADMAP.md F-76): placed by the seller on their store
   * before it was activated. View-only for good: it took no stock and pays no
   * fee, so it is never confirmed, shipped, sent to a carrier or restocked.
   */
  isTest: boolean | null;
  /** `orders.deposit_status` (0166, F-21); null = no deposit. */
  depositStatus?: string | null;
  /** Where it stands with a supplier (F-99); absent = an ordinary order. */
  supplier?: SupplierStanding;
}

export interface SellerOrderFlow {
  stage: SellerOrderStage;
  /** The next step, shown as the main button. */
  primary: SellerOrderAction | null;
  /** Every allowed action, primary first. */
  actions: SellerOrderAction[];
  /**
   * Status changes on a closed order (delivered, returned, cancelled): the
   * seller can always move it to another status (owner, 2026-10-31). Kept
   * apart from `actions` so bulk moves never touch closed orders.
   */
  corrections: SellerOrderAction[];
  readOnly: ReadOnlyReason | null;
  /** Paid in advance, so it can't be cancelled here (refunds go through Tallaby). */
  prepaid: boolean;
  /** The shipment is with a carrier (Bosta) or a supplier, whose updates move it; no manual moves. */
  carrierManaged: boolean;
}

export function isPaymentSettled(paymentStatus: string | null | undefined): boolean {
  return paymentStatus === "paid" || paymentStatus === "collected";
}

/**
 * Whether money for the order is already in: paid, partly paid from a Tallaby
 * wallet (`prepaid`), a paid deposit, or a card payment in any later state. The
 * API and the assistants never cancel such an order; the dashboard does.
 */
export function isOrderMoneyIn(order: { paymentStatus: string | null; depositStatus?: string | null }, prepaid: boolean): boolean {
  return (
    prepaid ||
    order.depositStatus === "paid" ||
    (order.paymentStatus !== null && order.paymentStatus !== "pending" && order.paymentStatus !== "failed")
  );
}

const SHIPMENT_STAGE: Partial<Record<ShippingStatus, SellerOrderStage>> = {
  pending: "to_ship",
  assigned: "to_ship",
  out_for_delivery: "out_for_delivery",
  failed: "failed",
  delivered: "delivered",
  returned: "returned",
  cancelled: "cancelled",
};

export function resolveSellerOrderStage(input: SellerOrderFlowInput): SellerOrderStage {
  const status = input.orderStatus ?? "pending";
  if (status === "cancelled") return "cancelled";
  if (status === "refund_requested" || status === "refunded") return "refund";

  const fromShipment = input.shipment
    ? SHIPMENT_STAGE[input.shipment.status as ShippingStatus]
    : undefined;
  if (fromShipment) return fromShipment;

  // An unpaid COD deposit (F-21) holds the order before anything else.
  if (isDepositPending(input.depositStatus) && (status === "pending" || status === "confirmed")) return "awaiting_deposit";

  // Nothing is shipped (F-108f): a digital-only order is new until its file is sent, then delivered.
  const open = input.isDigitalOnly ? "new" : "to_ship";

  switch (status) {
    case "delivered":
      return "delivered";
    case "returned":
      return "returned";
    case "out_for_delivery":
      return input.isDigitalOnly ? "new" : "out_for_delivery";
    case "payment_processing":
      return "awaiting_payment";
    case "pending":
      // A prepaid order needs no confirmation call (same rule as apps/shipping).
      return isPaymentSettled(input.paymentStatus) ? open : "new";
    default:
      // confirmed, shipping_soon, shipped
      return open;
  }
}

/** The steps a digital-only order is shown on (F-108f): nothing in it is shipped. */
export const DIGITAL_PROGRESS_STEPS = ["awaiting_payment", "confirmed", "delivered"] as const;

/**
 * What an order's badge says. A digital-only order is "new" until it is
 * delivered; to the seller that is either a payment to check or a paid order
 * whose file is on its way.
 */
export function shownOrderStage(order: {
  flow: { stage: SellerOrderStage };
  isDigitalOnly?: boolean | null;
  paymentStatus: string | null;
}): SellerOrderStage | "confirmed" {
  const { stage } = order.flow;
  if (!order.isDigitalOnly || stage !== "new") return stage;
  return isPaymentSettled(order.paymentStatus) ? "confirmed" : "awaiting_payment";
}

/** Order statuses the seller still has to prepare (home "waiting to be prepared" count). */
export const AWAITING_PREP_ORDER_STATUSES = ["pending", "confirmed"] as const;
/** A shipment can move an order past these while orders.status still says pending or confirmed. */
export const AWAITING_PREP_STAGES = ["new", "to_ship"] as const satisfies readonly SellerOrderStage[];

/**
 * Whether an order counts as waiting to be prepared. Reads the order, like the
 * Orders page, never order_items.status: a card order still being paid has
 * pending lines. countOrdersAwaitingPrep() is this rule in SQL.
 */
export function isAwaitingPrep(orderStatus: string | null, stage: SellerOrderStage): boolean {
  return (
    (AWAITING_PREP_ORDER_STATUSES as readonly string[]).includes(orderStatus ?? "pending") &&
    (AWAITING_PREP_STAGES as readonly SellerOrderStage[]).includes(stage)
  );
}

function readOnlyReason(input: SellerOrderFlowInput): ReadOnlyReason | null {
  if (input.isTest) return "test";
  if (input.isDigitalOnly) return "digital";
  if (!input.allLinesOwned) return "multi_seller";
  if (!input.sellerFulfilled) return "tallaby";
  if (input.shipment && !input.shipment.ownedBySeller) return "tallaby";
  return null;
}

export function resolveSellerOrderFlow(input: SellerOrderFlowInput): SellerOrderFlow {
  const stage = resolveSellerOrderStage(input);
  const prepaid = isPaymentSettled(input.paymentStatus) || input.walletPaid;
  const readOnly = readOnlyReason(input);

  const supplier = input.supplier ?? "none";
  const carrierManaged = supplier === "held" || (supplier !== "released" && Boolean(input.shipment?.carrierManaged));

  const none = { primary: null, actions: [], corrections: [] };
  if (readOnly) return { stage, ...none, readOnly, prepaid, carrierManaged };
  // Bosta updates the status itself; cancelling goes through Bosta (order panel).
  if (carrierManaged) return { stage, ...none, readOnly: null, prepaid, carrierManaged };

  const cancel: SellerOrderAction[] = prepaid ? [] : ["cancel"];
  let actions: SellerOrderAction[] = [];
  switch (stage) {
    case "awaiting_deposit":
      // Nothing ships until the deposit is in; the deposit buttons sit on the order panel.
      actions = [...cancel];
      break;
    case "new":
      actions = ["confirm", ...cancel];
      break;
    case "to_ship":
      actions = ["ship", ...cancel];
      break;
    case "out_for_delivery":
      actions = ["deliver", "fail", "return"];
      break;
    case "failed":
      actions = ["ship", "return"];
      break;
  }

  let corrections = CLOSED_STAGE_CORRECTIONS[stage]?.filter((a) => a !== "cancel" || !prepaid) ?? [];
  let primary: SellerOrderAction | null = actions[0] ?? null;
  if (supplier === "unsent") {
    // The supplier ships it, so the seller doesn't; cancelling never becomes the main button.
    actions = actions.filter((a) => a !== "ship");
    corrections = corrections.filter((a) => a !== "ship" && a !== "deliver");
    primary = actions.find((a) => a !== "cancel") ?? null;
  }

  return { stage, primary, actions, corrections, readOnly: null, prepaid, carrierManaged };
}

/**
 * Where a closed order can go. "fail" is left out: a failed attempt keeps the
 * order's status, so it would stay closed; reopen it and ship it instead.
 * Leaving "delivered" moves no money: the delivery fee claim stays, and
 * delivering again never charges twice (owner, 2026-10-31).
 */
const CLOSED_STAGE_CORRECTIONS: Partial<Record<SellerOrderStage, SellerOrderAction[]>> = {
  delivered: ["reopen", "ship", "return", "cancel"],
  returned: ["reopen", "ship", "deliver", "cancel"],
  cancelled: ["reopen", "ship", "deliver", "return"],
};

export function isClosedStage(stage: SellerOrderStage): boolean {
  return stage in CLOSED_STAGE_CORRECTIONS;
}

/** Shipment status each shipment move lands on. */
export const ACTION_SHIPMENT_STATUS: Partial<Record<SellerOrderAction, ShippingStatus>> = {
  ship: "out_for_delivery",
  deliver: "delivered",
  fail: "failed",
  return: "returned",
};

/** The ordered steps shown on the order's progress track. */
export const PROGRESS_STEPS = ["new", "to_ship", "out_for_delivery", "delivered"] as const;

/** Index of the stage on the progress track; -1 when the order left the happy path. */
export function progressIndex(stage: SellerOrderStage): number {
  if (stage === "awaiting_payment" || stage === "awaiting_deposit") return 0;
  if (stage === "failed") return 2;
  return (PROGRESS_STEPS as readonly string[]).indexOf(stage);
}
