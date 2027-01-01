import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHECKOUT_FORM_DEFAULTS } from "@workspace/lib/stores/checkout-form";

/**
 * Orders with digital products (ROADMAP.md F-108f): createOrder reads the cart
 * itself to decide whether an address is needed, never what the browser says.
 * Only digital: a name, a phone and an email, and any address sent is ignored.
 */
const mocks = vi.hoisted(() => ({
  types: ["digital"] as string[],
  store: true,
  hideEmail: false,
  placeOrderFromCart: vi.fn(),
  resolveEmail: vi.fn(),
  saveContact: vi.fn(),
}));
// A module of no-op functions, for imports this flow never reaches.
const stubs = (named: Record<string, unknown> = {}) =>
  new Proxy(named, { get: (target, key) => (key in target ? target[key as string] : key === "then" ? undefined : vi.fn()) });

vi.mock("next-intl/server", () => ({ getLocale: async () => "en", getTranslations: async () => (key: string) => key }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@workspace/db", () => stubs({ and: vi.fn(), eq: vi.fn(), sql: vi.fn(), cartItems: {}, db: stubs({ query: { cartItems: { findMany: async () => mocks.types.map((productType) => ({ product: { productType } })) } } }) }));
vi.mock("@workspace/db/inventory", () => stubs());
vi.mock("@workspace/db/affiliates", () => stubs());
vi.mock("@workspace/db/wallet", () => stubs({ WALLET_REFERENCE_TYPES: {}, DuplicateWalletTransactionError: class extends Error {} }));
vi.mock("@workspace/db/supabase/service", () => stubs());
vi.mock("@workspace/cache", () => stubs());
vi.mock("@workspace/lib/orders", () => stubs({ placeOrderFromCart: mocks.placeOrderFromCart }));
vi.mock("@workspace/lib/orders/cod-deposit", () => stubs());
vi.mock("@workspace/lib/orders/cod-deposit/server", () => stubs());
vi.mock("@workspace/lib/orders/notification-email/server", () => ({ resolveOrderNotificationEmail: mocks.resolveEmail }));
vi.mock("@workspace/lib/suppliers/state/server", () => ({ isAtSupplier: async () => false }));
vi.mock("@workspace/lib/stores/server", () => ({ cartProductsOutsideStoreCatalog: async () => [], getStorefrontShippingContext: async () => null }));
vi.mock("@workspace/lib/shipping/contact-address/server", () => ({ saveContactAddressRow: mocks.saveContact }));
vi.mock("@workspace/lib/payments", () => ({ isOnlineCardPaymentEnabled: () => false }));
vi.mock("@/lib/constants", () => ({ ONLINE_CARD_PAYMENT_ENABLED: false }));
vi.mock("@/lib/platform-switches.server", () => ({ isSwitchOn: async () => false }));
vi.mock("@/lib/get-current-user-id", () => ({ getCurrentUserId: async () => "user-1" }));
vi.mock("@/lib/storefront.server", () => ({
  getCartScope: async () => (mocks.store ? { storeId: "store-a", sellerId: "seller-a", currency: "EGP" } : null),
  getStorefrontCheckoutPayments: async () => (mocks.store ? { methods: ["vodafone_cash"], gateway: null } : null),
  isCartStoreOffline: async () => false,
}));
vi.mock("@/lib/storefront-consent", () => stubs({ STORE_TRACKING_CONSENT_COOKIE: "c" }));
vi.mock("@/lib/marketplace/marketplace-host.server", () => stubs());
vi.mock("@/lib/order-access-token", () => stubs());
vi.mock("@/actions/auth", () => stubs());
vi.mock("@/lib/revalidate-cart-checkout", () => stubs());
vi.mock("@/lib/affiliate-coupon-cookie", () => stubs());
vi.mock("@/lib/storefront-checkout-form.server", () => ({
  getStorefrontCheckout: async () => ({
    storeId: "store-a",
    form: { ...CHECKOUT_FORM_DEFAULTS, items: CHECKOUT_FORM_DEFAULTS.items.map((item) => (item.key === "email" && mocks.hideEmail ? { ...item, mode: "hidden" } : item)) },
    addressRules: {},
  }),
  getStorefrontMinOrder: async () => null,
  getStorefrontOrderCountries: async () => null,
}));
vi.mock("@/lib/order-fulfillment.server", () => ({
  resolveOrderFulfillment: async ({ shippingAddressId }: { shippingAddressId?: string }) => ({ ok: true, deliveryMethod: "delivery", shippingAddressId, pickup: null }),
}));
vi.mock("@/lib/order-rate-limit.server", () => ({ storeOrderRateKeys: async () => ({}), isStoreOrderAllowed: () => true, recordStoreOrder: vi.fn() }));

const { createOrder } = await import("@/actions/order");

const contact = { fullName: "Sara Ali", phone: "01012345678" };
const order = (over: Partial<Parameters<typeof createOrder>[0]> = {}) =>
  createOrder({ cartId: "cart-1", paymentMethod: "vodafone_cash", contact, notificationEmail: "sara@example.com", ...over });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.types = ["digital"];
  mocks.store = true;
  mocks.hideEmail = false;
  mocks.placeOrderFromCart.mockResolvedValue({ success: false, error: "stop" });
  mocks.resolveEmail.mockResolvedValue({ ok: true, email: "sara@example.com" });
  mocks.saveContact.mockResolvedValue("contact-row");
});

