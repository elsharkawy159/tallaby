import { z } from "zod";
import type { OrderDiscountLine } from "@workspace/db";
import { customerTallabyPayFee } from "../tallaby-pay/fee.lib";

/**
 * A seller edits their order at any stage (ROADMAP.md F-188b, F-188c; owner
 * approval 2026-12-28): products, prices, delivery, discount, the total and the
 * COD deposit. Pure: the form's preview and the save run the same functions.
 *
 * The edit changes the order's numbers only. No wallet, ledger or payment row
 * moves, and Tallaby's fee stays what it was when the order was placed. Money
 * in integer piastres (CLAUDE.md rule 7).
 */

export const ORDER_EDIT_MAX_LINES = 100;
export const ORDER_EDIT_MAX_QUANTITY = 9_999;
/** Highest amount a field takes, in currency units; keeps every sum inside numeric(10,2). */
export const ORDER_EDIT_MAX_AMOUNT = 9_999_999;
const MAX_TOTAL_PIASTRES = 9_999_999_999;
/** Old edits kept on the order. */
export const ORDER_EDIT_HISTORY_LIMIT = 20;

/** Currency units in, whole piastres out. */
const money = z
  .number()
  .min(0)
  .max(ORDER_EDIT_MAX_AMOUNT)
  .transform((value) => Math.round(value * 100));
const quantity = z.number().int().min(1).max(ORDER_EDIT_MAX_QUANTITY);

export const orderEditSchema = z.object({
  orderId: z.uuid(),
  /** `orders.updated_at` as the form read it: an order changed since then is never overwritten. */
  version: z.string().min(1).max(64),
  lines: z
    .array(
      z.union([
        z.object({ id: z.uuid(), quantity, price: money }),
        z.object({ productId: z.uuid(), variantId: z.uuid().nullish(), quantity, price: money }),
      ]),
    )
    .min(1)
    .max(ORDER_EDIT_MAX_LINES),
  shipping: money,
  discount: money,
  /** A total typed by hand (before any online payment fee); null = worked out. */
  total: money.nullable(),
  /** Null = no deposit. `received`: the seller already has it. */
  deposit: z.object({ amount: money, received: z.boolean() }).nullable(),
});
export type OrderEditInput = z.output<typeof orderEditSchema>;
export type OrderEditRequest = z.input<typeof orderEditSchema>;

/** Keys under the dashboard's `orders.edit.errors`. */
export type OrderEditErrorKey =
  | "notFound"
  | "changed"
  | "readOnly"
  | "forbidden"
  | "productUnavailable"
  | "digitalProduct"
  | "insufficientStock"
  | "lineLocked"
  | "tooLarge"
  | "atSupplier"
  | DepositEditError;

export type OrderEditTotals = {
  subtotal: number;
  shipping: number;
  tax: number;
  discount: number;
  /** What a typed total adds above the lines, delivery and discount. */
  extra: number;
  /** The online payment fee the customer pays on top. */
  paymentFee: number;
  total: number;
};

/**
 * The order's new amounts. A typed total under the sum becomes discount; one
 * over it stays as an extra, so the numbers on the invoice always add up.
 */
export function orderEditTotals(input: {
  lines: readonly { quantity: number; price: number }[];
  shipping: number;
  tax: number;
  discount: number;
  typedTotal: number | null;
  /** `bps`: not paid yet, so the fee follows the new total; `fixed`: already paid (or none). */
  fee: { bps: number } | { fixed: number };
}): OrderEditTotals {
  const { shipping, tax } = input;
  const subtotal = input.lines.reduce((sum, line) => sum + line.quantity * line.price, 0);
  const gross = subtotal + shipping + tax;
  let discount = Math.min(input.discount, gross);
  let extra = 0;
  if (input.typedTotal !== null) {
    const difference = input.typedTotal - (gross - discount);
    if (difference < 0) discount -= difference;
    else extra = difference;
  }
  const base = gross - discount + extra;
  const paymentFee = "fixed" in input.fee ? input.fee.fixed : customerTallabyPayFee(base, input.fee.bps).feePiastres;
  return { subtotal, shipping, tax, discount, extra, paymentFee, total: base + paymentFee };
}

export const isOrderEditTotalTooLarge = (totals: OrderEditTotals) =>
  Math.max(totals.subtotal, totals.discount, totals.total) > MAX_TOTAL_PIASTRES;

/** What the stored total holds above (or under) its parts: a typed total, or an old extra. */
export function storedOrderExtra(order: {
  subtotal: number;
  shipping: number;
  tax: number;
  discount: number;
  paymentFee: number;
  total: number;
}): number {
  return order.total - order.paymentFee - (order.subtotal + order.shipping + order.tax - order.discount);
}

/**
 * Splits `amount` by weight in whole piastres; the parts always add up to it.
 * While `amount` is at most the sum of the weights, no part passes its weight.
 */
export function splitByWeight(amount: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((total, weight) => total + weight, 0);
  if (amount <= 0 || weights.length === 0) return weights.map(() => 0);
  if (sum <= 0) return weights.map((_, index) => (index === 0 ? amount : 0));
  // BigInt: amount × weight can pass 2^53.
  const parts = weights.map((weight) => Number((BigInt(amount) * BigInt(weight)) / BigInt(sum)));
  let left = amount - parts.reduce((total, part) => total + part, 0);
  for (let i = 0; left > 0; i = (i + 1) % weights.length) {
    if (weights[i]! <= 0 || (amount <= sum && parts[i]! >= weights[i]!)) continue;
    parts[i]! += 1;
    left -= 1;
  }
  return parts;
}

