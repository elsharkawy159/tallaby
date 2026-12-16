import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getSessionUser: vi.fn(), leaveStore: vi.fn(), check: vi.fn() }));

vi.mock("@/lib/auth/session.server", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@workspace/lib/staff/server", () => ({ leaveStore: mocks.leaveStore }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: mocks.check }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));

const { leaveSharedStore } = await import("./shared-stores.server");

const USER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSessionUser.mockResolvedValue({ id: USER });
  mocks.leaveStore.mockResolvedValue({ ok: true });
  mocks.check.mockReturnValue(true);
});

describe("leaveSharedStore (F-09c)", () => {
  it("changes only the session user's own row in that store", async () => {
    expect(await leaveSharedStore(STORE)).toEqual({ success: true });
    expect(mocks.leaveStore).toHaveBeenCalledWith(USER, STORE);
  });

  it("refuses without a session, and never touches a row", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    expect(await leaveSharedStore(STORE)).toEqual({ success: false, error: "notFound" });
    expect(mocks.leaveStore).not.toHaveBeenCalled();
  });

  it.each(["x", "", 1, null, { storeId: STORE, userId: USER }])("refuses %j without a query", async (input) => {
    expect(await leaveSharedStore(input)).toEqual({ success: false, error: "notFound" });
    expect(mocks.leaveStore).not.toHaveBeenCalled();
  });

  it("reports no membership as not found", async () => {
    mocks.leaveStore.mockResolvedValue({ ok: false, code: "not_found" });
    expect(await leaveSharedStore(STORE)).toEqual({ success: false, error: "notFound" });
  });

  it("is unavailable while 0212 isn't applied, and rate limited per user", async () => {
    mocks.leaveStore.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "42P01" }));
    expect(await leaveSharedStore(STORE)).toEqual({ success: false, error: "unavailable" });
    mocks.check.mockReturnValueOnce(false);
    expect(await leaveSharedStore(STORE)).toEqual({ success: false, error: "rateLimited" });
    expect(mocks.check).toHaveBeenLastCalledWith(`leave-store:${USER}`);
  });
});
