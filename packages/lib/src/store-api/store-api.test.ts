import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import * as api from "./server";
import * as dto from "./index";
import type { StoreApiContext } from "./context.server";
import { couponFormInput, couponState, toApiCoupon } from "./coupons/coupons.lib";
import type { SellerCouponRow } from "./coupons/seller-coupons.server";
import { decodeCursor, encodeCursor, pageOf } from "./cursor.lib";
import { isoDateTime, maskEmail, maskName, maskPhone, money } from "./format.lib";
import { planInventory } from "./inventory/inventory.lib";
import { orderActionError, orderFlowOf, apiOrderActions, toOrder, toOrderSummary, type OrderRow } from "./orders/orders.lib";
import { overviewPeriod } from "./store/store.lib";

const SELLER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ID = "33333333-3333-4333-8333-333333333333";
const ID2 = "44444444-4444-4444-8444-444444444444";

const thrown = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error as dto.StoreApiError;
  }
  throw new Error("expected an error");
};

describe("schemas", () => {
  const schemas = Object.entries(dto).filter((entry): entry is [string, z.ZodType] => entry[1] instanceof z.ZodType);

  it.each(schemas)("%s becomes JSON Schema, with a text on every field", (name, schema) => {
    const json = z.toJSONSchema(schema, { io: name.endsWith("InputSchema") ? "input" : "output" });
    const missing: string[] = [];
    const walk = (node: Record<string, unknown>, path: string) => {
      for (const [key, child] of Object.entries((node.properties ?? {}) as Record<string, Record<string, unknown>>)) {
        if (!child.description) missing.push(`${path}${key}`);
        walk(child, `${path}${key}.`);
      }
      if (node.items) walk(node.items as Record<string, unknown>, path);
      for (const option of (node.anyOf ?? []) as Record<string, unknown>[]) walk(option, path);
    };
    walk(json as Record<string, unknown>, "");
    expect(missing).toEqual([]);
  });

  it("takes no seller or store id from the caller", () => {
    for (const [name, schema] of schemas) {
      if (!name.endsWith("InputSchema")) continue;
      expect(JSON.stringify(z.toJSONSchema(schema, { io: "input" }))).not.toMatch(/"(storeId|sellerId|userId)"/);
    }
  });

  const bad: [string, z.ZodType, unknown][] = [
    ["a limit above the most", dto.listOrdersInputSchema, { limit: 101 }],
    ["a day that doesn't exist", dto.listOrdersInputSchema, { from: "2026-02-30" }],
    ["days the wrong way round", dto.listOrdersInputSchema, { from: "2026-02-02", to: "2026-02-01" }],
    ["a time without a zone", dto.listOrdersInputSchema, { updatedSince: "2026-02-02T10:00:00" }],
    ["fail without a reason", dto.runOrderActionInputSchema, { orderId: ID, action: "fail" }],
    ["more than 50 orders", dto.runOrderActionsInputSchema, { orderIds: Array(51).fill(ID), action: "confirm" }],
    ["a bulk return", dto.runOrderActionsInputSchema, { orderIds: [ID], action: "return" }],
    ["set and adjust together", dto.updateInventoryInputSchema, { lines: [{ productId: ID, set: 1, adjust: 1 }] }],
    ["neither set nor adjust", dto.updateInventoryInputSchema, { lines: [{ productId: ID }] }],
    ["the same item twice", dto.updateInventoryInputSchema, { lines: [{ productId: ID, set: 1 }, { productId: ID.toUpperCase(), variantId: null, set: 2 }] }],
    ["more than 100 lines", dto.updateInventoryInputSchema, { lines: Array.from({ length: 101 }, (_, i) => ({ productId: `${ID.slice(0, -3)}${100 + i}`, set: 1 })) }],
    ["a price change with no target", dto.previewPriceChangeInputSchema, { direction: "increase", mode: "percent", value: "5" }],
    ["a price change with two targets", dto.applyPriceChangeInputSchema, { all: true, productIds: [ID], direction: "increase", mode: "percent", value: "5" }],
    ["1001 percent", dto.applyPriceChangeInputSchema, { all: true, direction: "increase", mode: "percent", value: "1001" }],
    ["money as a float with three decimals", dto.applyPriceChangeInputSchema, { all: true, direction: "increase", mode: "amount", value: "1.005" }],
    ["an update that changes nothing", dto.updateCouponInputSchema, { couponId: ID }],
    ["more than a year", dto.getOverviewInputSchema, { from: "2025-01-01", to: "2026-06-01" }],
  ];
  it.each(bad)("refuses %s", (_name, schema, input) => {
    expect(schema.safeParse(input).success).toBe(false);
  });

  it("has an HTTP status for every error code", () => {
    for (const code of dto.STORE_API_ERROR_CODES) expect(dto.storeApiErrorStatus(code)).toBeGreaterThanOrEqual(400);
    expect([dto.storeApiErrorStatus("not_found"), dto.storeApiErrorStatus("scope_missing"), dto.storeApiErrorStatus("validation_failed"), dto.storeApiErrorStatus("conflict")]).toEqual([404, 403, 422, 409]);
  });
});