/**
 * Each line's own discount after the edit. The seller's change goes on the
 * lines (it lowers what they sold for); a delivery waiver or a Tallaby coupon
 * stays on the order. What a line already had is kept where it still fits.
 */
export function editedLineDiscounts(input: {
  lines: readonly { subtotal: number; discount: number }[];
  previousLineDiscount: number;
  previousDiscount: number;
  discount: number;
}): number[] {
  const subtotals = input.lines.map((line) => line.subtotal);
  const goods = subtotals.reduce((sum, value) => sum + value, 0);
  const target = Math.min(goods, input.discount, Math.max(0, input.previousLineDiscount + input.discount - input.previousDiscount));
  const kept = input.lines.map((line) => Math.min(line.subtotal, Math.max(0, line.discount)));
  const sum = kept.reduce((total, value) => total + value, 0);
  if (sum > target) return splitByWeight(target, kept);
  const added = splitByWeight(target - sum, subtotals.map((value, index) => value - kept[index]!));
  return kept.map((value, index) => value + added[index]!);
}

const toPiastres = (amount: string | number | null | undefined) => Math.round(Number(amount ?? 0) * 100);
export const piastresText = (piastres: number) => (piastres / 100).toFixed(2);

/** `orders.discounts` after the edit: always adds up to `discount`. */
export function editedDiscountLines(lines: readonly OrderDiscountLine[], discount: number): OrderDiscountLine[] {
  const amounts = lines.map((line) => Math.max(0, toPiastres(line.amount)));
  const next: OrderDiscountLine[] = [...lines];
  const sum = amounts.reduce((total, value) => total + value, 0);
  if (discount > sum) {
    const own = next.findIndex((line) => line.type === "seller_discount");
    if (own >= 0) amounts[own]! += discount - sum;
    else {
      next.push({ type: "seller_discount", label: "Discount", amount: "0.00" });
      amounts.push(discount - sum);
    }
  } else {
    let cut = sum - discount;
    const isOwn = (index: number) => next[index]!.type === "seller_discount" || next[index]!.type === "manual_adjustment";
    const fromEnd = next.map((_, index) => index).reverse();
    // The seller's own discount goes first; an offer or coupon only when that isn't enough.
    for (const index of [...fromEnd.filter(isOwn), ...fromEnd.filter((i) => !isOwn(i))]) {
      const take = Math.min(cut, amounts[index]!);
      amounts[index]! -= take;
      cut -= take;
    }
  }
  return next.flatMap((line, index) => (amounts[index]! > 0 ? [{ ...line, amount: piastresText(amounts[index]!) }] : []));
}

export type DepositEditError = "depositNotCod" | "depositZero" | "depositAboveTotal" | "depositPaidByCard" | "depositNotReceived";

export type StoredDeposit = { amount: number; percent: number | null; status: "awaiting" | "reported" | "paid" };

/**
 * The deposit after the edit, or why it can't be saved. A deposit paid by card
 * is what the customer really paid, so it never changes here. Once the order has
 * left, only a deposit the seller already has makes sense.
 */
export function editedDeposit(input: {
  current: StoredDeposit | null;
  paidByCard: boolean;
  next: { amount: number; received: boolean } | null;
  total: number;
  isCod: boolean;
  /** The order can still wait for a deposit (it hasn't left). */
  canWait: boolean;
}): { ok: true; deposit: StoredDeposit | null; changed: boolean } | { ok: false; error: DepositEditError } {
  const { current, next, total } = input;
  const nextReceived = next?.received ?? false;
  const same = current && next && current.amount === next.amount && (current.status === "paid") === nextReceived;
  if (same || (!current && !next)) {
    if (current && current.amount > total) return { ok: false, error: "depositAboveTotal" };
    return { ok: true, deposit: current, changed: false };
  }
  if (input.paidByCard) return { ok: false, error: "depositPaidByCard" };
  if (!next) return { ok: true, deposit: null, changed: true };
  if (!input.isCod) return { ok: false, error: "depositNotCod" };
  if (next.amount <= 0) return { ok: false, error: "depositZero" };
  if (next.amount > total) return { ok: false, error: "depositAboveTotal" };
  if (!nextReceived && !input.canWait) return { ok: false, error: "depositNotReceived" };
  return {
    ok: true,
    changed: true,
    deposit: {
      amount: next.amount,
      percent: current?.amount === next.amount ? current.percent : null,
      status: nextReceived ? "paid" : current?.status === "reported" ? "reported" : "awaiting",
    },
  };
}

/** How the order was before one edit. */
export type OrderEditSnapshot = {
  subtotal: string;
  shipping: string;
  discount: string;
  deposit: string | null;
  lines: { name: string; quantity: number; price: string }[];
};

/** One entry of `orders.metadata.priceEdits`; an Admin price edit has no `before`. */
export type OrderEditEntry = {
  at: string;
  by: string;
  previousTotal: string;
  newTotal: string;
  manualTotal: boolean;
  source?: "seller";
  before?: OrderEditSnapshot;
};

/** The order's edits, newest first. Entries without a date or totals are skipped. */
export function readOrderEdits(metadata: unknown): OrderEditEntry[] {
  const raw = (metadata as { priceEdits?: unknown } | null)?.priceEdits;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is OrderEditEntry =>
        Boolean(entry) && typeof entry.at === "string" && entry.previousTotal != null && entry.newTotal != null,
    )
    .reverse();
}

/** The stored list with one more edit, the oldest dropped past the limit. */
export function appendOrderEdit(metadata: unknown, entry: OrderEditEntry): unknown[] {
  const raw = (metadata as { priceEdits?: unknown } | null)?.priceEdits;
  return [...(Array.isArray(raw) ? raw : []), entry].slice(-ORDER_EDIT_HISTORY_LIMIT);
}
