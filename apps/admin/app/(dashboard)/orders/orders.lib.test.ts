import { describe, expect, it } from "vitest";
import { orderCustomer, orderPieces, ordersCsv } from "./orders.lib";
import { parseOrdersParams } from "./orders.params";

const address = { fullName: "منى السيد", phone: "01012345678" };

describe("orderCustomer", () => {
  it("names a guest from the delivery address and never shows the made-up email", () => {
    const user = { id: "g", fullName: "Guest User", email: "guest_1@temp.local", phone: null, isGuest: true };
    expect(orderCustomer({ user, address })).toEqual({ name: "منى السيد", phone: "01012345678", email: null });
    expect(orderCustomer({ user })).toEqual({ name: "Guest", phone: null, email: null });
  });

  it("shows a registered customer with the phone of the order", () => {
    const user = { id: "u", fullName: "Sara Adel", email: "sara@example.com", phone: "01200000000", isGuest: false };
    expect(orderCustomer({ user, address })).toEqual({ name: "Sara Adel", phone: "01012345678", email: "sara@example.com" });
    expect(orderCustomer({ user }).phone).toBe("01200000000");
    expect(orderCustomer({}).name).toBe("No name");
  });
});

describe("orderPieces", () => {
  it("adds up the quantities, not the lines", () => {
    expect(orderPieces([{ quantity: 3 }, { quantity: 1 }])).toBe(4);
    expect(orderPieces([])).toBe(0);
  });
});

describe("ordersCsv", () => {
  it("keeps the columns, leaves guests' emails empty and escapes quotes", () => {
    const row = {
      "Order Number": "TL-1",
      "Customer Name": 'Omar "Mizo"',
      "Customer Email": "guest_1@temp.local",
      "Total Amount": "250.00",
      Status: "pending",
      "Payment Status": "pending",
      "Items Count": 2,
      "Created At": "12/25/2026",
    };
    // Starts with a BOM, so Excel shows Arabic names.
    expect(ordersCsv([row])).toBe(
      "\uFEFFOrder Number,Customer Name,Customer Email,Total Amount,Status,Payment Status,Items Count,Created At\r\n" +
        'TL-1,"Omar ""Mizo""",,250.00,pending,pending,2,12/25/2026\r\n',
    );
    // A shopper's name is text, never a formula the sheet runs.
    expect(ordersCsv([{ ...row, "Customer Name": '=HYPERLINK("https://example.test")' }])).toContain(`"'=HYPERLINK(""https://example.test"")"`);
  });
});

describe("parseOrdersParams", () => {
  it("still reads the links the status tabs used to write", () => {
    expect(parseOrdersParams({ status: "refund_requested,refunded,returned", page: "2" })).toMatchObject({
      status: ["refund_requested", "refunded", "returned"],
      offset: 20,
    });
  });

  it("reads every filter by its param", () => {
    expect(
      parseOrdersParams({
        search: "0101", paymentStatus: "paid", paymentMethod: "instapay", source: "storefront", createdFrom: "2026-12-01",
        createdTo: "2026-12-02", seller: "s", store: "t", customer: "c", sort: "totalAmount.asc", pageSize: "50",
      }),
    ).toEqual({
      limit: 50, offset: 0, sort: { id: "totalAmount", desc: false }, search: "0101", status: [], paymentStatus: ["paid"],
      paymentMethod: ["instapay"], source: ["storefront"], createdFrom: "2026-12-01T00:00:00.000Z",
      createdTo: "2026-12-03T00:00:00.000Z", sellerId: "s", storeId: "t", customerId: "c",
    });
  });
});
