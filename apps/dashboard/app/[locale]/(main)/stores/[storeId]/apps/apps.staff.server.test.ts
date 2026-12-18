import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OTHER_STORE, OWNER, OWNER_STORE_2, STAFF, STORE, type World } from "@/lib/auth/staff-world.fixture";

/**
 * The App Center for staff (ROADMAP.md F-09d, integrations.manage): a manager
 * of a shared store connects and sets up the free apps, in the OWNER's account
 * with the actor recorded; payment gateways, Developer API, AI assistants and
 * every app that can charge the wallet stay with the owner. The orders,
 * products and website roles, another store and a removed member get nothing.
 */

let world: World = defaultWorld();
const KEY = "bosta-secret-key-123";
const summary = { provider: "bosta", status: "connected", identifier: null, credentialsSaved: true, details: {}, lastError: null, lastSyncedAt: null, connectedAt: null, updatedAt: "" };
const lib = vi.hoisted(() => ({
  connectIdentifierIntegration: vi.fn(async () => ({ success: true, data: { provider: "meta_pixel" } })),
  disconnectStoreIntegration: vi.fn(async () => ({ success: true })),
  disconnectGoogleSheets: vi.fn(async () => ({ success: true })),
  requestStoreApp: vi.fn(async () => ({ success: true })),
  installStoreApp: vi.fn(async () => ({ success: true })),
  uninstallStoreApp: vi.fn(async () => ({ success: true, endsAt: null })),
  setStoreWhatsAppEnabled: vi.fn(async () => ({ success: true })),
  setOrderEmailsInstalled: vi.fn(async () => undefined),
  saveBostaKey: vi.fn(),
  saveBostaSettings: vi.fn(),
  testStoreBosta: vi.fn(),
  listStoreBostaPickupLocations: vi.fn(async () => ({ success: true, data: [] })),
  setSizeChartTargets: vi.fn(async () => ({ success: true, data: { moved: 0 } })),
  createStoreSpreadsheet: vi.fn(async () => ({ success: true, data: { spreadsheetId: "s" } })),
  exportStoreOrdersToSheet: vi.fn(async () => ({ success: true, data: { rows: 1 } })),
  connectShopify: vi.fn(async () => ({ success: true, data: {} })),
  createApiKey: vi.fn(async () => ({ success: true, data: {} })),
  revokeAgentGrant: vi.fn(async () => true),
}));

