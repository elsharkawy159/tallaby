import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The App Center state for staff (F-09d, T3/T11): the page checks
 * integrations.manage, and a manager never gets the owner's wallet balance or
 * plan; integration summaries carry no secret (only `credentialsSaved`).
 */

const STORE = "44444444-4444-4444-8444-444444444444";
const OWNER = "11111111-1111-4111-8111-111111111111";
const h = vi.hoisted(() => ({
  actorKind: "owner" as "owner" | "staff",
  wallet: vi.fn(async () => ({ currency: "EGP", balance: 12.5 })),
  seller: vi.fn(async () => ({ id: "owner", plan: "pro", planExpiresAt: null })),
  loadStorePageFor: vi.fn(),
  sheets: vi.fn(async (_seller: string, _store: string) => false),
}));

vi.mock("@/lib/stores/store-page.server", () => ({ loadStorePageFor: h.loadStorePageFor }));
vi.mock("@/lib/auth/require-seller.server", () => ({ loadSeller: h.seller }));
vi.mock("../../../wallet/store-wallet.server", () => ({ getStoreWalletBalance: h.wallet }));
vi.mock("@workspace/lib/billing", async (original) => ({ ...(await original<object>()), effectivePlanId: () => "pro" }));
vi.mock("@workspace/lib/billing/apps", () => ({ listStoreAppInstalls: vi.fn(async () => []) }));
vi.mock("@/lib/billing/billing-state.server", () => ({ loadBillingState: vi.fn(async () => ({ billingLive: true })) }));
vi.mock("@workspace/lib/integrations/server", () => ({
  canUseGoogleSheets: h.sheets,
  listStoreAppRequests: vi.fn(async () => []),
  listStoreIntegrations: vi.fn(async () => [
    { provider: "bosta", status: "connected", identifier: null, credentialsSaved: true, details: {}, lastError: null, lastSyncedAt: null, connectedAt: null, updatedAt: "" },
  ]),
}));
vi.mock("@workspace/lib/order-messages/server", () => ({
  getOrderEmailSwitches: vi.fn(async () => ({ enabled: true })),
  isOrderMessageApp: () => false,
  ORDER_EMAILS_APP: "customer_notifications",
  WHATSAPP_APP: "whatsapp",
}));
vi.mock("@workspace/lib/whatsapp/store/server", () => ({ getWhatsAppGlobalSettings: vi.fn(async () => ({ enabled: true })), isStoreWhatsAppOn: vi.fn(async () => true) }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: vi.fn(async (key: string) => key === "cart_reminders_email") }));
vi.mock("@/lib/integrations/google-oauth.server", () => ({ isGoogleSheetsConfigured: () => true }));

const { loadAppCenterPage } = await import("./app-center.data");

beforeEach(() => {
  vi.clearAllMocks();
  h.loadStorePageFor.mockImplementation(async () => ({
    actor: { userId: "u", kind: h.actorKind, role: h.actorKind === "staff" ? "manager" : null, permissions: [] },
    store: { id: STORE, sellerId: OWNER, status: "active" },
  }));
});

describe("loadAppCenterPage", () => {
  it("checks integrations.manage", async () => {
    h.actorKind = "owner";
    await loadAppCenterPage(STORE);
    expect(h.loadStorePageFor).toHaveBeenCalledWith(STORE, "integrations.manage");
  });

  it("the owner sees their wallet and plan, as before", async () => {
    h.actorKind = "owner";
    const { state, staff } = await loadAppCenterPage(STORE);
    expect(staff).toBe(false);
    expect(state.walletPiastres).toBe(1250);
    // F-158: each cart reminder app by its own Admin switch.
    expect(state.cartReminders).toEqual(["cart_reminders_email"]);
    expect(state.isPro).toBe(true);
  });

  it("checks Google Sheets against the owner's account, for staff too; a failed read shows no lock (F-204)", async () => {
    for (const kind of ["owner", "staff"] as const) {
      h.actorKind = kind;
      expect((await loadAppCenterPage(STORE)).state.googleSheetsLocked).toBe(true);
      expect(h.sheets).toHaveBeenLastCalledWith(OWNER, STORE);
    }
    h.sheets.mockRejectedValueOnce(new Error("down"));
    expect((await loadAppCenterPage(STORE)).state.googleSheetsLocked).toBe(false);
  });

  it("a manager gets no wallet balance or plan, and no secret", async () => {
    h.actorKind = "staff";
    const { state, staff } = await loadAppCenterPage(STORE);
    expect(staff).toBe(true);
    expect(state.walletPiastres).toBeNull();
    expect(state.isPro).toBe(false);
    expect(h.wallet).not.toHaveBeenCalled();
    expect(h.seller).not.toHaveBeenCalled();
    const secretish = /token|secret|apikey|api_key|password|credentials(?!Saved)/i;
    for (const s of state.summaries) for (const key of Object.keys(s)) expect(key).not.toMatch(secretish);
  });
});
