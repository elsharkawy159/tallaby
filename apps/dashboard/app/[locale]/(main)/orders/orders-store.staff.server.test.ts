import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OTHER_STORE, OWNER, OWNER_STORE_2, STAFF, STORE, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Store-scoped actions of Orders and Customers for staff (ROADMAP.md F-09d):
 * each asks for its literal permission, runs with the OWNER's account and the
 * store in the address, keeps the owner unchanged, and lets nobody else in.
 */
const h = vi.hoisted(() => ({ world: null as unknown as World, libCalls: [] as unknown[][] }));
const record =
  (name: string, value: unknown = true) =>
  async (...args: unknown[]) => {
    h.libCalls.push([name, ...args]);
    return value;
  };

vi.mock("@/lib/auth/require-seller.server", async () => (await import("@/lib/auth/staff-world.fixture")).staffWorldModule(() => h.world));
vi.mock("@workspace/lib/customers/server", () => ({
  getStoreCustomer: record("getStoreCustomer", null),
  listFilteredStoreCustomers: record("listFilteredStoreCustomers", []),
  listStoreCustomerNotes: record("listStoreCustomerNotes", new Map()),
  saveStoreCustomerNote: record("saveStoreCustomerNote", { saved: true, value: {} }),
}));
vi.mock("@workspace/lib/order-messages/server", () => ({ setCustomerMuted: record("setCustomerMuted", true) }));
vi.mock("@workspace/lib/audiences/server", () => ({ loadStoreAudience: record("loadStoreAudience", []) }));
vi.mock("@workspace/lib/checkout-leads/server", () => ({
  setStoreCheckoutLeadContacted: record("setStoreCheckoutLeadContacted", true),
  saveStoreLeadTemplate: record("saveStoreLeadTemplate", { success: true }),
}));
vi.mock("@workspace/lib/shipping/bosta-ship", () => ({
  previewBostaShipment: record("previewBostaShipment", { ok: true, data: {} }),
  shipOrderWithBosta: record("shipOrderWithBosta", { ok: true, trackingNumber: "T1" }),
}));
vi.mock("@workspace/lib/shipping/bosta-orders", () => ({
  cancelBostaShipment: record("cancelBostaShipment", { ok: true }),
  listBostaTimeline: record("listBostaTimeline", []),
}));
vi.mock("./digital/digital-delivery.query", () => ({
  getDigitalDeliveryView: record("getDigitalDeliveryView", { lines: [] }),
  confirmDigitalOrderPayment: record("confirmDigitalOrderPayment", { ok: true, view: {} }),
  createMissingDigitalLinks: record("createMissingDigitalLinks", { ok: true, view: {} }),
  buildDigitalWhatsAppLink: record("buildDigitalWhatsAppLink", { ok: true, url: "u" }),
  readDigitalLink: record("readDigitalLink", { ok: true, url: "u" }),
  issueNewDigitalLink: record("issueNewDigitalLink", { ok: true, view: {} }),
}));
vi.mock("@workspace/lib/stores/blocked-phones/server", () => ({
  blockStorePhone: record("blockStorePhone", { id: "b1" }),
  unblockStorePhone: record("unblockStorePhone", true),
}));
vi.mock("@workspace/db", () => ({ db: {}, and: () => null, eq: () => null, sql: () => null, stores: {} }));
vi.mock("@workspace/db/log", () => ({ logServerError: () => {} }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => true }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: () => {} }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (key: string) => `${ns}.${key}`,
  getLocale: async () => "en",
}));

const customers = await import("./customers/customers.server");
const { exportAudience } = await import("./customers/audience.server");
const missed = await import("./missed/missed-orders.server");
const bosta = await import("./bosta-ship.server");
const digital = await import("./digital/digital-delivery.server");
const protection = await import("../stores/[storeId]/settings/protection/protection.server");

const ORDER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

