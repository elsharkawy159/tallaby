import type { CheckoutAnswer } from "@workspace/lib/orders/checkout-answers";
import type { OrderRisk } from "@workspace/lib/customers";
import type { OrderRuleLabel } from "@/lib/order-rules/order-rules.lib";
import type { SellerOrderFlow } from "./order-flow.lib";
import type { DepositStatus } from "@workspace/lib/orders/cod-deposit";
import type { ManualCameFrom } from "@workspace/lib/orders/manual";
import type { BundleSnapshotItem } from "@workspace/lib/products/bundles";

export interface SellerOrderLine {
  /** order_items.id */
  id: string;
  productName: string;
  variantName: string | null;
  sku: string | null;
  quantity: number;
  price: string;
  total: string;
  image: string | null;
  /** The product page on the store's own site (custom domain or subdomain). */
  productUrl: string | null;
  /** What the customer filled for the product's requirements (0167, F-91); null = none. */
  customerInputs: unknown;
  /** Pre-order line (0179, F-23b): the expected delivery date promised at checkout, YYYY-MM-DD; null = no date. */
  preorderShipsAt: string | null;
  /** Sold as a pre-order, with or without a date (0203). */
  isPreorder?: boolean;
  /** A bundle line's items as sold (`order_items.bundle_items`, 0188, F-07f); null = not a bundle. */
  bundleItems?: BundleSnapshotItem[] | null;
}

export interface SellerOrderAddress {
  fullName: string | null;
  phone: string | null;
  line: string;
  area: string;
  country: string | null;
  instructions: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface SellerOrderBosta {
  /** null until Bosta accepted the delivery. */
  trackingNumber: string | null;
  stateCode: number | null;
  state: string | null;
  /** A create call is in flight. */
  creating: boolean;
  needsAttention: boolean;
  /** "<reason>: <Bosta message>" from the last failed attempt or exception. */
  lastError: string | null;
  lastSyncedAt: string | null;
}

export interface SellerOrderDeposit {
  amount: string;
  /** Cash left to collect on delivery. */
  remainder: string;
  percent: number | null;
  status: DepositStatus;
  paidAt: string | null;
  /** Paid on the seller's card gateway, or confirmed by the seller after a transfer. */
  paidVia: "gateway" | "transfer" | null;
  /** When the customer said they sent it (status `reported`). */
  reportedAt: string | null;
}

/** One order on /orders, with only this seller's lines. */
export interface SellerOrderRow {
  /** orders.id */
  id: string;
  orderNumber: string;
  createdAt: string;
  /** null = Tallaby marketplace order; otherwise the store it was placed on. */
  storeId: string | null;
  storeName: string | null;
  customerName: string;
  customerPhone: string | null;
  /** Labels of the store's own rules this order matches (F-212). */
  ruleLabels?: OrderRuleLabel[];
  /** The seller blocked this phone on the order's store (ROADMAP.md F-02). */
  customerBlocked: boolean;
  /** The phone refused orders on this store before, or ordered again within minutes (ROADMAP.md F-02d); null when neither. */
  risk: OrderRisk | null;
  customerEmail: string | null;
  isGuest: boolean;
  address: SellerOrderAddress | null;
  notes: string | null;
  giftMessage: string | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  subtotal: string;
  shippingCost: string;
  discountAmount: string;
  /** What the customer pays for the whole order. */
  totalAmount: string;
  /**
   * Tallaby Pay fee the customer paid on top (0178, ROADMAP.md F-100j); already
   * inside totalAmount and kept by Tallaby, so not the seller's. "0" when none.
   */
  paymentFee?: string;
  /** The order's own currency: every amount on this row is in it. */
  currency: string;
  /** COD deposit (0166, F-21), paid to the seller; null = none. */
  deposit: SellerOrderDeposit | null;
  lines: SellerOrderLine[];
  itemCount: number;
  failureReason: string | null;
  riderName: string | null;
  /** The order was placed on a store with Bosta connected, so "Ship with Bosta" applies (BS-08). */
  bostaConnected: boolean;
  /** That store sends orders to Bosta when the seller confirms them (BS-09). */
  bostaAutoShip: boolean;
  /** The seller says that store's Bosta key has Full access, so a shipment can be cancelled before pickup (BS-12). */
  bostaCanCancel: boolean;
  /** The order's Bosta shipment, once one was attempted. */
  bosta: SellerOrderBosta | null;
  /** The same two for ShipBlu (F-210). */
  shipbluConnected?: boolean;
  shipblu?: SellerOrderBosta | null;
  /** The order's store has Wassalha (Egypt Post) set up, so it can be exported for it (F-12c). */
  wassalhaConnected: boolean;
  /** The order is already in a Wassalha sheet (its shipment carrier is `wassalha`). */
  wassalhaExported: boolean;
  /** Wassalha's number for it, once the seller saved one (F-12e). */
  wassalhaTracking: string | null;
  flow: SellerOrderFlow;
  /** A returned order whose items can still go back in stock (ROADMAP.md F-42a). */
  /** The seller entered this order by hand (F-05). */
  isManual: boolean;
  /** Where the seller took a manual order (F-170); null when they didn't say. */
  cameFrom?: ManualCameFrom | null;
  /** A test order (0155, F-76): placed by the seller before activation. Badge "Test"; view-only. */
  isTest: boolean;
  /** F-118h: `orders.metadata.utm.source` is `tallaby_souq`; badge "From Tallaby Souq". Read-only label. */
  fromSouq?: boolean;
  /** 0232, F-194: the customer collects it from the shop; its address is the pickup place. */
  pickup?: boolean;
  /** F-194: what the customer answered on the store's checkout form. */
  answers?: CheckoutAnswer[];
  /** F-108d: every line is a digital product (`orders.is_digital_only`); badge "Digital". */
  isDigitalOnly?: boolean;
  /** F-108d: at least one of this seller's lines is a digital product; the panel loads "Digital delivery". */
  hasDigital?: boolean;
  canRestockReturn: boolean;
  /** Prefilled WhatsApp "please confirm" text for a new store order (ROADMAP.md F-02g). */
  confirmMessage: string | null;
  /** The order's details for WhatsApp, without "please confirm", when there is no confirmMessage (store order with a phone, not a test). */
  detailsMessage: string | null;
  /** Hours a new order has waited unconfirmed, once past UNCONFIRMED_AFTER_HOURS. */
  unconfirmedHours: number | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
}

/**
 * What bulk moves and the Bosta and Wassalha queues read from an order. A full
 * row fits it, so the page's rows and a whole-list selection work alike.
 */
export type OrderSummary = Pick<
  SellerOrderRow,
  "id" | "storeId" | "flow" | "bostaConnected" | "wassalhaConnected" | "wassalhaExported" | "wassalhaTracking"
> & { bosta: Pick<SellerOrderBosta, "trackingNumber"> | null };

export type { StockShortage } from "@workspace/lib/store-api/order-actions/server";
