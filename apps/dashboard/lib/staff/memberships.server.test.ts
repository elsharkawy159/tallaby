import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * getSharedStores / userHasSharedStores (F-09c): what the store switcher, My
 * stores and the staff-only shell (loadShellStaffOnly) list. Only stores staff
 * can actually open: active stores of an owner who may use the dashboard, and
 * nothing at all for a user whose own standing is blocked.
 */

const h = vi.hoisted(() => ({
  user: { id: "u1", email: "a@b.co", is_anonymous: false } as { id: string; email: string; is_anonymous: boolean } | null,
  rows: [] as Record<string, unknown>[],
  allowed: true,
}));

vi.mock("@/lib/auth/session.server", () => ({ getSessionUser: async () => h.user }));
vi.mock("@workspace/lib/staff/server", () => ({
  getActiveMembership: vi.fn(),
  linkPendingMemberships: vi.fn(async () => ({ ok: true, linked: 0 })),
  listMembershipsForUser: vi.fn(async () => h.rows),
}));
vi.mock("./actor-standing.server", () => ({ staffActorAllowed: vi.fn(async () => h.allowed) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/components/dashboard/sidebar.config", () => ({ storeBuilderEnabled: () => false }));

const { getSharedStores, userHasSharedStores } = await import("./memberships.server");
const { staffActorAllowed } = await import("./actor-standing.server");

const row = (storeId: string, over: Record<string, unknown> = {}) => ({
  storeId,
  storeName: storeId,
  subdomain: storeId,
  storeStatus: "active",
  role: "orders",
  ownerSellerId: "owner",
  ownerStatus: "approved",
  ...over,
});

beforeEach(() => {
  h.user = { id: "u1", email: "a@b.co", is_anonymous: false };
  h.allowed = true;
  h.rows = [];
  vi.mocked(staffActorAllowed).mockClear();
});

describe("getSharedStores", () => {
  it("lists only active stores of an owner who may use the dashboard", async () => {
    h.rows = [
      row("live"),
      row("archived", { storeStatus: "archived" }),
      row("suspended", { storeStatus: "suspended" }),
      row("blocked-owner", { ownerStatus: "suspended" }),
      row("own", { ownerSellerId: "u1" }),
    ];
    expect((await getSharedStores()).map((s) => s.id)).toEqual(["live"]);
  });

  it("says only whether the owner's plan has the paid reports, never the plan (F-204)", async () => {
    const owner = (plan: string) => ({ ownerPlan: { plan, planExpiresAt: null, planGraceUntil: null } });
    h.rows = [row("free", owner("free")), row("plus", owner("basic"))];
    const shared = await getSharedStores();
    expect(shared.map((s) => s.reportsLocked)).toEqual([true, false]);
    for (const store of shared) expect(Object.keys(store)).not.toContain("ownerPlan");
  });

  it("lists nothing for a user whose own standing is blocked", async () => {
    h.rows = [row("live")];
    h.allowed = false;
    expect(await getSharedStores()).toEqual([]);
  });

  it("reads the standing only when something is shared", async () => {
    h.rows = [row("archived", { storeStatus: "archived" })];
    expect(await getSharedStores()).toEqual([]);
    expect(staffActorAllowed).not.toHaveBeenCalled();
  });
});

describe("userHasSharedStores", () => {
  it("is false for archived stores only, and for a blocked user", async () => {
    h.rows = [row("archived", { storeStatus: "archived" })];
    expect(await userHasSharedStores("u1", "a@b.co")).toBe(false);
    h.rows = [row("live")];
    expect(await userHasSharedStores("u1", "a@b.co")).toBe(true);
    h.allowed = false;
    expect(await userHasSharedStores("u1", "a@b.co")).toBe(false);
  });
});
