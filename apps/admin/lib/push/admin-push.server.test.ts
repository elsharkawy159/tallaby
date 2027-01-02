import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({}));
vi.mock("@workspace/lib/notifications/server", () => ({ withActivityNames: vi.fn() }));
vi.mock("@workspace/lib/push/server", () => ({ sendWebPushes: vi.fn() }));

const { devicePayloads } = await import("./admin-push.server");

const ID = "f9de6575-0000-4000-8000-000000000001";
const row = (type: string, data: Record<string, unknown> = {}, n = 0) => ({ id: `${type}-${n}`, type, data, sellerId: null, storeId: ID, createdAt: "2027-01-02T10:00:00Z" });
const order = (n: number) => row("order_created", { orderId: ID, orderNumber: String(n), amount: "150.00", currency: "EGP", storeName: "Sara" }, n);

describe("what one device gets (F-215)", () => {
  it("leaves out muted topics", () => {
    const rows = [order(1), row("product_sign_in", { product: "stores", userId: ID }), row("product_sign_in", { product: "partners", userId: ID, personName: "Omar", isPartner: true }, 1)];
    expect(devicePayloads(rows, ["shoppers"]).map(({ title, body, url }) => ({ title, body, url }))).toEqual([
      { title: "New order", body: "Sara · #1 · EGP 150.00", url: `/orders/${ID}` },
      { title: "Sign-in: Partners", body: "Omar", url: `/referrals/${ID}` },
    ]);
    expect(devicePayloads(rows, ["shoppers", "orders", "sign_ins"])).toEqual([]);
  });

  it("sums up a burst, counting only what the device wants", () => {
    const rows = [...Array.from({ length: 8 }, (_, n) => order(n)), row("seller_created")];
    const payloads = devicePayloads(rows, ["sellers"]);
    expect(payloads).toHaveLength(6);
    expect(payloads[0]).toMatchObject({ title: "3 more notifications", url: "/notifications" });
    expect(payloads.at(-1)!.body).toContain("#7");
  });
});
