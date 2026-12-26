import { statusMeta } from "@/components/admin-ui/status";
import type { Order } from "./orders.types";

/** What an admin reads before a change that reaches someone or moves money. */
export interface OrderConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
}

type StatusText = Omit<OrderConfirm, "title" | "confirmLabel"> & { question?: string; confirmLabel?: string };

/**
 * The statuses `updateOrderStatus` does more for than save them: messages to the
 * customer (email, WhatsApp), the sellers' wallets, an affiliate's commission.
 * The others change nothing else, so they don't ask.
 */
const STATUS_TEXTS: Partial<Record<Order["status"], StatusText>> = {
  confirmed: { description: "The customer may get a message that the order is confirmed." },
  shipped: { description: "The customer may get a message that the order is on its way." },
  out_for_delivery: { description: "The customer may get a message that the order is out for delivery." },
  delivered: {
    description:
      "This also updates the sellers' wallets: any Tallaby fee still due on this order is taken now. The customer may get a message.",
  },
  cancelled: {
    question: "Cancel order",
    confirmLabel: "Cancel order",
    destructive: true,
    description:
      "The customer and the seller may get a message about it. This doesn't refund a payment or put the items back in stock.",
  },
  refunded: {
    description:
      "This doesn't send the money back; do that where it was paid. If an affiliate earned a commission on this order, it is taken back from their wallet.",
  },
  returned: {
    description:
      "This doesn't refund a payment or put the items back in stock. If an affiliate earned a commission on this order, it is taken back from their wallet.",
  },
};

/** What to ask before an order gets this status; null when it can just be saved. */
export function orderStatusConfirm(orderNumber: string, status: Order["status"]): OrderConfirm | null {
  const text = STATUS_TEXTS[status];
  if (!text) return null;
  const { label } = statusMeta("order", status);
  const { question, confirmLabel, ...rest } = text;
  return {
    ...rest,
    title: question ? `${question} ${orderNumber}?` : `Mark order ${orderNumber} as ${label.toLowerCase()}?`,
    confirmLabel: confirmLabel ?? `Mark as ${label.toLowerCase()}`,
  };
}

/** What to ask before an order gets this payment status. Only "paid" does more than save it: it opens the digital products. */
export function orderPaymentConfirm(orderNumber: string, status: Order["paymentStatus"]): OrderConfirm | null {
  if (status !== "paid") return null;
  return {
    title: `Mark order ${orderNumber} as paid?`,
    description: "If it has digital products, the customer gets their download links by email now.",
    confirmLabel: "Mark as paid",
  };
}
