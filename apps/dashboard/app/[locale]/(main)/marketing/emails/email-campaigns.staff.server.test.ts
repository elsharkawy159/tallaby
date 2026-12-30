import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STAFF, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Marketing › Email campaigns for staff of a shared store (F-09d): every store
 * action needs marketing.view and runs in the OWNER's account (sending
 * spends the owner's emails, the actor is recorded on new drafts). Buying
 * emails takes wallet money: owner only, for every staff role, manager too.
 * The campaigns lib is faked; each call must carry the owner and the checked store.
 */

let world: World = defaultWorld();
const lib = vi.hoisted(() => ({
  createCampaignDraft: vi.fn(async () => "c1"),
  deleteCampaignDraft: vi.fn(async () => true),
  saveCampaignDraft: vi.fn(async () => true),
  queueCampaign: vi.fn(async () => ({ ok: true, recipients: 3 })),
  cancelCampaign: vi.fn(async () => true),
  getEmailAllowance: vi.fn(async () => ({ live: true, plan: "free", monthly: 100, remaining: 100, purchased: 0, locked: false, pendingReview: false })),
  buyEmailPacks: vi.fn(async () => ({ success: true, emails: 1000 })),
  saveStoreWinback: vi.fn(async () => true),
  getStoreCampaign: vi.fn(),
  previewCampaignAudience: vi.fn(),
  claimCampaignTestSend: vi.fn(),
  releaseCampaignTestSend: vi.fn(),
}));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/lib/email-campaigns/server", () => lib);
vi.mock("@workspace/lib/email-campaigns/send", () => ({ renderCampaignPreview: vi.fn(), runEmailCampaignCron: vi.fn(), sendCampaignTestEmail: vi.fn() }));
vi.mock("@workspace/lib/billing/order-lock", () => ({ getOrderLock: async () => ({ activated: true }) }));
vi.mock("@workspace/db", () => ({ db: {}, and: vi.fn(), eq: vi.fn(), isNull: vi.fn(), stores: {} }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));

const { buyEmails, createCampaign, deleteCampaign, saveWinback, sendCampaign } = await import("./email-campaigns.server");

const CONTENT = { subject: "Hi", body: "Sale", ctaLabel: null, productIds: [], audience: "all", inactiveDays: null };

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

it("the owner creates, sends and buys as before", async () => {
  expect(await createCampaign({ storeId: STORE })).toEqual({ success: true, data: { id: "c1" } });
  expect(lib.createCampaignDraft).toHaveBeenCalledWith(OWNER, STORE, OWNER, "blank");
  expect(await sendCampaign({ storeId: STORE, campaignId: "c1", content: CONTENT })).toMatchObject({ success: true });
  expect(lib.queueCampaign).toHaveBeenCalledWith(OWNER, STORE, "c1", expect.anything());
  expect(await buyEmails({ packs: 1 })).toEqual({ success: true, data: { emails: 1000 } });
  expect(lib.buyEmailPacks).toHaveBeenCalledWith(OWNER, OWNER, 1);
});

describe("a manager of THIS store", () => {
  beforeEach(() => asStaff(world, "manager"));

  it("creates (actor recorded), sends, deletes and sets win-back in the owner's account", async () => {
    expect(await createCampaign({ storeId: STORE, templateId: "sale" })).toEqual({ success: true, data: { id: "c1" } });
    expect(lib.createCampaignDraft).toHaveBeenCalledWith(OWNER, STORE, STAFF, "sale");
    expect(await sendCampaign({ storeId: STORE, campaignId: "c1", content: CONTENT })).toMatchObject({ success: true });
    expect(lib.getEmailAllowance).toHaveBeenCalledWith(OWNER);
    expect(lib.queueCampaign).toHaveBeenCalledWith(OWNER, STORE, "c1", expect.anything());
    expect(await deleteCampaign({ storeId: STORE, campaignId: "c1" })).toEqual({ success: true, data: null });
    expect(lib.deleteCampaignDraft).toHaveBeenCalledWith(OWNER, STORE, "c1");
    expect(await saveWinback({ storeId: STORE, settings: { enabled: false } })).toMatchObject({ success: expect.any(Boolean) });
  });

  it("never buys emails (wallet money, owner only)", async () => {
    expect(await buyEmails({ packs: 1 })).toEqual({ success: false, error: "notFound" });
    expect(lib.buyEmailPacks).not.toHaveBeenCalled();
  });
});

it("refuses every other role, another store and a removed member", async () => {
  const cases: [string, string, string][] = [
    ["orders", STORE, "active"],
    ["products", STORE, "active"],
    ["website", STORE, "active"],
    ["manager", OWNER_STORE_2, "active"],
    ["manager", STORE, "removed"],
  ];
  for (const [role, store, status] of cases) {
    asStaff(world, role, store, status);
    expect(await createCampaign({ storeId: STORE })).toEqual({ success: false, error: "notFound" });
    expect(await sendCampaign({ storeId: STORE, campaignId: "c1", content: CONTENT })).toEqual({ success: false, error: "notFound" });
    expect(await buyEmails({ packs: 1 })).toEqual({ success: false, error: "notFound" });
  }
  expect(lib.createCampaignDraft).not.toHaveBeenCalled();
  expect(lib.queueCampaign).not.toHaveBeenCalled();
  expect(lib.buyEmailPacks).not.toHaveBeenCalled();
});
