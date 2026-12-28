import { describe, expect, it } from "vitest";
import {
  appendOrderEdit,
  editedDeposit,
  editedDiscountLines,
  editedLineDiscounts,
  ORDER_EDIT_HISTORY_LIMIT,
  orderEditSchema,
  orderEditTotals,
  readOrderEdits,
  splitByWeight,
  storedOrderExtra,
} from "./order-edit.lib";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const base = { lines: [{ quantity: 2, price: 10_000 }], shipping: 5_000, tax: 0, discount: 3_000, fee: { fixed: 0 } };

describe("orderEditTotals", () => {
  it("adds up lines, delivery and discount", () => {
    expect(orderEditTotals({ ...base, typedTotal: null })).toMatchObject({ subtotal: 20_000, discount: 3_000, extra: 0, total: 22_000 });
  });
  it("turns a lower typed total into discount", () => {
    expect(orderEditTotals({ ...base, typedTotal: 20_000 })).toMatchObject({ discount: 5_000, extra: 0, total: 20_000 });
  });
  it("keeps a higher typed total as an extra that is read back", () => {
    const totals = orderEditTotals({ ...base, typedTotal: 25_000 });
    expect(totals).toMatchObject({ discount: 3_000, extra: 3_000, total: 25_000 });
    expect(storedOrderExtra(totals)).toBe(3_000);
  });
  it("never goes under zero", () => {
    expect(orderEditTotals({ ...base, discount: 99_999, typedTotal: null })).toMatchObject({ discount: 25_000, total: 0 });
    expect(orderEditTotals({ ...base, typedTotal: 0 }).total).toBe(0);
  });
  it("works out the customer's online fee again on an unpaid order, and keeps it on a paid one", () => {
    expect(orderEditTotals({ ...base, typedTotal: null, fee: { bps: 300 } })).toMatchObject({ paymentFee: 660, total: 22_660 });
    expect(orderEditTotals({ ...base, typedTotal: null, fee: { fixed: 500 } })).toMatchObject({ paymentFee: 500, total: 22_500 });
  });
});

describe("splitByWeight", () => {
  it.each([
    [100, [1, 1, 1]],
    [7, [3, 3, 3]],
    [9_999_999_999, [9_999_999_999, 1]],
    [500, [0, 200, 0]],
    [5, [0, 0]],
  ])("splits %i exactly", (amount, weights) => {
    const parts = splitByWeight(amount, weights);
    expect(sum(parts)).toBe(amount);
    if (amount <= sum(weights)) parts.forEach((part, i) => expect(part).toBeLessThanOrEqual(weights[i]!));
  });
});

describe("editedLineDiscounts", () => {
  const lines = [
    { subtotal: 10_000, discount: 1_000 },
    { subtotal: 20_000, discount: 0 },
  ];
  it("keeps every line as it is when the discount didn't change", () => {
    expect(editedLineDiscounts({ lines, previousLineDiscount: 1_000, previousDiscount: 1_000, discount: 1_000 })).toEqual([1_000, 0]);
  });
  it("leaves a delivery waiver on the order", () => {
    // 5,000 off delivery and 1,000 on the lines; the seller adds 2,000.
    expect(sum(editedLineDiscounts({ lines, previousLineDiscount: 1_000, previousDiscount: 6_000, discount: 8_000 }))).toBe(3_000);
  });
  it("never discounts a line below zero", () => {
    const next = editedLineDiscounts({ lines: [{ subtotal: 500, discount: 1_000 }], previousLineDiscount: 1_000, previousDiscount: 1_000, discount: 1_000 });
    expect(next).toEqual([500]);
  });
  it("lowers the lines when the discount goes down", () => {
    expect(editedLineDiscounts({ lines, previousLineDiscount: 1_000, previousDiscount: 1_000, discount: 0 })).toEqual([0, 0]);
  });
});

