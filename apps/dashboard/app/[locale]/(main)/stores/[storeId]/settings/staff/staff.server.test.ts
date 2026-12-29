import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireStore: vi.fn(),
  loadSeller: vi.fn(),
  addStoreStaff: vi.fn(),
  updateStoreStaffAccess: vi.fn(),
  removeStoreStaff: vi.fn(),
  sendStoreStaffAddedEmail: vi.fn(),
  check: vi.fn(),
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

vi.mock("@/lib/auth/require-seller.server", () => ({
  requireStore: mocks.requireStore,
  loadSeller: mocks.loadSeller,
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));
vi.mock("@workspace/lib/staff/server", () => ({
  addStoreStaff: mocks.addStoreStaff,
  updateStoreStaffAccess: mocks.updateStoreStaffAccess,
  removeStoreStaff: mocks.removeStoreStaff,
}));
vi.mock("@workspace/lib/orders", () => ({ sendStoreStaffAddedEmail: mocks.sendStoreStaffAddedEmail }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: mocks.check }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));

const actions = await import("./staff.server");

const OWNER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const STAFF_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_SELLER = "44444444-4444-4444-8444-444444444444";

const member = { id: STAFF_ID, storeId: STORE, email: "a@b.co", role: "orders", switches: ["orders.view"], custom: true, status: "pending", userId: null, name: null, createdAt: "", linkedAt: null };

const CALLS: [string, () => Promise<unknown>][] = [
  ["add", () => actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" })],
  ["changeRole", () => actions.changeStaffAccessAction(STORE, { staffId: STAFF_ID, role: "website" })],
  ["remove", () => actions.removeStaffMemberAction(STORE, { staffId: STAFF_ID })],
];
const services = () => [mocks.addStoreStaff, mocks.updateStoreStaffAccess, mocks.removeStoreStaff, mocks.sendStoreStaffAddedEmail];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireStore.mockResolvedValue({ seller: { userId: OWNER, sellerId: OWNER }, store: { id: STORE, sellerId: OWNER } });
  mocks.loadSeller.mockResolvedValue({ id: OWNER, plan: "free", planExpiresAt: null, planGraceUntil: null });
  mocks.check.mockReturnValue(true);
  mocks.addStoreStaff.mockResolvedValue({ ok: true, member, notify: true });
  mocks.updateStoreStaffAccess.mockResolvedValue({ ok: true, changed: true });
  mocks.removeStoreStaff.mockResolvedValue({ ok: true });
  mocks.sendStoreStaffAddedEmail.mockResolvedValue({ success: true });
});

describe("every Staff action is owner only", () => {
  it("add checks the store with requireStore for a write; role change and removal with requireStore (owner, any status)", async () => {
    await CALLS[0]![1]();
    expect(mocks.requireStore).toHaveBeenLastCalledWith(STORE, { forWrite: true });
    await CALLS[1]![1]();
    expect(mocks.requireStore).toHaveBeenLastCalledWith(STORE);
    await CALLS[2]![1]();
    expect(mocks.requireStore).toHaveBeenLastCalledWith(STORE);
  });

  it("lets the owner change a role and remove a member in an archived or suspended store, but not add one", async () => {
    // requireStore refuses only writes on a store that isn't active (checkStoreAccess).
    mocks.requireStore.mockImplementation(async (_storeId: string, options?: { forWrite?: boolean }) => {
      if (options?.forWrite) throw new FakeAccessError("store_read_only");
      return { seller: { userId: OWNER, sellerId: OWNER }, store: { id: STORE, sellerId: OWNER, status: "archived" } };
    });
    expect(await actions.removeStaffMemberAction(STORE, { staffId: STAFF_ID })).toEqual({ success: true });
    expect(mocks.removeStoreStaff).toHaveBeenCalledWith({ ownerSellerId: OWNER, actorUserId: OWNER, storeId: STORE, staffId: STAFF_ID });
    expect(await actions.changeStaffAccessAction(STORE, { staffId: STAFF_ID, role: "website" })).toEqual({ success: true, changed: true });
    expect(await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" })).toEqual({ success: false, error: "readOnly" });
    expect(mocks.addStoreStaff).not.toHaveBeenCalled();
  });

  it.each(CALLS)("%s refuses a staff member of this store, or the owner of another store (not found), and touches nothing", async (_name, call) => {
    // requireStore accepts only the session seller's OWN store: for anyone else it is not_found.
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("not_found"));
    expect(await call()).toEqual({ success: false, error: "notFound" });
    for (const service of services()) expect(service).not.toHaveBeenCalled();
  });

  it.each(CALLS)("%s refuses a user with no seller account", async (_name, call) => {
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("no_seller"));
    expect(await call()).toEqual({ success: false, error: "notFound" });
    for (const service of services()) expect(service).not.toHaveBeenCalled();
  });

  it.each(CALLS)("%s refuses an archived store as read-only", async (_name, call) => {
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("store_read_only"));
    expect(await call()).toEqual({ success: false, error: "readOnly" });
  });

  it.each(CALLS)("%s says unavailable while 0212 isn't applied", async (_name, call) => {
    for (const service of [mocks.addStoreStaff, mocks.updateStoreStaffAccess, mocks.removeStoreStaff]) {
      service.mockRejectedValueOnce(Object.assign(new Error("relation does not exist"), { code: "42P01" }));
    }
    expect(await call()).toEqual({ success: false, error: "unavailable" });
  });

  it.each(CALLS)("%s is rate limited per owner", async (_name, call) => {
    mocks.check.mockReturnValueOnce(false);
    expect(await call()).toEqual({ success: false, error: "rateLimited" });
    expect(mocks.check).toHaveBeenCalledWith(`store-staff:${OWNER}`);
  });
});

