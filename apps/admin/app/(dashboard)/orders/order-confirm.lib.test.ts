import { describe, expect, it } from "vitest";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/orders/order-status.lib";
import { orderPaymentConfirm, orderStatusConfirm } from "./order-confirm.lib";

const ask = (status: (typeof ORDER_STATUSES)[number]) => orderStatusConfirm("TL-1", status);

describe("orderStatusConfirm", () => {
  it("asks only for the statuses that message someone or move money", () => {
    expect(ORDER_STATUSES.filter((status) => ask(status) === null)).toEqual([
      "pending",
      "payment_processing",
      "shipping_soon",
      "refund_requested",
    ]);
  });

  it("says when the customer may get a message", () => {
    for (const status of ["confirmed", "shipped", "out_for_delivery", "delivered"] as const) {
      expect(ask(status)?.description, status).toMatch(/customer may get a message/i);
    }
    expect(ask("cancelled")?.description).toMatch(/customer and the seller may get a message/);
    for (const status of ["refunded", "returned"] as const) expect(ask(status)?.description, status).not.toMatch(/message/);
  });

  it("says what happens to money", () => {
    expect(ask("delivered")?.description).toMatch(/updates the sellers' wallets/);
    for (const status of ["refunded", "returned"] as const) expect(ask(status)?.description, status).toMatch(/affiliate earned a commission/);
    expect(ask("cancelled")?.description).toMatch(/doesn't refund a payment/);
  });

  it("names the order and the button after the status; only cancelling is red", () => {
    expect(ask("out_for_delivery")).toMatchObject({ title: "Mark order TL-1 as out for delivery?", confirmLabel: "Mark as out for delivery" });
    expect(ask("cancelled")).toMatchObject({ title: "Cancel order TL-1?", confirmLabel: "Cancel order", destructive: true });
    expect(ORDER_STATUSES.filter((status) => ask(status)?.destructive)).toEqual(["cancelled"]);
  });
});

describe("orderPaymentConfirm", () => {
  it("asks only before marking as paid", () => {
    expect(PAYMENT_STATUSES.filter((status) => orderPaymentConfirm("TL-1", status))).toEqual(["paid"]);
    expect(orderPaymentConfirm("TL-1", "paid")).toMatchObject({
      title: "Mark order TL-1 as paid?",
      description: expect.stringContaining("download links by email"),
    });
  });
});
