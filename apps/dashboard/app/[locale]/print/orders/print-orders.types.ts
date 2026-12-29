import type { CheckoutAnswer } from "@workspace/lib/orders/checkout-answers";

/** The sender on a printout: the store the order was placed on, or Tallaby for marketplace orders. */
export interface PrintSender {
  name: string;
  /** Absolute URL, or null to show the name only. */
  logoUrl: string | null;
  /** The store website, shown under the name. */
  website: string | null;
  phone: string | null;
  /** A marketplace order (sent in Tallaby's name). */
  marketplace: boolean;
}

export interface PrintOrderLine {
  id: string;
  productId: string | null;
  variantId: string | null;
  productName: string;
  variantName: string | null;
  sku: string | null;
  quantity: number;
  price: string;
  total: string;
  /** Customer requirements snapshot (0167, F-91): printed as text, photos counted. */
  customerInputs?: unknown;
  /** A bundle line's items as sold (`order_items.bundle_items`, 0188, F-07f); printed under the line. */
  bundleItems?: unknown;
}

/** One order as printed: only the session seller's lines. */
export interface PrintOrder {
  id: string;
  orderNumber: string;
  createdAt: string | null;
  sender: PrintSender;
  customerName: string;
  customerPhone: string | null;
  address: {
    fullName: string | null;
    phone: string | null;
    line: string;
    area: string;
    instructions: string | null;
  } | null;
  notes: string | null;
  /** F-194: the customer's answers on the store's checkout form. */
  answers?: CheckoutAnswer[];
  /** 0232, F-194: collected from the shop; the address is the pickup place. */
  pickup?: boolean;
  giftMessage: string | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  /** The order's own currency: every amount printed is in it. */
  currency: string;
  lines: PrintOrderLine[];
  itemCount: number;
  /** Every line of the order is this seller's, so the order totals apply to the printout. */
  wholeOrder: boolean;
  /** Sum of this seller's lines. */
  linesTotal: string;
  subtotal: string;
  shippingCost: string;
  discountAmount: string;
  totalAmount: string;
  /** What the courier collects; null when paid or not cash on delivery (amountToCollect). */
  collect: string | null;
}
