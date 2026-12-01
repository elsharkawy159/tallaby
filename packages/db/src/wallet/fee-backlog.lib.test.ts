import { describe, expect, it } from "vitest";

import {
  FEE_BACKLOG_DEFAULT_FROM,
  orderChargeableForBacklog,
  parseFeeBacklogWindow,
  summarizeFeeBacklog,
} from "./fee-backlog.lib";

describe("orderChargeableForBacklog", () => {
  it("charges a created order whatever its status, as placement would have", () => {
    for (const status of ["pending", "confirmed", "shipped", "delivered", "cancelled", "returned", "refunded", null]) {
      expect(orderChargeableForBacklog({ status, paymentMethod: "cash_on_delivery" })).toBe(true);
    }
    // A refunded card order was paid first: placement charged it when it was paid.
    expect(orderChargeableForBacklog({ status: "refunded", paymentMethod: "online_payment", paymentStatus: "refunded" })).toBe(true);
    expect(orderChargeableForBacklog({ status: "cancelled", paymentMethod: "online_payment", paymentStatus: "partially_refunded" })).toBe(true);
    expect(orderChargeableForBacklog({ status: "cancelled", paymentMethod: "online_payment", paidAt: "2026-11-27T10:00:00Z" })).toBe(true);
    // A manual order paid when the seller created it.
    expect(orderChargeableForBacklog({ status: "confirmed", paymentMethod: "seller_collected", paymentStatus: "paid" })).toBe(true);
  });

  it("skips a test order", () => {
    expect(orderChargeableForBacklog({ status: "confirmed", isTest: true })).toBe(false);
  });

  it("skips a card order that never reached paid", () => {
    expect(orderChargeableForBacklog({ status: "payment_processing", paymentMethod: "online_payment" })).toBe(false);
    expect(orderChargeableForBacklog({ status: "cancelled", paymentMethod: "online_payment", paymentStatus: "pending" })).toBe(false);
    expect(orderChargeableForBacklog({ status: "cancelled", paymentMethod: "online_payment", paymentStatus: "failed" })).toBe(false);
    expect(orderChargeableForBacklog({ status: "pending", paymentMethod: "online_payment", paymentStatus: "authorized" })).toBe(false);
  });

  it("skips a manual order link the customer never confirmed, and charges a confirmed one", () => {
    expect(orderChargeableForBacklog({ status: "cancelled", metadata: { manualOrder: { awaitingCustomer: true } } })).toBe(false);
    expect(orderChargeableForBacklog({ status: "confirmed", metadata: { manualOrder: { awaitingCustomer: false } } })).toBe(true);
  });
});

describe("parseFeeBacklogWindow", () => {
  const now = new Date("2026-12-01T12:00:00Z");

  it("defaults `from` to the switch-on time and needs `to`", () => {
    expect(parseFeeBacklogWindow({ to: "2026-12-01T10:00:00Z" }, now)).toEqual({
      from: "2026-11-26T20:28:50.000Z",
      to: "2026-12-01T10:00:00.000Z",
    });
    expect(FEE_BACKLOG_DEFAULT_FROM).toBe("2026-11-26T20:28:50Z");
    expect(() => parseFeeBacklogWindow({}, now)).toThrow(/--to/);
  });

  it("refuses an unreadable, empty, reversed or future window", () => {
    expect(() => parseFeeBacklogWindow({ to: "yesterday" }, now)).toThrow(/--to/);
    expect(() => parseFeeBacklogWindow({ from: "nope", to: "2026-12-01T10:00:00Z" }, now)).toThrow(/--from/);
    expect(() => parseFeeBacklogWindow({ from: "2026-12-01T10:00:00Z", to: "2026-12-01T10:00:00Z" }, now)).toThrow(/before/);
    expect(() => parseFeeBacklogWindow({ to: "2026-12-02T00:00:00Z" }, now)).toThrow(/future/);
  });
});

describe("summarizeFeeBacklog", () => {
  it("counts orders, fee entries and USD cents per order status, with totals", () => {
    const summary = summarizeFeeBacklog([
      { status: "delivered", parts: 1, fee_cents: 3, inactive_parts: 0 },
      { status: "cancelled", parts: 2, fee_cents: 6, inactive_parts: 1 },
      { status: "delivered", parts: 1, fee_cents: 3, inactive_parts: 0 },
    ]);
    expect(summary.byStatus).toEqual({
      cancelled: { orders: 1, entries: 2, usdCents: 6, inactiveWalletEntries: 1 },
      delivered: { orders: 2, entries: 2, usdCents: 6, inactiveWalletEntries: 0 },
    });
    expect(summary.total).toEqual({ orders: 3, entries: 4, usdCents: 12, inactiveWalletEntries: 1 });
  });

  it("is empty when nothing is left to charge", () => {
    expect(summarizeFeeBacklog([])).toEqual({ byStatus: {}, total: { orders: 0, entries: 0, usdCents: 0, inactiveWalletEntries: 0 } });
  });
});