vi.mock("@/lib/auth/require-seller.server", async () => (await import("@/lib/auth/staff-world.fixture")).staffWorldModule(() => world));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateStoreIntegrations: vi.fn(), invalidateStoreSizeCharts: vi.fn() }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
const switches = vi.hoisted(() => ({ catalogSplit: false }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: vi.fn(async () => switches.catalogSplit) }));
vi.mock("@workspace/lib/stores/scope/server", () => ({ productInStore: vi.fn(() => ({})), storeHasProduct: vi.fn(), taxonomyItemsInStore: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: vi.fn(async () => "en"), getTranslations: vi.fn(async () => (key: string) => key) }));
vi.mock("@workspace/lib/billing/apps", () => ({ installStoreApp: lib.installStoreApp, uninstallStoreApp: lib.uninstallStoreApp }));
vi.mock("@workspace/lib/whatsapp/store/server", () => ({ setStoreWhatsAppEnabled: lib.setStoreWhatsAppEnabled }));
vi.mock("@workspace/lib/order-messages/server", () => ({
  ORDER_EMAILS_APP: "customer_notifications",
  WHATSAPP_APP: "whatsapp",
  setOrderEmailsInstalled: lib.setOrderEmailsInstalled,
}));
vi.mock("@workspace/lib/integrations", () => ({ readGoogleClientEnv: () => ({ clientId: "c", clientSecret: "s" }), SHEET_COLUMNS: [] }));
vi.mock("@workspace/lib/integrations/server", () => ({
  connectIdentifierIntegration: lib.connectIdentifierIntegration,
  disconnectStoreIntegration: lib.disconnectStoreIntegration,
  disconnectGoogleSheets: lib.disconnectGoogleSheets,
  requestStoreApp: lib.requestStoreApp,
  saveBostaKey: lib.saveBostaKey,
  saveBostaSettings: lib.saveBostaSettings,
  testStoreBosta: lib.testStoreBosta,
  listStoreBostaPickupLocations: lib.listStoreBostaPickupLocations,
  createStoreSpreadsheet: lib.createStoreSpreadsheet,
  exportStoreOrdersToSheet: lib.exportStoreOrdersToSheet,
  connectShopify: lib.connectShopify,
  importShopifyChunk: vi.fn(),
  previewShopifyImport: vi.fn(),
}));
vi.mock("@workspace/lib/size-charts/server", () => ({
  SIZE_CHART_APP: "size_chart",
  createStoreSizeChart: vi.fn(),
  deleteStoreSizeChart: vi.fn(),
  updateStoreSizeChart: vi.fn(),
  setSizeChartTargets: lib.setSizeChartTargets,
}));
vi.mock("@workspace/tiptap", () => ({ isRichTextEmpty: vi.fn(), sanitizeRichTextHtml: vi.fn() }));
vi.mock("@/lib/images/shrink-photo.server", () => ({ shrinkStoredPhoto: vi.fn() }));
vi.mock("@workspace/db/supabase/service", () => ({ getServiceClient: vi.fn() }));
vi.mock("@workspace/lib/agents/server", () => ({ createApiKey: lib.createApiKey, revokeApiKey: vi.fn(), revokeAgentGrant: lib.revokeAgentGrant }));
vi.mock("@workspace/lib/webhooks/server", () => ({
  createWebhook: vi.fn(),
  deleteWebhook: vi.fn(),
  listWebhookDeliveries: vi.fn(),
  resendWebhookDelivery: vi.fn(),
  setWebhookEnabled: vi.fn(),
  testWebhook: vi.fn(),
}));

const { connectStoreApp, disconnectStoreApp, installApp, uninstallApp, requestApp } = await import("./apps.server");
const { verifyBostaKey } = await import("./_settings/bosta/bosta.server");
const { saveSizeChartTargets } = await import("./_settings/size-chart/size-chart.server");
const { createGoogleSheet, exportOrdersToGoogleSheet } = await import("./google-sheets.server");
const { connectShopifyStore } = await import("./shopify-import.server");
const { createStoreApiKey } = await import("./_settings/developer-api/developer-api.server");
const { disconnectAssistant } = await import("./_settings/ai-assistants/connections.server");

const NOT_FOUND = { success: false, error: "notFound" };
const REFUSED: [role: string, store: string, status?: string][] = [
  ["orders", STORE],
  ["products", STORE],
  ["website", STORE],
  ["manager", OWNER_STORE_2],
  ["manager", STORE, "removed"],
];

beforeEach(() => {
  world = defaultWorld();
  switches.catalogSplit = false;
  vi.clearAllMocks();
  lib.saveBostaKey.mockResolvedValue({ success: true, data: { summary, settings: {} } });
});

