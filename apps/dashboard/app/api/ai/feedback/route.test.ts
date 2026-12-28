import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class FakeAccessError extends Error {}
  return { FakeAccessError, rows: [] as unknown[], saved: [] as unknown[], update: vi.fn(), access: vi.fn() };
});
vi.mock("@workspace/db", () => ({
  aiMessages: { id: "id", sellerId: "seller_id", storeId: "store_id", feature: "feature", feedback: "feedback" },
  and: (...parts: unknown[]) => parts,
  eq: (column: string, value: unknown) => [column, value],
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => mocks.rows }) }) }),
    update: () => ({ set: (set: unknown) => ({ where: (where: unknown) => ({ returning: async () => (mocks.update(set, where), mocks.saved) }) }) }),
  },
}));
vi.mock("@/lib/auth/store-or-staff.server", () => ({ requireSellerOrStaff: mocks.access }));
vi.mock("@/lib/auth/require-seller.server", () => ({ isAccessError: (error: unknown) => error instanceof mocks.FakeAccessError }));

import { POST } from "./route";

const ID = "11111111-1111-4111-8111-111111111111";
const post = (body: unknown, site = "same-origin") =>
  POST(new NextRequest("https://dashboard.tallaby.com/api/ai/feedback", { method: "POST", headers: { "sec-fetch-site": site }, body: JSON.stringify(body) }));

beforeEach(() => {
  mocks.rows = [{ sellerId: "s1", storeId: "st1", feature: "edit_with_ai" }];
  mocks.saved = [{ id: ID }];
  mocks.update.mockReset();
  mocks.access.mockReset().mockResolvedValue({ seller: { sellerId: "s1" }, shared: null });
});

describe("POST /api/ai/feedback", () => {
  it("saves the first rating of the seller's own answer", async () => {
    expect((await post({ messageId: ID, value: -1 })).status).toBe(200);
    expect(mocks.access).toHaveBeenCalledWith("st1", "website.manage");
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ feedback: -1 }), [["id", ID], ["seller_id", "s1"], ["feedback", 0]]);
  });

  it("answers 404 for a second rating and an unknown answer", async () => {
    mocks.saved = [];
    expect((await post({ messageId: ID, value: 1 })).status).toBe(404);
    mocks.rows = [];
    expect((await post({ messageId: ID, value: 1 })).status).toBe(404);
  });

  it("never writes for another seller or without a session", async () => {
    mocks.access.mockResolvedValue({ seller: { sellerId: "other" }, shared: null });
    expect((await post({ messageId: ID, value: 1 })).status).toBe(404);
    mocks.access.mockRejectedValue(new mocks.FakeAccessError());
    expect((await post({ messageId: ID, value: 1 })).status).toBe(404);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("asks staff for the permission of the tool", async () => {
    mocks.rows = [{ sellerId: "s1", storeId: "st1", feature: "product_autofill" }];
    await post({ messageId: ID, value: 1 });
    expect(mocks.access).toHaveBeenCalledWith("st1", "products.manage");
  });

  it("refuses another site and a bad body", async () => {
    expect((await post({ messageId: ID, value: 1 }, "cross-site")).status).toBe(403);
    expect((await post({ messageId: ID, value: 0 })).status).toBe(400);
    expect((await post({ messageId: "x", value: 1 })).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
