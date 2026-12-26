import type { OrderPricingFormData } from "./order-edit.schema";

/** What the edit form needs from an order. */
export interface EditableOrder {
  id: string;
  orderNumber: string;
  currency: string | null;
  shippingCost: string | null;
  tax: string | null;
  discountAmount: string | null;
  totalAmount: string;
  /** The Tallaby Pay fee the customer paid on top; always part of the total. */
  paymentFeeAmount: string | null;
  discounts: { type: string; amount: string }[];
  notes: string | null;
  /** Paid, or with a payment recorded against it. */
  hasPayments: boolean;
  items: {
    id: string;
    productName: string;
    variantName: string | null;
    sku: string;
    quantity: number;
    price: string;
    image: string | null;
  }[];
}

/** Money inputs are held as strings so a field can be cleared while typing. */
export interface PricingForm {
  prices: Record<string, string>;
  shippingCost: string;
  tax: string;
  discountAmount: string;
  notes: string;
  isManualTotal: boolean;
  manualTotal: string;
}

export function toAmount(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function toInput(value: string | number | null | undefined): string {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? String(Number(parsed.toFixed(2))) : "0";
}

export const initialForm = (order: EditableOrder): PricingForm => ({
  prices: Object.fromEntries(order.items.map((item) => [item.id, toInput(item.price)])),
  shippingCost: toInput(order.shippingCost),
  tax: toInput(order.tax),
  discountAmount: toInput(order.discountAmount),
  notes: order.notes ?? "",
  isManualTotal: false,
  manualTotal: toInput(order.totalAmount),
});

export interface PricingPreview {
  subtotal: number;
  /** Coupon discounts belong to coupon and affiliate records, so the discount can't go below them. */
  couponDiscount: number;
  /** What the lines add up to. */
  computedTotal: number;
  /** What will be saved as the total. */
  total: number;
  /** New total minus the old one. */
  change: number;
}

/** The totals `updateOrderPricing` will save for this form: same floor for coupons, same fee on top. */
export function pricingPreview(order: EditableOrder, form: PricingForm): PricingPreview {
  const subtotal = order.items.reduce((sum, item) => sum + toAmount(form.prices[item.id]) * item.quantity, 0);
  const couponDiscount = order.discounts
    .filter((line) => line.type === "coupon" || line.type === "free_shipping_coupon")
    .reduce((sum, line) => sum + Number(line.amount), 0);
  const computedTotal =
    subtotal +
    toAmount(form.shippingCost) +
    toAmount(form.tax) -
    Math.max(toAmount(form.discountAmount), couponDiscount) +
    Number(order.paymentFeeAmount ?? 0);
  const total = form.isManualTotal ? toAmount(form.manualTotal) : computedTotal;
  return { subtotal, couponDiscount, computedTotal, total, change: total - Number(order.totalAmount) };
}

/** The form as `updateOrderPricing` takes it. */
export const pricingInput = (order: EditableOrder, form: PricingForm): OrderPricingFormData => ({
  items: order.items.map((item) => ({ id: item.id, price: toAmount(form.prices[item.id]) })),
  shippingCost: toAmount(form.shippingCost),
  tax: toAmount(form.tax),
  discountAmount: toAmount(form.discountAmount),
  totalAmount: form.isManualTotal ? toAmount(form.manualTotal) : null,
  notes: form.notes,
});
