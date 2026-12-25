/**
 * The follow-up work the outbox knows (0219). Every job is about one order:
 * `refId` is the order id. Payloads hold only what can't be read again from
 * the order, never a name, phone, email or address.
 */
export type OutboxPayloads = {
  /** The customer's order confirmation. */
  "order-confirmation-email": Record<string, never>;
  /** "New order" and low stock, to the sellers of an order. */
  "seller-order-email": Record<string, never>;
  /** Shipped, delivered or cancelled, to the customer (and, on cancel, the sellers). */
  "order-status-email": {
    event: "shipped" | "delivered" | "cancelled";
    cancelledBy: "customer" | "seller" | "system";
  };
  /** Money returned to the customer. */
  "refund-email": { method: "wallet" | "original" | "manual"; amount: string | number | null };
  /** Queues the order's WhatsApp message; the WhatsApp dispatcher sends it. */
  "order-whatsapp": {
    event:
      | "order_placed"
      | "order_confirmed"
      | "order_shipped"
      | "order_out_for_delivery"
      | "order_delivered"
      | "order_cancelled";
  };
  /** A paid order's download links and license keys. */
  "digital-delivery": Record<string, never>;
  /** The email with those links. */
  "digital-delivery-email": { digitalOrderIds: string[] };
  /** "Ship with Bosta when I confirm". */
  "bosta-auto-ship": Record<string, never>;
};

export type OutboxKind = keyof OutboxPayloads;

type OutboxJobOf<K extends OutboxKind> = {
  kind: K;
  /** The order. */
  refId: string;
  sellerId?: string | null;
  storeId?: string | null;
} & (Record<string, never> extends OutboxPayloads[K] ? { payload?: undefined } : { payload: OutboxPayloads[K] });

export type OutboxJob = { [K in OutboxKind]: OutboxJobOf<K> }[OutboxKind];

/** A row handed to the runner. */
export type ClaimedOutboxRow = {
  id: string;
  kind: string;
  refId: string;
  sellerId: string | null;
  storeId: string | null;
  payload: Record<string, unknown>;
  /** Times the work was started, this one included. */
  attempts: number;
  /** This claim's token. */
  claims: number;
};

export type OutboxOutcome =
  | { status: "done"; result?: string | null }
  | { status: "retry"; error: string; delaySeconds: number }
  | { status: "failed"; error: string };

/**
 * One name per piece of work: the same event twice is the same row. The part
 * after the order is what makes two jobs of one kind different.
 */
export function outboxDedupeKey(job: OutboxJob): string {
  switch (job.kind) {
    case "order-status-email":
    case "order-whatsapp":
      return `${job.kind}:${job.refId}:${job.payload.event}`;
    case "digital-delivery-email":
      // One set of links, one email. The first link names the set: a link is made once.
      return `${job.kind}:${job.refId}:${[...job.payload.digitalOrderIds].sort()[0] ?? "none"}`;
    default:
      return `${job.kind}:${job.refId}`;
  }
}
