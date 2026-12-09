import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireSeller: vi.fn(),
  markSellerNotificationsRead: vi.fn(),
  sellerBellUnreadCount: vi.fn(),
}));

class FakeAccessError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

vi.mock("@/lib/auth/require-seller.server", () => ({
  requireSeller: mocks.requireSeller,
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));
vi.mock("@workspace/lib/notifications/server", () => ({ markSellerNotificationsRead: mocks.markSellerNotificationsRead }));
vi.mock("@/lib/notifications/seller-bell.server", () => ({ sellerBellUnreadCount: mocks.sellerBellUnreadCount }));

const { POST } = await import("./route");

const SELLER = "11111111-1111-4111-8111-111111111111";
const N1 = "55555555-5555-4555-8555-555555555555";
const N2 = "66666666-6666-4666-8666-666666666666";

function post(body: unknown, headers: Record<string, string> = { "sec-fetch-site": "same-origin" }) {
  return POST(
    new NextRequest("https://dashboard.tallaby.com/api/notifications/read", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "content-type": "application/json", ...headers },
    }),
  );
}

describe("POST /api/notifications/read", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireSeller.mockResolvedValue({ sellerId: SELLER, userId: SELLER });
    mocks.markSellerNotificationsRead.mockResolvedValue(undefined);
    mocks.sellerBellUnreadCount.mockResolvedValue(3);
  });

  it("marks the given ids read for the session seller and returns the bell count", async () => {
    const response = await post({ ids: [N1, N2.toUpperCase()], sellerId: "someone-else" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, unreadCount: 3 });
    expect(mocks.markSellerNotificationsRead).toHaveBeenCalledWith(SELLER, [N1, N2]);
    expect(mocks.sellerBellUnreadCount).toHaveBeenCalledWith(SELLER);
  });

  it("marks everything read with { all: true }", async () => {
    mocks.sellerBellUnreadCount.mockResolvedValueOnce(0);
    const response = await post({ all: true });
    expect(await response.json()).toEqual({ ok: true, unreadCount: 0 });
    expect(mocks.markSellerNotificationsRead).toHaveBeenCalledWith(SELLER, undefined);
  });

  it("refuses a signed-out caller with 401 JSON", async () => {
    mocks.requireSeller.mockRejectedValueOnce(new FakeAccessError("unauthorized"));
    const response = await post({ ids: [N1] });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ ok: false, error: "unauthorized" });
    expect(mocks.markSellerNotificationsRead).not.toHaveBeenCalled();
  });

  it("refuses cross-origin requests before reading the session", async () => {
    for (const headers of <Record<string, string>[]>[
      { "sec-fetch-site": "cross-site" },
      { "sec-fetch-site": "same-site" },
      { origin: "https://evil.example" },
      {},
    ]) {
      expect((await post({ ids: [N1] }, headers)).status).toBe(403);
    }
    expect(mocks.requireSeller).not.toHaveBeenCalled();
    expect(mocks.markSellerNotificationsRead).not.toHaveBeenCalled();
  });

  it("accepts a same-origin Origin header when Sec-Fetch-Site is missing", async () => {
    const response = await post({ ids: [N1] }, { origin: "https://dashboard.tallaby.com" });
    expect(response.status).toBe(200);
  });

  it("refuses bad input with 400", async () => {
    for (const body of ["{nope", { ids: ["not-a-uuid"] }, { ids: [] }, {}, { all: false }, { all: true, ids: [N1] }, [N1], null]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(mocks.markSellerNotificationsRead).not.toHaveBeenCalled();
  });
});
