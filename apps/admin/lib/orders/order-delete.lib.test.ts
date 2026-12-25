import { describe, expect, it } from "vitest";
import { orderDeleteBlocker, orderDeleteMessage, type OrderDeleteFacts } from "./order-delete.lib";

const cancelled: OrderDeleteFacts = {
  status: "cancelled",
  isTest: false,
  paymentStatus: "pending",
  depositStatus: null,
  hasMoneyRows: false,
};

describe("orderDeleteBlocker", () => {
  it("allows a cancelled or test order with no money on it", () => {
    expect(orderDeleteBlocker(cancelled)).toBeNull();
    expect(orderDeleteBlocker({ ...cancelled, paymentStatus: "failed" })).toBeNull();
    expect(orderDeleteBlocker({ ...cancelled, paymentStatus: null })).toBeNull();
    expect(orderDeleteBlocker({ ...cancelled, depositStatus: "awaiting" })).toBeNull();
    expect(orderDeleteBlocker({ ...cancelled, status: "delivered", isTest: true })).toBeNull();
  });

  it("blocks a real order that isn't cancelled", () => {
    for (const status of ["pending", "payment_processing", "confirmed", "shipped", "delivered", "refunded", "returned", null]) {
      expect(orderDeleteBlocker({ ...cancelled, status })).toBe("active");
    }
  });

  it("blocks any order money touched, cancelled and test orders too", () => {
    for (const order of [cancelled, { ...cancelled, status: "pending" }, { ...cancelled, isTest: true }]) {
      expect(orderDeleteBlocker({ ...order, hasMoneyRows: true })).toBe("money");
      expect(orderDeleteBlocker({ ...order, depositStatus: "paid" })).toBe("money");
      for (const paymentStatus of ["authorized", "paid", "refunded", "partially_refunded"]) {
        expect(orderDeleteBlocker({ ...order, paymentStatus })).toBe("money");
      }
    }
  });
});

describe("orderDeleteMessage", () => {
  it("names every blocked order under its reason", () => {
    const message = orderDeleteMessage([
      { orderNumber: "A1", blocker: "money" },
      { orderNumber: "B2", blocker: "active" },
      { orderNumber: "C3", blocker: "money" },
    ]);
    expect(message.split("\n")).toEqual([
      expect.stringMatching(/Cancel it instead: A1, C3$/),
      expect.stringMatching(/Cancel it first: B2$/),
    ]);
  });
});