describe("connect and disconnect", () => {
  it("the owner, as before", async () => {
    expect((await connectStoreApp(STORE, "meta_pixel", "123")).success).toBe(true);
    expect(lib.connectIdentifierIntegration).toHaveBeenCalledWith(OWNER, OWNER, STORE, "meta_pixel", "123");
    expect(await disconnectStoreApp(STORE, "paymob")).toEqual({ success: true, data: null });
    expect(lib.disconnectStoreIntegration).toHaveBeenCalledWith(OWNER, STORE, "paymob");
  });

  it("a manager of this store, in the owner's account with the actor recorded", async () => {
    asStaff(world, "manager");
    expect((await connectStoreApp(STORE, "meta_pixel", "123")).success).toBe(true);
    expect(lib.connectIdentifierIntegration).toHaveBeenCalledWith(OWNER, STAFF, STORE, "meta_pixel", "123");
    expect(await disconnectStoreApp(STORE, "bosta")).toEqual({ success: true, data: null });
    expect(lib.disconnectStoreIntegration).toHaveBeenCalledWith(OWNER, STORE, "bosta");
  });

  it("never lets staff touch a payment gateway or an unknown provider", async () => {
    asStaff(world, "manager");
    for (const provider of ["paymob", "kashier", "tallaby_pay", "easykash", "nope"]) {
      expect(await disconnectStoreApp(STORE, provider)).toEqual(NOT_FOUND);
    }
    expect(lib.disconnectStoreIntegration).not.toHaveBeenCalled();
  });

  it("refuses the other roles, another store and a removed member", async () => {
    for (const [role, store, status] of REFUSED) {
      asStaff(world, role, store, status);
      expect(await connectStoreApp(STORE, "meta_pixel", "123")).toEqual(NOT_FOUND);
      expect(await disconnectStoreApp(STORE, "bosta")).toEqual(NOT_FOUND);
    }
    asStaff(world, "manager");
    expect(await connectStoreApp(OTHER_STORE, "meta_pixel", "123")).toEqual(NOT_FOUND);
    expect(lib.connectIdentifierIntegration).not.toHaveBeenCalled();
    expect(lib.disconnectStoreIntegration).not.toHaveBeenCalled();
  });
});

describe("install and remove", () => {
  it("a manager installs and removes a free app", async () => {
    asStaff(world, "manager");
    expect(await installApp(STORE, "size_chart")).toEqual({ success: true, data: null });
    expect(lib.installStoreApp).toHaveBeenCalledWith({ sellerId: OWNER, storeId: STORE, appKey: "size_chart", actorId: STAFF });
    expect((await uninstallApp(STORE, "size_chart")).success).toBe(true);
    expect((await requestApp(STORE, "size_chart")).success).toBe(true);
  });

  it("keeps paid apps, paid packs and owner-only apps with the owner", async () => {
    asStaff(world, "manager");
    for (const app of ["remove_branding", "whatsapp", "customer_notifications", "developer_api", "ai_assistants", "tallaby_pay", "paymob", "custom_domain"]) {
      expect(await installApp(STORE, app)).toEqual(NOT_FOUND);
      expect(await uninstallApp(STORE, app)).toEqual(NOT_FOUND);
      expect(await requestApp(STORE, app)).toEqual(NOT_FOUND);
    }
    expect(lib.installStoreApp).not.toHaveBeenCalled();
    expect(lib.uninstallStoreApp).not.toHaveBeenCalled();
    expect(lib.setStoreWhatsAppEnabled).not.toHaveBeenCalled();
    expect(lib.setOrderEmailsInstalled).not.toHaveBeenCalled();
    expect(lib.requestStoreApp).not.toHaveBeenCalled();
  });

  it("the owner still installs any app", async () => {
    expect(await installApp(STORE, "remove_branding")).toEqual({ success: true, data: null });
    expect(lib.installStoreApp).toHaveBeenCalledWith({ sellerId: OWNER, storeId: STORE, appKey: "remove_branding", actorId: OWNER });
  });

  it("refuses the other roles", async () => {
    for (const [role, store, status] of REFUSED) {
      asStaff(world, role, store, status);
      expect(await installApp(STORE, "size_chart")).toEqual(NOT_FOUND);
    }
    expect(lib.installStoreApp).not.toHaveBeenCalled();
  });
});

