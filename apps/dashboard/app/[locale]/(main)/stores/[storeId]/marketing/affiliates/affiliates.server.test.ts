import { beforeEach, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OTHER_STORE, OWNER, STAFF, staffWorldModule, STORE, type World } from "@/lib/auth/staff-world.fixture";

/** Marketing › Affiliates actions (0237): the store, permission, plan and currency are the server's. */
let world: World = defaultWorld();
let plan = "basic";
const affiliates = vi.hoisted(() => ({
  addStoreAffiliate: vi.fn(async () => null as string | null),
  updateStoreAffiliate: vi.fn(async () => null),
  deleteStoreAffiliate: vi.fn(async () => null),
  markAffiliatePaid: vi.fn(async () => null),
  undoAffiliatePayout: vi.fn(async () => true),
  getStoreAffiliateActivity: vi.fn(async () => ({ orders: [], payouts: [] })),
}));

vi.mock("@/lib/auth/require-seller.server", () => ({
  ...staffWorldModule(() => world),
  loadSeller: async () => ({ plan, planExpiresAt: new Date(Date.now() + 86_400_000).toISOString(), planGraceUntil: null }),
}));
vi.mock("@workspace/lib/store-affiliates/server", () => affiliates);
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => true }) }));
vi.mock("@/lib/stores/account-money.server", () => ({ loadStoreMoney: async () => ({ [STORE]: { currency: "SAR" } }) }));

const actions = await import("./affiliates.server");

const ID = "99999999-9999-4999-8999-999999999999";
const REF = { sellerId: OWNER, storeId: STORE };
const input = { name: "Sara", email: "Sara@Example.com", phone: "", commissionType: "percent", commissionValue: 10, cookieDays: 30, active: true };
const saved = { ...input, email: "sara@example.com", phone: null };

beforeEach(() => {
  world = defaultWorld();
  plan = "basic";
  vi.clearAllMocks();
});

it("saves in the store and currency of the server, whatever the client adds", async () => {
  expect(await actions.saveAffiliateAction(STORE, null, { ...input, currency: "USD", sellerId: "x", code: "mine" })).toEqual({ success: true });
  expect(affiliates.addStoreAffiliate).toHaveBeenCalledWith(REF, saved, "SAR");
  expect(await actions.saveAffiliateAction(STORE, ID, input)).toEqual({ success: true });
  expect(affiliates.updateStoreAffiliate).toHaveBeenCalledWith(REF, ID, saved, "SAR");
});

it("adds only on a paid plan; the ones added before can still be paid", async () => {
  plan = "free";
  expect(await actions.saveAffiliateAction(STORE, null, input)).toEqual({ success: false, error: "needsPlan" });
  expect(affiliates.addStoreAffiliate).not.toHaveBeenCalled();
  expect(await actions.markAffiliatePaidAction(STORE, ID, "SAR", 500)).toEqual({ success: true });
  expect(affiliates.markAffiliatePaid).toHaveBeenCalledWith(REF, ID, { currency: "SAR", piastres: 500, actorUserId: OWNER });
});

it("answers with the field that is wrong, and with what the save found", async () => {
  expect(await actions.saveAffiliateAction(STORE, null, { ...input, commissionValue: 200 })).toEqual({ success: false, error: "commission" });
  expect(await actions.saveAffiliateAction(STORE, null, null)).toMatchObject({ success: false });
  affiliates.addStoreAffiliate.mockResolvedValueOnce("emailTaken");
  expect(await actions.saveAffiliateAction(STORE, null, input)).toEqual({ success: false, error: "emailTaken" });
});

it("is not found for another seller's store or a bad id", async () => {
  expect(await actions.saveAffiliateAction(OTHER_STORE, null, input)).toEqual({ success: false, error: "notFound" });
  expect(await actions.loadAffiliateActivityAction(OTHER_STORE, ID)).toEqual({ success: false, error: "notFound" });
  expect(await actions.deleteAffiliateAction(STORE, "1 OR 1=1")).toEqual({ success: false, error: "notFound" });
  expect(await actions.undoAffiliatePayoutAction(STORE, ID, "nope")).toEqual({ success: false, error: "notFound" });
  for (const fn of Object.values(affiliates)) expect(fn).not.toHaveBeenCalled();
});

it("follows each team member's switches", async () => {
  asStaff(world, "orders");
  expect(await actions.loadAffiliateActivityAction(STORE, ID)).toEqual({ success: false, error: "notFound" });
  expect(await actions.markAffiliatePaidAction(STORE, ID, "SAR", 500)).toEqual({ success: false, error: "notFound" });
  expect(affiliates.markAffiliatePaid).not.toHaveBeenCalled();
  world = defaultWorld();
  asStaff(world, "manager");
  expect(await actions.markAffiliatePaidAction(STORE, ID, "SAR", 500)).toEqual({ success: true });
  expect(affiliates.markAffiliatePaid).toHaveBeenCalledWith(REF, ID, { currency: "SAR", piastres: 500, actorUserId: STAFF });
});
