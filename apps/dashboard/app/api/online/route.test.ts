import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ getSessionUser: vi.fn(), touch: vi.fn() }));
vi.mock("@/lib/auth/session.server", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@workspace/redis", () => ({ dashboardOnline: { touch: mocks.touch } }));

const { POST } = await import("./route");
const post = (site = "same-origin") =>
  POST(new NextRequest("https://dashboard.tallaby.com/api/online", { method: "POST", headers: { "sec-fetch-site": site } }));

describe("POST /api/online", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSessionUser.mockResolvedValue({ id: "u1" });
  });

  it("counts the signed-in person", async () => {
    expect((await post()).status).toBe(204);
    expect(mocks.touch).toHaveBeenCalledExactlyOnceWith("u1");
  });

  it("refuses other sites and signed-out calls", async () => {
    expect((await post("cross-site")).status).toBe(403);
    mocks.getSessionUser.mockResolvedValue(null);
    expect((await post()).status).toBe(401);
    expect(mocks.touch).not.toHaveBeenCalled();
  });
});
