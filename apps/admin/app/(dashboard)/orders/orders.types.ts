export interface Order {
  id: string;
  orderNumber: string;
  user?: {
    id?: string;
    fullName?: string | null;
    email?: string | null;
    phone?: string | null;
    isGuest?: boolean | null;
  };
  /** The delivery address; a guest's name and phone are only here. */
  address?: { fullName: string; phone: string };
  /** Placed by a seller who isn't activated yet, on their own store. */
  isTest?: boolean;
  /** Nothing in it is shipped (F-108f). */
  isDigitalOnly?: boolean | null;
  /** The store it was placed in (orders.store_id). */
  store?: { id: string; name: string };
  totalAmount: number;
  /** The order's own currency; missing means EGP. */
  currency?: string | null;
  status:
    | "pending"
    | "payment_processing"
    | "confirmed"
    | "shipping_soon"
    | "shipped"
    | "out_for_delivery"
    | "delivered"
    | "cancelled"
    | "refund_requested"
    | "refunded"
    | "returned";
  paymentStatus:
    | "pending"
    | "authorized"
    | "paid"
    | "collected"
    | "failed"
    | "refunded"
    | "partially_refunded";
  paymentMethod: string;
  orderSource?: "website" | "external" | "storefront" | "manual";
  /** Sum of item quantities (list query computes it server-side). */
  itemsCount: number;
  createdAt: string;
  updatedAt: string;
}