describe("never trusts a client seller id", () => {
  it("add uses the session's account and actor, ignoring ids in the payload", async () => {
    expect(await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders", sellerId: OTHER_SELLER })).toEqual({
      success: false,
      error: "invalidEmail",
    });
    expect(mocks.addStoreStaff).not.toHaveBeenCalled();

    await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" });
    expect(mocks.addStoreStaff).toHaveBeenCalledWith({
      ownerSellerId: OWNER,
      actorUserId: OWNER,
      storeId: STORE,
      email: "a@b.co",
      role: "orders",
      switches: undefined,
      plan: "free",
    });
  });

  it("role change and removal use the session's account and the checked store", async () => {
    await actions.changeStaffAccessAction(STORE, { staffId: STAFF_ID, role: "website" });
    expect(mocks.updateStoreStaffAccess).toHaveBeenCalledWith({ ownerSellerId: OWNER, actorUserId: OWNER, storeId: STORE, staffId: STAFF_ID, role: "website" });
    await actions.removeStaffMemberAction(STORE, { staffId: STAFF_ID });
    expect(mocks.removeStoreStaff).toHaveBeenCalledWith({ ownerSellerId: OWNER, actorUserId: OWNER, storeId: STORE, staffId: STAFF_ID });
  });

  it("passes a person's own switches on, for a new and a current member (F-196)", async () => {
    const switches = ["orders.view", "reports.view"];
    await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders", switches });
    expect(mocks.addStoreStaff).toHaveBeenCalledWith(expect.objectContaining({ role: "orders", switches }));
    await actions.changeStaffAccessAction(STORE, { staffId: STAFF_ID, role: "orders", switches });
    expect(mocks.updateStoreStaffAccess).toHaveBeenCalledWith({ ownerSellerId: OWNER, actorUserId: OWNER, storeId: STORE, staffId: STAFF_ID, role: "orders", switches });
  });

  it("refuses a bad staff id or role before any write", async () => {
    expect(await actions.changeStaffAccessAction(STORE, { staffId: "x", role: "website" })).toEqual({ success: false, error: "invalidRole" });
    expect(await actions.changeStaffAccessAction(STORE, { staffId: STAFF_ID, role: "owner" })).toEqual({ success: false, error: "invalidRole" });
    expect(await actions.removeStaffMemberAction(STORE, { staffId: STAFF_ID, sellerId: OTHER_SELLER })).toEqual({ success: false, error: "notFound" });
    expect(mocks.updateStoreStaffAccess).not.toHaveBeenCalled();
    expect(mocks.removeStoreStaff).not.toHaveBeenCalled();
  });
});

describe("add", () => {
  it("uses Pro's seats only while Pro is active", async () => {
    mocks.loadSeller.mockResolvedValue({ id: OWNER, plan: "pro", planExpiresAt: "2000-01-01T00:00:00Z", planGraceUntil: null });
    await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" });
    expect(mocks.addStoreStaff).toHaveBeenLastCalledWith(expect.objectContaining({ plan: "free" }));
    mocks.loadSeller.mockResolvedValue({ id: OWNER, plan: "pro", planExpiresAt: null, planGraceUntil: null });
    await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" });
    expect(mocks.addStoreStaff).toHaveBeenLastCalledWith(expect.objectContaining({ plan: "pro" }));
  });

  it("maps service errors to messages", async () => {
    mocks.addStoreStaff.mockResolvedValueOnce({ ok: false, code: "seat_limit" });
    expect(await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" })).toEqual({ success: false, error: "seatLimit" });
    mocks.addStoreStaff.mockResolvedValueOnce({ ok: false, code: "own_email" });
    expect(await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" })).toEqual({ success: false, error: "ownEmail" });
  });

  it("sends the member email for the new row, and a failed email never fails the add", async () => {
    mocks.sendStoreStaffAddedEmail.mockRejectedValueOnce(new Error("down"));
    const result = await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" });
    expect(result).toEqual({ success: true, member: { id: STAFF_ID, email: "a@b.co", name: null, role: "orders", switches: ["orders.view"], custom: true, status: "pending" } });
    expect(mocks.sendStoreStaffAddedEmail).toHaveBeenCalledWith({ staffId: STAFF_ID, locale: "ar" });
  });

  it("refuses an add past the owner's daily limit (rate_limited) with its own message", async () => {
    mocks.addStoreStaff.mockResolvedValueOnce({ ok: false, code: "rate_limited" });
    expect(await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" })).toEqual({ success: false, error: "dailyLimit" });
    expect(mocks.sendStoreStaffAddedEmail).not.toHaveBeenCalled();
  });

  it("adds the row but sends no second email when the same email was added to this store in the last 24 hours", async () => {
    mocks.addStoreStaff.mockResolvedValueOnce({ ok: true, member, notify: false });
    const result = await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" });
    expect(result).toMatchObject({ success: true, member: { id: STAFF_ID } });
    expect(mocks.sendStoreStaffAddedEmail).not.toHaveBeenCalled();
  });

  it("sends no email when the add fails", async () => {
    mocks.addStoreStaff.mockResolvedValueOnce({ ok: false, code: "already_member" });
    await actions.addStaffMemberAction(STORE, { email: "a@b.co", role: "orders" });
    expect(mocks.sendStoreStaffAddedEmail).not.toHaveBeenCalled();
  });
});
