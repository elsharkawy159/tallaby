import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ requireSeller: vi.fn(), askMate: vi.fn() }));

class FakeAccessError extends Error {}

vi.mock("@/lib/auth/require-seller.server", () => ({
  requireSeller: mocks.requireSeller,
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));
vi.mock("@/lib/mate/mate.server", () => ({ askMate: mocks.askMate }));

const { POST } = await import("./route");

const post = (body: unknown) => POST(new NextRequest("http://x/api/mate", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const valid = { message: "How do I add a coupon?", history: [], pagePath: "/ar", locale: "ar" };

describe("POST /api/mate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireSeller.mockImplementation(async () => ({ sellerId: crypto.randomUUID(), userId: "u" }));
    mocks.askMate.mockResolvedValue({ ok: true, questionId: null, intent: "help", answer: "a", links: [], needsHuman: false });
  });

  it("answers a valid question", async () => {
    const response = await post(valid);
    expect(response.status).toBe(200);
    expect(mocks.askMate.mock.calls[0]![1]).toMatchObject({ message: "How do I add a coupon?", locale: "ar" });
  });

  it("refuses a signed-out caller before reading the question", async () => {
    mocks.requireSeller.mockRejectedValueOnce(new FakeAccessError());
    expect((await post(valid)).status).toBe(401);
    expect(mocks.askMate).not.toHaveBeenCalled();
  });

  it("refuses bad and oversized input before any work", async () => {
    expect((await post("{not json")).status).toBe(400);
    expect((await post({ ...valid, message: "   " })).status).toBe(400);
    expect((await post({ ...valid, pagePath: "https://evil.io" })).status).toBe(400);
    expect((await post({ ...valid, storeId: "not-a-uuid" })).status).toBe(400);
    expect((await post({ ...valid, message: "x".repeat(501) })).status).toBe(413);
    expect((await post({ ...valid, history: Array.from({ length: 6 }, () => ({ role: "user", text: "x".repeat(600) })) })).status).toBe(413);
    expect((await post({ ...valid, history: Array.from({ length: 7 }, () => ({ role: "user", text: "x" })) })).status).toBe(413);
    expect(mocks.askMate).not.toHaveBeenCalled();
  });

  it("maps errors to status codes", async () => {
    for (const [error, status] of [["noCredits", 402], ["disabled", 503], ["dailyLimit", 429], ["timeout", 504], ["failed", 502]] as const) {
      mocks.askMate.mockResolvedValueOnce({ ok: false, error });
      expect((await post(valid)).status).toBe(status);
    }
  });

  it("limits bursts to 10 a minute per seller", async () => {
    mocks.requireSeller.mockResolvedValue({ sellerId: "same-seller", userId: "u" });
    for (let i = 0; i < 10; i++) expect((await post(valid)).status).toBe(200);
    expect((await post(valid)).status).toBe(429);
  });
});