describe("app settings", () => {
  it("Bosta: a manager saves the key in the owner's account, and the key never comes back", async () => {
    asStaff(world, "manager");
    const result = await verifyBostaKey(STORE, KEY);
    expect(result.success).toBe(true);
    expect(lib.saveBostaKey).toHaveBeenCalledWith(OWNER, STAFF, STORE, KEY);
    expect(JSON.stringify(result)).not.toContain(KEY);
  });

  it("size chart targets: a manager, with the owner's account; the products role is refused", async () => {
    asStaff(world, "manager");
    // Before the catalog split the products are the owner's whole account: staff get none of them (fail closed).
    expect(await saveSizeChartTargets(STORE, "chart", { productIds: [], categoryIds: [] })).toEqual(NOT_FOUND);
    expect(lib.setSizeChartTargets).not.toHaveBeenCalled();
    switches.catalogSplit = true;
    expect((await saveSizeChartTargets(STORE, "chart", { productIds: [], categoryIds: [] })).success).toBe(true);
    expect(lib.setSizeChartTargets).toHaveBeenCalledWith({ sellerId: OWNER, storeId: STORE, catalogSplit: true }, "chart", expect.anything());
    lib.setSizeChartTargets.mockClear();
    for (const [role, store, status] of REFUSED) {
      asStaff(world, role, store, status);
      expect(await saveSizeChartTargets(STORE, "chart", { productIds: [], categoryIds: [] })).toEqual(NOT_FOUND);
    }
    expect(lib.setSizeChartTargets).not.toHaveBeenCalled();
  });

  it("Google Sheets: a manager creates and exports in the owner's account; other roles get nothing", async () => {
    asStaff(world, "manager");
    expect((await createGoogleSheet(STORE)).success).toBe(true);
    expect(lib.createStoreSpreadsheet).toHaveBeenCalledWith(OWNER, STORE, expect.anything(), expect.anything());
    expect((await exportOrdersToGoogleSheet(STORE)).success).toBe(true);
    expect(lib.exportStoreOrdersToSheet).toHaveBeenCalledWith(OWNER, STORE, expect.anything());
    expect(world.calls).toContainEqual(expect.objectContaining({ fn: "resolveSharedStore", permission: "integrations.manage" }));
    vi.clearAllMocks();
    for (const [role, store, status] of REFUSED) {
      asStaff(world, role, store, status);
      expect(await createGoogleSheet(STORE)).toEqual(NOT_FOUND);
      expect(await exportOrdersToGoogleSheet(STORE)).toEqual(NOT_FOUND);
    }
    expect(lib.createStoreSpreadsheet).not.toHaveBeenCalled();
    expect(lib.exportStoreOrdersToSheet).not.toHaveBeenCalled();
  });

  it("Shopify import: a manager connects in the owner's account; other roles get nothing", async () => {
    asStaff(world, "manager");
    expect((await connectShopifyStore(STORE, { shopDomain: "x.myshopify.com", accessToken: "t" })).success).toBe(true);
    expect(lib.connectShopify).toHaveBeenCalledWith(OWNER, STAFF, STORE, expect.anything(), expect.anything());
    lib.connectShopify.mockClear();
    for (const [role, store, status] of REFUSED) {
      asStaff(world, role, store, status);
      expect(await connectShopifyStore(STORE, { shopDomain: "x.myshopify.com", accessToken: "t" })).toEqual(NOT_FOUND);
    }
    expect(lib.connectShopify).not.toHaveBeenCalled();
  });
});

describe("owner-only apps", () => {
  it("Developer API refuses every staff role, the manager too", async () => {
    for (const role of ["manager", "orders", "products", "website"]) {
      asStaff(world, role);
      expect(await createStoreApiKey(STORE, { name: "k", scopes: ["orders:read"] })).toMatchObject({ success: false });
    }
    expect(lib.createApiKey).not.toHaveBeenCalled();
  });

  it("AI assistants: staff with no account of their own can't revoke the owner's connections", async () => {
    asStaff(world, "manager");
    expect(await disconnectAssistant("99999999-9999-4999-8999-999999999999")).toEqual(NOT_FOUND);
    expect(lib.revokeAgentGrant).not.toHaveBeenCalled();
  });
});
