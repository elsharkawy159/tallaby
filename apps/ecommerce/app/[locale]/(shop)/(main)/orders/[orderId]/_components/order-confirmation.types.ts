
export interface OrderItemReview {
  id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  images: string[] | null;
  status: string | null;
  isAnonymous: boolean | null;
}

export interface StoreSellerReview {
  sellerId: string;
  displayName: string;
  slug: string;
  hasStoreReview: boolean;
  storeReview: {
    id: string;
    rating: number;
    title: string | null;
    comment: string | null;
    status: string | null;
    isAnonymous: boolean | null;
  } | null;
}

export interface ShipmentInfo {
  trackingNumber: string | null;
  carrier: string | null;
  status: string | null;
  estimatedDeliveryDate: string | null;
  assignedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  /** Only set while the shipment is in the failed state. */
  failureReason: string | null;
}

export interface OrderConfirmationData {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    createdAt: string;
    totalAmount: string;
    currency: string;
    paymentStatus: string;
    paymentMethod: string;
    /** The customer attached a transfer screenshot (ROADMAP.md F-21p). */
    hasPaymentProof: boolean;
    /** Nothing in it is shipped (F-108f): no address, and no shipping steps. */
    digitalOnly: boolean;
    /** COD deposit (ROADMAP.md F-21), in currency units; null = none. */
    deposit: { amount: number; remainder: number; percent: number | null; status: "awaiting" | "reported" | "paid" } | null;
    isGift: boolean;
    giftMessage?: string;
    notes?: string;
  };
  orderItems: Array<{
    id: string;
    productId: string;
    sellerId: string;
    productName: string;
    variantName?: string;
    /** Customer requirements snapshot (0167, F-91). */
    customerInputs?: unknown;
    quantity: number;
    price: string;
    subtotal: string;
    product: {
      title: string;
      slug: string;
      images: string[];
    };
    variant: {
      imageUrl: string | null;
    } | null;
    seller: {
      displayName: string;
      slug: string;
    };
    hasReview: boolean;
    review: OrderItemReview | null;
  }>;
  storeSellers: StoreSellerReview[];
  shipments: ShipmentInfo[];
  /** 0232, F-194: collected from the shop; the address is the pickup place, with the seller's note for it. */
  pickup: { note: string } | null;
  /** F-194: what the customer answered on the store's checkout form. */
  answers: { key: string; label: string; value: string }[];
  shippingAddress: {
    fullName: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    phone: string;
  };
  billingAddress?: {
    fullName: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  summary: {
    subtotal: number;
    tax: number;
    shippingCost: number;
    discountAmount: number;
    discounts: Array<{
      type: string;
      label: string;
      amount: string;
      code?: string;
    }>;
    totalAmount: number;
    /** Tallaby Pay fee the customer paid on top (F-100j); included in totalAmount. 0 when none. */
    paymentFee: number;
    /** The rate it was charged at, e.g. "3"; null when unknown. */
    paymentFeePercent: string | null;
    itemCount: number;
  };
}
