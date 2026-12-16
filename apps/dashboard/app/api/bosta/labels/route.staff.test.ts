import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, ORDER, OTHER_STORE, OWNER, STORE, type World } from "@/lib/auth/staff-world.fixture";

/** Bosta labels for staff (ROADMAP.md F-09d, spec T8): orders.view on the store; the handler is the only guard. */
const h = vi.hoisted(() => ({ world: null as unknown as World, calls: [] as unknown[][] }));

vi.mock("@/lib/auth/require-seller.server", async () => (await import("@/lib/auth/staff-world.fixture")).staffWorldModule(() => h.world));
vi.mock("@workspace/lib/shipping/bosta-orders", () => ({
  getBostaLabels: async (...args: unknown[]) => (h.calls.push(args), { ok: true, pdfBase64: "" }),
}));

const { GET } = await import("./route");
const request = (storeId: string) =>
  ({ nextUrl: new URL(`https://dashboard.test/api/bosta/labels?storeId=${storeId}&orders=${ORDER}`) }) as never;

beforeEach(() => {
  h.world = defaultWorld();
  h.calls = [];
});

describe("GET /api/bosta/labels", () => {
  it("owner unchanged; orders staff of this store use the owner's account", async () => {
    expect((await GET(request(STORE))).status).toBe(200);
    asStaff(h.world, "orders");
    expect((await GET(request(STORE))).status).toBe(200);
    expect(h.calls.map((c) => c.slice(0, 2))).toEqual([[OWNER, STORE], [OWNER, STORE]]);
    expect(h.world.calls.at(-1)).toMatchObject({ permission: "orders.view" });
  });

  it("products staff, another store and removed members: 404, nothing read", async () => {
    asStaff(h.world, "products");
    expect((await GET(request(STORE))).status).toBe(404);
    asStaff(h.world, "manager");
    expect((await GET(request(OTHER_STORE))).status).toBe(404);
    asStaff(h.world, "manager", STORE, "removed");
    expect((await GET(request(STORE))).status).toBe(404);
    expect(h.calls).toEqual([]);
  });
});
