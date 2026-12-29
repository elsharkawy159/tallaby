import { describe, expect, it } from "vitest";
import type { SellerOrderFlow } from "./order-flow.lib";
import { ORDER_EXPORT_COLUMNS, orderExportRow, type OrderExportLabels } from "./orders-export.lib";
import type { SellerOrderRow } from "./orders.types";

const labels: OrderExportLabels = {
  marketplace: "Tallaby marketplace",
  cameFrom: (from) => `from:${from}`,
  stage: (stage, pickup) => `stage:${pickup ? "pickup:" : ""}${stage}`,
  deliveryMethod: (method) => method,
  locale: "en",
  paymentMethod: (method) => `pm:${method}`,
  paymentStatus: (status) => `ps:${status}`,
};

const line = (id: string, total: string, quantity = 1) => ({
  id,
  productName: `Product ${id}`,
  variantName: null,
  sku: null,
  quantity,
  price: total,
  total,
  image: null,
  productUrl: null,
});

const order = (patch: Partial<SellerOrderRow> = {}): SellerOrderRow =>
  ({
    id: "o1",
    orderNumber: "TL-1042",
    createdAt: "2026-10-30T10:05:00.000Z",
    storeId: "s1",
    storeName: "Nest",
    customerName: "Mona Adel",
    customerPhone: "01001234567",
    customerEmail: null,
    address: null,
    notes: null,
    paymentMethod: "cod",
    paymentStatus: "pending",
    subtotal: "300.00",
    shippingCost: "50.00",
    discountAmount: "0.00",
    totalAmount: "350.00",
    currency: "EGP",
    lines: [line("a", "100.10", 2), line("b", "199.90")],
    itemCount: 3,
    bosta: null,
    flow: { stage: "new", primary: null, actions: [], corrections: [], readOnly: null, prepaid: false, carrierManaged: false } as SellerOrderFlow,
    ...patch,
  }) as SellerOrderRow;

describe("orders export", () => {
  it("says where a manual order came from, and nothing for the rest (F-170)", () => {
    expect(orderExportRow(order({ cameFrom: "tiktok" }), labels).cameFrom).toBe("from:tiktok");
    expect(orderExportRow(order(), labels).cameFrom).toBe("");
  });

  it("says which orders are collected, and what the customer answered (F-194)", () => {
    const row = orderExportRow(
      order({
        pickup: true,
        answers: [
          { key: "f_1", type: "text", label: "Floor", value: "3" },
          { key: "f_2", type: "checkbox", label: "Gift wrap", value: "yes" },
        ],
      }),
      labels,
    );
    expect(row).toMatchObject({ stage: "stage:pickup:new", deliveryMethod: "pickup", answers: "Floor: 3 | Gift wrap: Yes" });
    expect(orderExportRow(order(), labels)).toMatchObject({ deliveryMethod: "delivery", answers: "" });
    expect(orderExportRow(order({ isDigitalOnly: true }), labels).deliveryMethod).toBe("");
  });

  it("fills every column", () => {
    expect(Object.keys(orderExportRow(order(), labels))).toEqual([...ORDER_EXPORT_COLUMNS]);
  });

  it("writes Cairo time, labels, money as numbers and the phone as text", () => {
    const row = orderExportRow(order(), labels);
    expect(row).toMatchObject({
      date: "2026-10-30 12:05",
      channel: "Nest",
      stage: "stage:new",
      phone: "01001234567",
      items: "Product a × 2 | Product b × 1",
      quantity: 3,
      itemsTotal: 300,
      shipping: 50,
      total: 350,
      paymentMethod: "pm:cod",
      paymentStatus: "ps:pending",
      collect: 350,
      currency: "EGP",
    });
  });

  it("collects the rest once the deposit is paid, and the total until then", () => {
    const deposit = { amount: "100.00", remainder: "250.00", percent: null, status: "paid" } as SellerOrderRow["deposit"];
    expect(orderExportRow(order({ deposit }), labels).collect).toBe(250);
    expect(orderExportRow(order({ deposit: { ...deposit!, status: "reported" } }), labels).collect).toBe(350);
  });

  it("collects nothing once paid or not cash on delivery", () => {
    expect(orderExportRow(order({ paymentStatus: "collected" }), labels).collect).toBe(0);
    expect(orderExportRow(order({ paymentMethod: "instapay" }), labels).collect).toBe(0);
  });

  it("prefers the shipping address and names marketplace orders", () => {
    const row = orderExportRow(
      order({
        storeId: null,
        storeName: null,
        address: {
          fullName: "Mona A.",
          phone: "01112223334",
          line: "12 Tahrir St",
          area: "Cairo",
          country: "EG",
          instructions: null,
          latitude: null,
          longitude: null,
        },
      }),
      labels,
    );
    expect(row).toMatchObject({
      channel: "Tallaby marketplace",
      customer: "Mona A.",
      phone: "01112223334",
      address: "12 Tahrir St",
      area: "Cairo",
    });
  });
});
