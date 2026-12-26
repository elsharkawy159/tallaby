import { describe, expect, it } from "vitest";
import { initialForm, pricingInput, pricingPreview, toAmount, toInput, type EditableOrder } from "./order-edit.lib";
import { orderPricingSchema } from "./order-edit.schema";

const id = (n: number) => `dddddddd-0000-4000-8000-00000000000${n}`;
const item = (n: number, quantity: number, price: string) => ({
  id: id(n), productName: "Mug", variantName: null, sku: "M", quantity, price, image: null,
});
const order: EditableOrder = {
  id: id(9),
  orderNumber: "TL-1",
  currency: "EGP",
  shippingCost: "60.00",
  tax: null,
  discountAmount: "50.00",
  totalAmount: "310.00",
  paymentFeeAmount: "0.00",
  discounts: [{ type: "coupon", amount: "50.00" }],
  notes: null,
  hasPayments: false,
  items: [item(1, 2, "100.00"), item(2, 1, "100.00")],
};
const form = initialForm(order);

describe("pricingPreview", () => {
  it("starts at the order's own total", () => {
    expect(pricingPreview(order, form)).toEqual({ subtotal: 300, couponDiscount: 50, computedTotal: 310, total: 310, change: 0 });
  });

  it("follows the prices, shipping and tax", () => {
    const next = { ...form, prices: { ...form.prices, [id(1)]: "80.5" }, shippingCost: "", tax: "10" };
    expect(pricingPreview(order, next)).toMatchObject({ subtotal: 261, total: 221, change: -89 });
  });

  it("never discounts less than the coupon, and more when asked", () => {
    expect(pricingPreview(order, { ...form, discountAmount: "0" }).total).toBe(310);
    expect(pricingPreview(order, { ...form, discountAmount: "80" }).total).toBe(280);
  });

  it("keeps the Tallaby Pay fee the customer paid on top", () => {
    const paid = { ...order, paymentFeeAmount: "9.30", totalAmount: "319.30" };
    expect(pricingPreview(paid, initialForm(paid)).total).toBeCloseTo(319.3);
    expect(pricingPreview(paid, initialForm(paid)).change).toBeCloseTo(0);
  });

  it("uses the typed total when it is set by hand", () => {
    expect(pricingPreview(order, { ...form, isManualTotal: true, manualTotal: "300" })).toMatchObject({ computedTotal: 310, total: 300, change: -10 });
  });
});

describe("pricingInput", () => {
  it("sends what the action accepts; the total only when typed", () => {
    const input = pricingInput(order, form);
    expect(orderPricingSchema.safeParse(input).success).toBe(true);
    expect(input).toMatchObject({ items: [{ id: id(1), price: 100 }, { id: id(2), price: 100 }], discountAmount: 50, totalAmount: null, notes: "" });
    expect(pricingInput(order, { ...form, isManualTotal: true, manualTotal: "300" }).totalAmount).toBe(300);
  });
});

it("reads and writes amounts", () => {
  expect([toAmount("12.5"), toAmount(""), toAmount("-3"), toAmount("x"), toAmount(undefined)]).toEqual([12.5, 0, 0, 0, 0]);
  expect([toInput("85.50"), toInput(null), toInput("0.00")]).toEqual(["85.5", "0", "0"]);
});
