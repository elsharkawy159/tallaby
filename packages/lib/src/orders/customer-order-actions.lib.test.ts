import { describe, expect, it } from "vitest";
import { customerCanCancel, customerCanConfirm, customerGetsConfirmButtons } from "./customer-order-actions.lib";

describe("customerCanConfirm", () => {
  const ok = { status: "pending", isTest: false, isDigitalOnly: false, depositStatus: null, foreignLines: 0, carrierManaged: false };
  it("confirms a plain pending order", () => {
    expect(customerCanConfirm(ok)).toBe(true);
  });
  it("follows the dashboard's confirm rule", () => {
    expect(customerCanConfirm({ ...ok, status: "confirmed" })).toBe(false);
    expect(customerCanConfirm({ ...ok, isTest: true })).toBe(false);
    expect(customerCanConfirm({ ...ok, isDigitalOnly: true })).toBe(false);
    expect(customerCanConfirm({ ...ok, depositStatus: "awaiting" })).toBe(false);
    expect(customerCanConfirm({ ...ok, depositStatus: "reported" })).toBe(false);
    expect(customerCanConfirm({ ...ok, depositStatus: "paid" })).toBe(true);
  });

  it("shows the buttons while the deposit is due, but never on an order a tap can't confirm later (owner 2026-12-03)", () => {
    for (const depositStatus of [null, "awaiting", "reported", "paid"]) expect(customerGetsConfirmButtons({ ...ok, depositStatus })).toBe(true);
    expect(customerGetsConfirmButtons({ ...ok, depositStatus: "awaiting", status: "confirmed" })).toBe(false);
    expect(customerGetsConfirmButtons({ ...ok, isDigitalOnly: true })).toBe(false);
    expect(customerGetsConfirmButtons({ ...ok, isTest: true })).toBe(false);
    expect(customerGetsConfirmButtons({ ...ok, foreignLines: 1 })).toBe(false);
    expect(customerCanConfirm({ ...ok, foreignLines: 1 })).toBe(false);
    expect(customerCanConfirm({ ...ok, carrierManaged: true })).toBe(false);
  });
});

describe("customerCanCancel", () => {
  const ok = { status: "pending", isTest: false, paymentStatus: "pending", depositStatus: null, walletPaid: false, hasOpenShipment: false };
  it("cancels a pending order with nothing paid or shipped", () => {
    expect(customerCanCancel(ok)).toBe(true);
    expect(customerCanCancel({ ...ok, paymentStatus: null })).toBe(true);
  });
  it("refuses a confirmed order (only pending may be cancelled by button)", () => {
    expect(customerCanCancel({ ...ok, status: "confirmed" })).toBe(false);
  });
  it("refuses anything that would need a refund or a recall", () => {
    expect(customerCanCancel({ ...ok, status: "payment_processing" })).toBe(false);
    expect(customerCanCancel({ ...ok, status: "shipped" })).toBe(false);
    expect(customerCanCancel({ ...ok, status: "cancelled" })).toBe(false);
    expect(customerCanCancel({ ...ok, paymentStatus: "paid" })).toBe(false);
    expect(customerCanCancel({ ...ok, paymentStatus: "collected" })).toBe(false);
    expect(customerCanCancel({ ...ok, depositStatus: "paid" })).toBe(false);
    // The shopper says they sent the deposit: the store settles it.
    expect(customerCanCancel({ ...ok, depositStatus: "reported" })).toBe(false);
    expect(customerCanCancel({ ...ok, depositStatus: "awaiting" })).toBe(true);
    expect(customerCanCancel({ ...ok, walletPaid: true })).toBe(false);
    expect(customerCanCancel({ ...ok, hasOpenShipment: true })).toBe(false);
    expect(customerCanCancel({ ...ok, isTest: true })).toBe(false);
  });
});
