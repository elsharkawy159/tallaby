import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Store languages (F-144a): an order placed from a `/fr` store page keeps its
 * WhatsApp messages in English (the column and templates are ar/en) and the
 * order snapshot language `placeOrderFromCart` gets stays "en". Money paths untouched.
 */
const mocks = vi.hoisted(() => ({ locale: "fr", placeOrderFromCart: vi.fn() }));
// A module of no-op functions, for imports this flow never reaches.
const stubs = (named: Record<string, unknown> = {}) =>
  new Proxy(named, { get: (target, key) => (key in target ? target[key as string] : key === "then" ? undefined : vi.fn()) });

vi.mock("next-intl/server", () => ({ getLocale: async () => mocks.locale, getTranslations: async () => (key: string) => key }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@workspace/db", () => stubs({ and: vi.fn(), eq: vi.fn(), sql: vi.fn(), cartItems: {}, db: stubs({ query: { cartItems: { findMany: async () => [{ product: { productType: "physical" } }] } } }) }));
vi.mock("@workspace/db/inventory", () => stubs());
vi.mock("@workspace/db/affiliates", () => stubs());
vi.mock("@workspace/db/wallet", () => stubs({ WALLET_REFERENCE_TYPES: {}, DuplicateWalletTransactionError: class extends Error {} }));
vi.mock("@workspace/db/supabase/service", () => stubs());
vi.mock("@workspace/cache", () => stubs());
vi.mock("@workspace/lib/orders", () => stubs({ placeOrderFromCart: mocks.placeOrderFromCart }));
vi.mock("@workspace/lib/orders/cod-deposit", () => stubs());
vi.mock("@workspace/lib/orders/cod-deposit/server", () => stubs());
vi.mock("@workspace/lib/orders/notification-email/server", () => ({ resolveOrderNotificationEmail: async () => ({ ok: true, email: null }) }));
vi.mock("@workspace/lib/suppliers/state/server", () => ({ isAtSupplier: async () => false }));
vi.mock("@workspace/lib/stores/server", () => ({ cartProductsOutsideStoreCatalog: async () => [], getStorefrontShippingContext: async () => null }));
vi.mock("@workspace/lib/shipping/contact-address/server", () => stubs());
vi.mock("@workspace/lib/payments", () => ({ isOnlineCardPaymentEnabled: () => false }));
vi.mock("@/lib/constants", () => ({ ONLINE_CARD_PAYMENT_ENABLED: false }));
vi.mock("@/lib/platform-switches.server", () => ({ isSwitchOn: async () => false }));
vi.mock("@/lib/get-current-user-id", () => ({ getCurrentUserId: async () => "user-1" }));
vi.mock("@/lib/storefront.server", () => ({
  getCartScope: async () => ({ storeId: "store-a", sellerId: "seller-a", currency: "EGP" }),
  getStorefrontCheckoutPayments: async () => ({ methods: ["cash_on_delivery"], gateway: null }),
  isCartStoreOffline: async () => false,
}));
vi.mock("@/lib/storefront-consent", () => stubs({ STORE_TRACKING_CONSENT_COOKIE: "c" }));
vi.mock("@/lib/marketplace/marketplace-host.server", () => stubs());
vi.mock("@/lib/order-access-token", () => stubs());
vi.mock("@/actions/auth", () => stubs());
vi.mock("@/lib/revalidate-cart-checkout", () => stubs());
vi.mock("@/lib/affiliate-coupon-cookie", () => stubs());
vi.mock("@/lib/storefront-checkout-form.server", () => ({
  getStorefrontCheckout: async () => null,
  getStorefrontMinOrder: async () => null,
  getStorefrontOrderCountries: async () => null,
}));
vi.mock("@/lib/order-fulfillment.server", () => stubs());
vi.mock("@/lib/order-rate-limit.server", () => ({ storeOrderRateKeys: async () => ({}), isStoreOrderAllowed: () => true, recordStoreOrder: vi.fn() }));

const { createOrder } = await import("@/actions/order");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.placeOrderFromCart.mockResolvedValue({ success: false, error: "stop" });
});

describe.each([
  ["fr", "en"],
  ["fa", "en"],
  ["ar", "ar"],
  ["en", "en"],
] as const)("an order from a %s store page", (locale, expected) => {
  it(`sends its WhatsApp messages in ${expected} and snapshots in English, as before`, async () => {
    mocks.locale = locale;
    await createOrder({ cartId: "cart-1", paymentMethod: "cash_on_delivery" });
    expect(mocks.placeOrderFromCart).toHaveBeenCalledTimes(1);
    const input = mocks.placeOrderFromCart.mock.calls[0]![0];
    expect(input.locale).toBe("en");
    expect(input.orderMetadata).toEqual({ whatsapp: { locale: expected } });
  });
});