describe("permissions", () => {
  const none: StoreApiContext = { sellerId: SELLER, storeId: ID, userId: SELLER, scopes: [], locale: "en", source: "api", grantId: null };
  const operations = Object.entries(api).filter(([, value]) => typeof value === "function" && !/^[A-Z]|^storeApi/.test(value.name)) as [string, (ctx: StoreApiContext, input: unknown) => Promise<unknown>][];

  it("covers every operation", () => {
    expect(operations.map(([name]) => name).sort()).toEqual([
      "applyPriceChange",
      "createCoupon",
      "deleteCoupon",
      "getAllowedOrderActions",
      "getOrder",
      "getOverview",
      "getStoreInfo",
      "listCoupons",
      "listCustomers",
      "listInventory",
      "listOrders",
      "previewPriceChange",
      "runOrderAction",
      "runOrderActions",
      "setCouponActive",
      "updateCoupon",
      "updateInventory",
    ]);
  });

  it.each(operations)("%s is refused before anything is read", async (_name, run) => {
    await expect(run(none, {})).rejects.toMatchObject({ code: "scope_missing" });
  });

  it("store.read alone changes nothing and reads no customers", async () => {
    const reader = { ...none, scopes: ["store.read" as const] };
    for (const [name, run] of operations) {
      if (/^(get|list)/.test(name) && name !== "listCustomers") continue;
      await expect(run(reader, {})).rejects.toMatchObject({ code: "scope_missing" });
    }
  });

  it("uses no Next.js: the backend runs it", () => {
    const root = fileURLToPath(new URL(".", import.meta.url));
    for (const file of readdirSync(root, { recursive: true, encoding: "utf8" })) {
      if (file.endsWith(".ts") && !file.endsWith(".test.ts")) expect(readFileSync(`${root}/${file}`, "utf8")).not.toMatch(/from ["'](next|next-intl)[/"']/);
    }
  });
});

describe("cursors", () => {
  const at = "2026-12-03 09:30:00.123456+00";

  it("keeps the microseconds and the list it was made for", () => {
    const cursor = encodeCursor("orders.created", [at, ID]);
    expect(cursor).toMatch(/^[\w-]+$/);
    expect(decodeCursor("orders.created", ["timestamp", "uuid"], cursor)).toEqual([at, ID]);
    expect(decodeCursor("orders.created", ["timestamp", "uuid"], undefined)).toBeNull();
  });

  it.each([
    ["another list", encodeCursor("coupons", [at, ID])],
    ["an SQL try", encodeCursor("orders.created", ["now()'; drop table orders", ID])],
    ["a missing part", encodeCursor("orders.created", [at])],
    ["a broken id", encodeCursor("orders.created", [at, "x"])],
    ["noise", "%%%"],
  ])("refuses %s", (_name, cursor) => {
    expect(thrown(() => decodeCursor("orders.created", ["timestamp", "uuid"], cursor)).code).toBe("validation_failed");
  });

  it("gives a next page only when there is one", () => {
    expect(pageOf([1, 2, 3], 2, String)).toEqual({ page: [1, 2], nextCursor: "2" });
    expect(pageOf([1, 2], 2, String)).toEqual({ page: [1, 2], nextCursor: null });
    expect(pageOf([], 2, String)).toEqual({ page: [], nextCursor: null });
  });
});

describe("values", () => {
  it("writes money with two decimals", () => {
    expect([money("149.5"), money(0.1 + 0.2), money(null), money("-3")]).toEqual(["149.50", "0.30", "0.00", "-3.00"]);
  });

  it("writes Postgres times as UTC", () => {
    expect(isoDateTime("2026-12-03 11:30:00.123456+02")).toBe("2026-12-03T09:30:00.123Z");
  });

  it("masks enough to tell nothing", () => {
    expect([maskName("Mona Ali"), maskName("منى علي"), maskName(" "), maskName(null)]).toEqual(["M***", "م***", null, null]);
    expect([maskPhone("+20 101 234 5678"), maskPhone("123"), maskPhone(null)]).toEqual(["***78", "***", null]);
    expect(maskEmail("mona@mona-shop.com")).toBe("m***");
  });
});

const order = (over: Partial<OrderRow> = {}): OrderRow => ({
  id: ID,
  orderNumber: "TL-1",
  status: "pending",
  paymentStatus: "pending",
  paymentMethod: "cash_on_delivery",
  subtotal: "200",
  shippingCost: "30",
  discountAmount: "0",
  totalAmount: "230",
  paymentFeeAmount: "0",
  couponCode: null,
  depositAmount: null,
  depositPercent: null,
  depositStatus: null,
  currency: "SAR",
  notes: "Ring Mona",
  isDigitalOnly: false,
  isTest: false,
  metadata: null,
  orderSource: "storefront",
  createdAt: "2026-12-03 09:30:00+00",
  updatedAt: "2026-12-03 09:30:00+00",
  shippedAt: null,
  deliveredAt: null,
  cancelledAt: null,
  user: { email: "mona@example.com", fullName: "Guest User", phone: null, isGuest: false },
  userAddress_shippingAddressId: { fullName: "Mona Ali", phone: "01012345678", addressLine1: "12 Nasr St", addressLine2: null, city: "Nasr City", state: "Cairo", country: "EG", deliveryInstructions: "Mona's door" },
  shipments: [],
  orderItems: [
    { id: "a", sellerId: SELLER, productId: ID2, variantId: null, productName: "Mug", variantName: null, sku: "", quantity: 2, price: "100", total: "200", fulfillmentType: "seller_fulfilled", customerInputs: { key: "k", extrasPiastres: 0, lines: [{ fieldId: "f", type: "text", label: { ar: "اسم", en: "Name" }, text: "Mona", extraPiastres: 0 }] }, preorderShipsAt: null, bundleItems: null },
  ],
  ...over,
});
const view = { sellerId: SELLER, locale: "en" as const, canReadCustomers: true, walletPaid: false };
const shipment = (status: string, over: Partial<OrderRow["shipments"][number]> = {}) => ({ status, sellerId: SELLER, externalId: null, carrier: "seller", trackingNumber: null, failureReason: null, updatedAt: null, ...over });

describe("orders", () => {
  it("fits its schema, with the customer only when allowed", () => {
    const open = toOrder(order(), view);
    expect(dto.orderSchema.parse(open)).toEqual(open);
    expect(open).toMatchObject({ currency: "SAR", total: "230.00", customer: { name: "Mona Ali", masked: false }, items: [{ customerAnswers: [{ label: "Name", value: "Mona" }], sku: null }] });

    const masked = toOrder(order(), { ...view, canReadCustomers: false });
    expect(dto.orderSchema.parse(masked)).toEqual(masked);
    expect(JSON.stringify(masked)).not.toMatch(/Mona|01012345678|Nasr|example/);
    expect(masked.address).toMatchObject({ governorate: "Cairo", line: null, city: null });
  });

  it("counts a failed attempt, which only touches the delivery, as a change", () => {
    const row = order({ shipments: [shipment("failed", { updatedAt: "2026-12-04 08:00:00+00" })] });
    expect(toOrderSummary(row, view).updatedAt).toBe("2026-12-04T08:00:00.000Z");
  });

  it("shows only this seller's lines", () => {
    const row = order();
    row.orderItems.push({ ...row.orderItems[0]!, id: "b", sellerId: OTHER, productName: "Chair", quantity: 9 });
    const shared = toOrder(row, view);
    expect(shared).toMatchObject({ itemCount: 2, viewOnly: "multi_seller", allowedActions: [] });
    expect(JSON.stringify(shared)).not.toContain("Chair");
  });

  const rules: [string, Partial<OrderRow>, string[], boolean, boolean?][] = [
    ["new", {}, ["confirm", "cancel"], false],
    ["confirmed", { status: "confirmed" }, ["ship", "cancel"], false],
    ["on its way", { shipments: [shipment("out_for_delivery")] }, ["deliver", "fail", "return"], false],
    ["paid online", { paymentStatus: "paid" }, ["ship"], true],
    ["paid from a wallet", {}, ["confirm"], true, true],
    ["a paid deposit", { depositStatus: "paid", depositAmount: "50" }, ["confirm"], true],
    ["an unpaid deposit", { depositStatus: "awaiting", depositAmount: "50" }, ["cancel"], false],
    ["an authorized card", { paymentStatus: "authorized" }, ["confirm"], true],
    ["delivered, cash collected", { status: "delivered", paymentStatus: "collected" }, ["reopen", "ship", "return"], false],
    ["returned", { status: "returned" }, ["reopen", "ship", "deliver", "cancel", "restock"], false],
    ["returned and restocked", { status: "returned", metadata: { returnRestockedAt: "x" } }, ["reopen", "ship", "deliver", "cancel"], false],
    ["with a carrier", { status: "confirmed", shipments: [shipment("pending", { externalId: "bosta" })] }, [], false],
    ["a test order", { isTest: true, paymentStatus: "paid" }, [], false],
  ];
  it.each(rules)("allows the right actions: %s", (_name, over, actions, cancelInDashboardOnly, walletPaid = false) => {
    const row = order(over);
    expect(apiOrderActions(orderFlowOf(row, SELLER, walletPaid), row)).toEqual({ actions, cancelInDashboardOnly });
  });

  it("turns every refusal into a clear error", () => {
    expect(orderActionError("notFound").code).toBe("not_found");
    expect(orderActionError("alreadyUpdated").code).toBe("conflict");
    expect(orderActionError("outOfStock").code).toBe("insufficient_stock");
    expect(orderActionError("readOnly.digital")).toMatchObject({ code: "not_allowed", details: { reason: "digital" } });
    expect(orderActionError("paidCancel")).toMatchObject({ code: "not_allowed", details: { reason: "paid" } });
    expect(orderActionError("notAllowed").code).toBe("not_allowed");
  });
});

describe("stock changes", () => {
  const product = (over = {}) => ({ id: ID, quantity: "10", trackStock: true, preorderEnabled: false, isBundle: false, ...over });
  const plan = (change: object, p = product(), variants: { id: string; productId: string; stock: number | null }[] = []) =>
    planInventory([{ productId: ID, ...change }], [p], variants, 1000);

  it("turns numbers into moves", () => {
    expect(plan({ set: 4 })).toEqual({ lines: [{ productId: ID, variantId: null, before: 10, after: 4 }], add: [], take: [{ kind: "product", id: ID, quantity: 6 }] });
    expect(plan({ variantId: ID2, adjust: 3 }, product(), [{ id: ID2, productId: ID, stock: 1 }])).toMatchObject({ add: [{ kind: "variant", id: ID2, quantity: 3 }], take: [] });
    expect(plan({ set: 10 })).toMatchObject({ add: [], take: [] });
  });

  it.each([
    ["stock_bundle", {}, product({ isBundle: true, trackStock: false }), []],
    ["stock_preorder", {}, product({ preorderEnabled: true, trackStock: false }), []],
    ["stock_not_tracked", {}, product({ trackStock: false }), []],
    ["stock_not_tracked", { variantId: ID2 }, product(), [{ id: ID2, productId: ID, stock: null }]],
    ["variant_required", {}, product(), [{ id: ID2, productId: ID, stock: 1 }]],
    ["not_found", { variantId: ID2 }, product(), [{ id: ID2, productId: OTHER, stock: 1 }]],
    ["not_found", {}, product({ id: OTHER }), []],
  ])("refuses with %s", (code, change, p, variants) => {
    expect(thrown(() => plan({ set: 1, ...change }, p, variants)).code).toBe(code);
  });

  it("names every line that can't be done", () => {
    const error = thrown(() => planInventory([{ productId: ID, adjust: -11 }, { productId: ID2, set: 1 }], [product()], [], 1000));
    expect(error.code).toBe("insufficient_stock");
    expect(error.details!.lines).toMatchObject([{ index: 0, code: "insufficient_stock" }, { index: 1, code: "not_found" }]);
  });
});

describe("coupons", () => {
  const row: SellerCouponRow = {
    id: ID,
    code: "SAVE",
    name: "Save",
    discountType: "percentage",
    discountValue: 10,
    minimumPurchase: null,
    maximumDiscount: 50,
    usageLimit: 5,
    usageCount: 1,
    perUserLimit: null,
    productIds: null,
    channels: ["storefront", "marketplace"],
    popup: null,
    showInCart: false,
    storeId: null,
    isActive: true,
    startsAt: "2026-01-01 00:00:00+00",
    expiresAt: "2026-02-01 00:00:00+00",
    createdAt: null,
    discountGiven: 0,
  };
  const now = new Date("2026-01-15T00:00:00Z");

  it("says whether a coupon works now", () => {
    expect(couponState(row, now)).toBe("active");
    expect(couponState({ ...row, isActive: false }, now)).toBe("off");
    expect(couponState({ ...row, usageCount: 5 }, now)).toBe("used_up");
    expect(couponState(row, new Date("2025-12-31T00:00:00Z"))).toBe("scheduled");
    expect(couponState(row, new Date("2026-02-01T00:00:00Z"))).toBe("expired");
  });

  it("fits its schema, and goes back into the form unchanged", () => {
    const coupon = toApiCoupon(row, "SAR", "12.5", now);
    expect(dto.couponSchema.parse(coupon)).toEqual(coupon);
    expect(coupon).toMatchObject({ discountValue: "10.00", discountGiven: "12.50", allStores: true, startsAt: "2026-01-01T00:00:00.000Z" });
    expect(couponFormInput(row)).toMatchObject({ code: "SAVE", maximumDiscount: 50, channels: ["storefront"] });
  });
});

describe("overview days", () => {
  it("is the last 30 Cairo days without dates", () => {
    // 22:30 UTC is already the next day in Cairo.
    expect(overviewPeriod({}, new Date("2026-12-03T22:30:00Z"))).toEqual({ from: "2026-11-05", to: "2026-12-04", days: 30, end: "2026-12-05", previousStart: "2026-10-06" });
  });
  it("compares with the same number of days before", () => {
    expect(overviewPeriod({ from: "2026-03-01", to: "2026-03-07" })).toMatchObject({ days: 7, end: "2026-03-08", previousStart: "2026-02-22" });
  });
});
