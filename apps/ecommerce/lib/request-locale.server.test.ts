import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Store languages (F-144a): on a `/fr` page `getLocale()` is "fr", but what is
 * written to ar/en columns, emails, WhatsApp and payment pages stays Arabic or English.
 */
const mocks = vi.hoisted(() => ({
  locale: "fr",
  subscribeToStockAlert: vi.fn(),
  createStoreGatewayCheckout: vi.fn(),
  saveCheckoutAddressRow: vi.fn(),
  parseCheckoutAddress: vi.fn(),
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => mocks.locale }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@workspace/lib/stock-alerts/server", () => ({ subscribeToStockAlert: mocks.subscribeToStockAlert }));
vi.mock("@/lib/storefront.server", () => ({
  getCartScope: async () => ({ storeId: "store-a", sellerId: "seller-a" }),
  isRequestStoreOffline: async () => false,
  getRequestSiteUrl: async () => "https://shop.example",
}));
vi.mock("@workspace/db", () => ({ db: {}, orders: {}, and: () => null, eq: () => null }));
vi.mock("@workspace/lib/payments", () => ({ getPaymentProvider: () => "kashier" }));
vi.mock("@workspace/lib/payments/store-gateways", () => ({ readOrderGateway: () => null }));
vi.mock("@workspace/lib/payments/store-gateways/server", () => ({ createStoreGatewayCheckout: mocks.createStoreGatewayCheckout }));
vi.mock("@/lib/get-current-user-id", () => ({ getCurrentUserId: async () => "user-1", getOrCreateCurrentUserId: async () => "user-1" }));
vi.mock("@/actions/kashier", () => ({ createKashierCheckoutUrl: vi.fn() }));
vi.mock("@/actions/paymob", () => ({ createPaymobCheckoutUrl: vi.fn(), getPaymobPaymentOrder: vi.fn() }));
vi.mock("@/lib/storefront-checkout-form.server", () => ({ getStorefrontCheckout: async () => ({ addressRules: { anyPhone: true } }) }));
vi.mock("@workspace/lib/shipping/checkout-address", () => ({ parseCheckoutAddress: mocks.parseCheckoutAddress }));
vi.mock("@workspace/lib/shipping/checkout-address/server", () => ({ saveCheckoutAddressRow: mocks.saveCheckoutAddressRow }));

const { getAppLocale } = await import("./request-locale.server");
const { subscribeStockAlert } = await import("./stock-alerts/subscribe.server");
const { createDepositCheckoutUrl } = await import("@/actions/payment");
const { saveCheckoutAddress } = await import("@/actions/checkout-address");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.subscribeToStockAlert.mockResolvedValue({ ok: true });
  mocks.createStoreGatewayCheckout.mockResolvedValue({ success: true, data: { checkoutUrl: "https://pay.example" } });
  mocks.parseCheckoutAddress.mockReturnValue({ ok: false, errors: ["phone"], needsGovernorate: false });
});

describe("getAppLocale", () => {
  it("is English for every store language but Arabic", async () => {
    for (const [locale, expected] of [["fr", "en"], ["fa", "en"], ["de", "en"], ["en", "en"], ["ar", "ar"]] as const) {
      mocks.locale = locale;
      expect(await getAppLocale()).toBe(expected);
    }
  });
});

describe.each([
  ["fr", "en"],
  ["fa", "en"],
  ["ar", "ar"],
  ["en", "en"],
] as const)("a %s page writes %s", (locale, expected) => {
  beforeEach(() => {
    mocks.locale = locale;
  });

  it("stock alert subscriptions (stock_alert_subscriptions.locale)", async () => {
    await subscribeStockAlert({ productId: "p", variantId: null, email: "a@b.co" });
    expect(mocks.subscribeToStockAlert).toHaveBeenCalledWith(expect.objectContaining({ locale: expected }));
  });

  it("the store gateway's payment page", async () => {
    await createDepositCheckoutUrl("order-1");
    expect(mocks.createStoreGatewayCheckout).toHaveBeenCalledWith(expect.objectContaining({ locale: expected, purpose: "deposit" }));
  });

  it("saved checkout address place names, by the store's own form rules", async () => {
    await saveCheckoutAddress({} as Parameters<typeof saveCheckoutAddress>[0]);
    expect(mocks.parseCheckoutAddress).toHaveBeenCalledWith(expect.anything(), expected, { anyPhone: true });
  });
});