describe("a cart with only digital products", () => {
  it("is placed with the customer's name and phone, and ignores an address the browser sends", async () => {
    await order({ shippingAddressId: "address-1", billingAddressId: "address-1" });
    expect(mocks.saveContact).toHaveBeenCalledWith("user-1", { ...contact, country: "Egypt" });
    expect(mocks.placeOrderFromCart.mock.calls[0]![0]).toMatchObject({ shippingAddressId: "contact-row", billingAddressId: "contact-row" });
  });

  it.each([
    ["no contact", undefined, "fullName"],
    ["a bad phone", { ...contact, phone: "123" }, "phone"],
  ])("refuses %s, and saves nothing", async (_name, sent, error) => {
    expect(await order({ contact: sent })).toMatchObject({ success: false, error });
    expect(mocks.saveContact).not.toHaveBeenCalled();
    expect(mocks.placeOrderFromCart).not.toHaveBeenCalled();
  });

  it.each([true, false])("needs an email for the file (store website: %s)", async (store) => {
    mocks.store = store;
    mocks.resolveEmail.mockResolvedValue({ ok: false });
    expect(await order({ notificationEmail: "" })).toMatchObject({ success: false, error: "emailForFile" });
    expect(mocks.resolveEmail).toHaveBeenCalledWith("user-1", store ? "store-a" : null, "", { required: true });
    expect(mocks.saveContact).not.toHaveBeenCalled();
    expect(mocks.placeOrderFromCart).not.toHaveBeenCalled();
  });
});

describe("a cart with something to ship", () => {
  it("keeps its address, whatever contact is sent, and needs the email when it also has a file", async () => {
    mocks.types = ["physical", "digital"];
    await order({ shippingAddressId: "address-1" });
    expect(mocks.saveContact).not.toHaveBeenCalled();
    expect(mocks.placeOrderFromCart.mock.calls[0]![0]).toMatchObject({ shippingAddressId: "address-1" });
    expect(mocks.resolveEmail.mock.calls[0]![3]).toEqual({ required: true });
  });

  it("with no file, asks for no email", async () => {
    mocks.types = ["physical"];
    await order({ shippingAddressId: "address-1", contact: undefined });
    expect(mocks.resolveEmail.mock.calls[0]![3]).toEqual({ required: false });
    expect(mocks.placeOrderFromCart.mock.calls[0]![0]).toMatchObject({ shippingAddressId: "address-1" });
  });

  it("where the store hides the email, only a file brings it back", async () => {
    mocks.hideEmail = true;
    mocks.types = ["physical"];
    await order({ shippingAddressId: "address-1" });
    expect(mocks.resolveEmail).not.toHaveBeenCalled();
    mocks.types = ["physical", "digital"];
    await order({ shippingAddressId: "address-1" });
    expect(mocks.resolveEmail.mock.calls[0]![3]).toEqual({ required: true });
  });
});