describe("editedDiscountLines", () => {
  const coupon = { type: "coupon", label: "SAVE", amount: "20.00", code: "SAVE" } as const;
  const own = { type: "seller_discount", label: "Discount", amount: "10.00" } as const;
  it("adds a seller discount, or raises the one there", () => {
    expect(editedDiscountLines([coupon], 3_000)).toEqual([coupon, { type: "seller_discount", label: "Discount", amount: "10.00" }]);
    expect(editedDiscountLines([own, coupon], 5_000)).toEqual([{ ...own, amount: "30.00" }, coupon]);
  });
  it("cuts the seller's own discount before a coupon", () => {
    expect(editedDiscountLines([own, coupon], 2_500)).toEqual([{ ...own, amount: "5.00" }, coupon]);
    expect(editedDiscountLines([own, coupon], 1_500)).toEqual([{ ...coupon, amount: "15.00" }]);
    expect(editedDiscountLines([own, coupon], 0)).toEqual([]);
  });
});

describe("editedDeposit", () => {
  const state = { current: null, paidByCard: false, total: 20_000, isCod: true, canWait: true };
  const paid = { amount: 5_000, percent: 20, status: "paid" as const };
  it("adds, changes and removes a deposit", () => {
    expect(editedDeposit({ ...state, next: { amount: 5_000, received: false } })).toEqual({
      ok: true,
      changed: true,
      deposit: { amount: 5_000, percent: null, status: "awaiting" },
    });
    expect(editedDeposit({ ...state, current: { ...paid, status: "awaiting" }, next: { amount: 5_000, received: true } })).toEqual({
      ok: true,
      changed: true,
      deposit: paid,
    });
    expect(editedDeposit({ ...state, current: paid, next: null })).toEqual({ ok: true, changed: true, deposit: null });
  });
  it("keeps a deposit the seller didn't touch, even one the customer reported", () => {
    const reported = { ...paid, status: "reported" as const };
    expect(editedDeposit({ ...state, current: reported, next: { amount: 5_000, received: false } })).toEqual({ ok: true, changed: false, deposit: reported });
  });
  it.each([
    [{ next: { amount: 20_001, received: true } }, "depositAboveTotal"],
    [{ next: { amount: 0, received: true } }, "depositZero"],
    [{ next: { amount: 100, received: true }, isCod: false }, "depositNotCod"],
    [{ next: { amount: 100, received: false }, canWait: false }, "depositNotReceived"],
    [{ current: paid, paidByCard: true, next: null }, "depositPaidByCard"],
    [{ current: paid, paidByCard: true, next: { amount: 5_000, received: true }, total: 4_000 }, "depositAboveTotal"],
  ])("refuses %j", (change, error) => {
    expect(editedDeposit({ ...state, ...change } as Parameters<typeof editedDeposit>[0])).toEqual({ ok: false, error });
  });
});

describe("history", () => {
  const entry = (n: number) => ({ at: `2026-12-28T00:00:${String(n).padStart(2, "0")}Z`, by: "u", previousTotal: "1.00", newTotal: "2.00", manualTotal: false });
  it("keeps the newest edits and reads them newest first", () => {
    let metadata: { priceEdits?: unknown[] } = {};
    for (let i = 0; i < ORDER_EDIT_HISTORY_LIMIT + 5; i++) metadata = { priceEdits: appendOrderEdit(metadata, entry(i)) };
    const edits = readOrderEdits(metadata);
    expect(edits).toHaveLength(ORDER_EDIT_HISTORY_LIMIT);
    expect(edits[0]).toEqual(entry(ORDER_EDIT_HISTORY_LIMIT + 4));
  });
  it("ignores broken entries", () => {
    expect(readOrderEdits({ priceEdits: [null, "x", { at: 1 }, entry(1)] })).toEqual([entry(1)]);
    expect(readOrderEdits(null)).toEqual([]);
  });
});

describe("orderEditSchema", () => {
  const id = "3f2b8a52-6b0e-4a4e-9a55-0b3a3f0b7c11";
  const input = { orderId: id, version: "v", lines: [{ id, quantity: 1, price: 10.25 }], shipping: 0, discount: 0, total: null, deposit: null };
  it("reads amounts as piastres", () => {
    expect(orderEditSchema.parse(input).lines[0]!.price).toBe(1_025);
  });
  it.each([{ lines: [] }, { lines: [{ id, quantity: 0, price: 1 }] }, { shipping: -1 }, { total: Number.NaN }, { lines: [{ quantity: 1, price: 1 }] }])(
    "refuses %j",
    (change) => expect(orderEditSchema.safeParse({ ...input, ...change }).success).toBe(false),
  );
});
