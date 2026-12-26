import { describe, expect, it } from "vitest";
import { feeHeldSellers, orderHistory, orderItemImage } from "./order-detail.lib";

const order = {
  createdAt: "2026-12-24T10:00:00Z",
  processedAt: null,
  paidAt: null,
  depositPaidAt: null,
  shippedAt: null,
  deliveredAt: null,
  cancelledAt: null,
  currency: "EGP",
  metadata: null,
};
const audit = (action: string, createdAt: string, before: unknown, after: unknown) => ({
  id: createdAt,
  action,
  before,
  after,
  createdAt,
  actorName: "Mona",
});

describe("orderHistory", () => {
  it("puts dates and our team's changes in order, and says a status change once", () => {
    const events = orderHistory(
      { ...order, paidAt: "2026-12-24T10:05:00Z", shippedAt: "2026-12-25T09:00:00Z", deliveredAt: "2026-12-26T09:00:00Z" },
      [
        audit("set_order_status", "2026-12-26T09:00:01Z", { status: "out_for_delivery" }, { status: "delivered" }),
        audit("set_order_payment_status", "2026-12-24T10:06:00Z", { paymentStatus: "pending" }, { paymentStatus: "paid" }),
      ],
    );
    expect(events.map(({ label, detail, by }) => [label, detail, by])).toEqual([
      ["Placed", undefined, undefined],
      ["Paid", undefined, undefined],
      ["Order payment status changed", "Unpaid → Paid", "Mona"],
      ["Shipped", undefined, undefined],
      ["Order status changed", "Out for delivery → Delivered", "Mona"],
    ]);
  });

  it("shows a price edit once, from the audit log or from older metadata", () => {
    const priceEdits = [
      { at: "2026-12-24T11:00:00Z", previousTotal: "500.00", newTotal: "450.50" },
      { at: "2026-12-24T12:00:00Z", previousTotal: "450.50", newTotal: "400.00" },
    ];
    const events = orderHistory({ ...order, metadata: { priceEdits } }, [
      audit("update_order_pricing", "2026-12-24T12:00:02Z", { totalAmount: "450.50" }, { totalAmount: "400.00" }),
    ]);
    expect(events.slice(1).map(({ detail, by }) => [detail, by])).toEqual([
      ["500 EGP → 450.50 EGP", "Our team"],
      ["450.50 EGP → 400 EGP", "Mona"],
    ]);
  });
});

describe("feeHeldSellers", () => {
  it("names only sellers with a reason", () => {
    expect(feeHeldSellers({ feeHolds: { a: ["duplicate"], b: [] } })).toEqual(["a"]);
    for (const metadata of [null, {}, { feeHolds: "x" }, { feeHolds: ["a"] }]) expect(feeHeldSellers(metadata)).toEqual([]);
  });
});

describe("orderItemImage", () => {
  it("prefers the variant's photo", () => {
    const product = { images: ["a.jpg", "b.jpg"] };
    expect(orderItemImage({ product, productVariant: { imageUrl: "v.jpg" } })).toBe("v.jpg");
    expect(orderItemImage({ product, productVariant: { imageUrl: " " } })).toBe("a.jpg");
    expect(orderItemImage({ product: null, productVariant: null })).toBeNull();
  });
});