/** Each action, the permission it must ask for, and whether the call succeeded. */
const ACTIONS: { name: string; permission: string; run: (storeId: string) => Promise<boolean> }[] = [
  { name: "exportFilteredCustomers", permission: "customers.view", run: async (s) => (await customers.exportFilteredCustomers({ storeId: s, filters: {} })).success },
  { name: "setCustomerMessages", permission: "customers.manage", run: async (s) => (await customers.setCustomerMessages({ storeId: s, key: "p:01000000000", on: false })).success },
  { name: "exportAudience", permission: "customers.view", run: async (s) => (await exportAudience({ storeId: s, segment: "all", format: "meta" })).success || h.libCalls.some((c) => c[0] === "loadStoreAudience") },
  { name: "setLeadContacted", permission: "orders.manage", run: async (s) => (await missed.setLeadContacted({ storeId: s, leadId: "l1", contacted: true })).success },
  { name: "saveLeadTemplate", permission: "orders.manage", run: async (s) => (await missed.saveLeadTemplate({ storeId: s, template: "hi" })).success },
  { name: "previewShipWithBosta", permission: "orders.view", run: async (s) => (await bosta.previewShipWithBosta(s, ORDER)).success },
  { name: "shipWithBosta", permission: "orders.manage", run: async (s) => (await bosta.shipWithBosta(s, ORDER)).success },
  { name: "cancelShipmentWithBosta", permission: "orders.manage", run: async (s) => (await bosta.cancelShipmentWithBosta(s, ORDER)).success },
  { name: "loadDigitalDelivery", permission: "orders.view", run: async (s) => (await digital.loadDigitalDelivery({ storeId: s, orderId: ORDER })) !== null },
  { name: "createDigitalLinks", permission: "orders.manage", run: async (s) => (await digital.createDigitalLinks({ storeId: s, orderId: ORDER })).success },
  { name: "blockCustomerPhone", permission: "customers.manage", run: async (s) => (await protection.blockCustomerPhone(s, { phone: "01012345678" })).success },
];

beforeEach(() => {
  h.world = defaultWorld();
  h.libCalls = [];
});

describe.each(ACTIONS)("$name", ({ permission, run }) => {
  it("owner: allowed with the owner's own account", async () => {
    expect(await run(STORE)).toBe(true);
    expect(h.libCalls.length).toBeGreaterThan(0);
  });

  it(`orders staff of this store: allowed, asks for ${permission}, the owner's account and this store`, async () => {
    asStaff(h.world, "orders");
    expect(await run(STORE)).toBe(true);
    expect(h.world.calls.at(-1)).toMatchObject({ target: STORE, permission });
    // Always this store, and the owner's account where the lib takes one; the staff id only ever appears as the actor.
    for (const call of h.libCalls) expect(JSON.stringify(call)).toContain(STORE);
    for (const call of h.libCalls) expect(call[1]).not.toBe(STAFF);
    for (const call of h.libCalls) if (typeof call[1] === "string" && call[1] !== STORE) expect(call[1]).toBe(OWNER);
  });

  it("products and website staff: refused, nothing read or written", async () => {
    for (const role of ["products", "website"]) {
      asStaff(h.world, role);
      expect(await run(STORE)).toBe(false);
    }
    expect(h.libCalls).toEqual([]);
  });

  it("staff of another store and removed members: refused", async () => {
    asStaff(h.world, "manager", OWNER_STORE_2);
    expect(await run(STORE)).toBe(false);
    asStaff(h.world, "manager", STORE, "removed");
    expect(await run(STORE)).toBe(false);
    asStaff(h.world, "manager", STORE);
    expect(await run(OTHER_STORE)).toBe(false);
    expect(h.libCalls).toEqual([]);
  });
});

describe("confirmDigitalPayment (money: orders.refund)", () => {
  it("refused for the orders role, allowed for a manager and the owner", async () => {
    asStaff(h.world, "orders");
    expect(await digital.confirmDigitalPayment({ storeId: STORE, orderId: ORDER })).toEqual({ success: false, error: "orders.digital.errors.forbidden" });
    expect(h.libCalls).toEqual([]);
    asStaff(h.world, "manager");
    expect((await digital.confirmDigitalPayment({ storeId: STORE, orderId: ORDER })).success).toBe(true);
    expect(h.libCalls[0]).toEqual(["confirmDigitalOrderPayment", OWNER, STORE, ORDER, STAFF]);
  });
});
