import { describe, expect, it } from "vitest";
import {
  ADMIN_NOTIFICATION_TYPES,
  MAX_NOTIFICATION_IDS,
  ORDER_DETAIL_TYPES,
  SELLER_NOTIFICATION_TYPES,
  adminNotificationHref,
  clampNotificationLimit,
  isDashboardPath,
  isLockedOrderNotification,
  maskLockedOrderNotification,
  notificationCount,
  notificationText,
  parseNotificationIds,
  sellerNotificationHref,
  sellerNotificationValues,
} from "./notifications.lib";

const ID = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

describe("parseNotificationIds", () => {
  it("accepts and de-duplicates UUIDs", () => {
    expect(parseNotificationIds([ID, ID.toUpperCase()])).toEqual([ID]);
  });

  it("rejects anything that is not a non-empty array of UUIDs", () => {
    expect(parseNotificationIds(undefined)).toBeNull();
    expect(parseNotificationIds([])).toBeNull();
    expect(parseNotificationIds(ID)).toBeNull();
    expect(parseNotificationIds([ID, "1 OR 1=1"])).toBeNull();
    expect(parseNotificationIds(Array(MAX_NOTIFICATION_IDS + 1).fill(ID))).toBeNull();
  });
});

describe("clampNotificationLimit", () => {
  it("defaults and clamps", () => {
    expect(clampNotificationLimit(undefined)).toBe(20);
    expect(clampNotificationLimit(0)).toBe(1);
    expect(clampNotificationLimit(500)).toBe(50);
    expect(clampNotificationLimit(Number.NaN)).toBe(20);
  });
});

describe("adminNotificationHref", () => {
  it("links each type to its admin page", () => {
    expect(adminNotificationHref({ type: "seller_created", sellerId: ID, storeId: null })).toBe(`/sellers/${ID}`);
    expect(adminNotificationHref({ type: "store_published", sellerId: ID, storeId: ID })).toBe(`/stores/${ID}`);
    expect(adminNotificationHref({ type: "store_created", sellerId: ID, storeId: null })).toBe("/stores");
    expect(adminNotificationHref({ type: "top_up_requested", sellerId: ID, storeId: null })).toBe("/store-top-ups");
    expect(adminNotificationHref({ type: "feature_request_created", sellerId: ID, storeId: null })).toBe("/roadmap");
    expect(adminNotificationHref({ type: "referral_payout_requested", sellerId: ID, storeId: null })).toBe("/referrals?view=requests");
    expect(adminNotificationHref({ type: "partner_identity_submitted", sellerId: null, storeId: null })).toBe("/referrals?view=ids");
    expect(adminNotificationHref({ type: "app_requested", sellerId: ID, storeId: ID })).toBe("/app-requests");
    expect(adminNotificationHref({ type: "unknown", sellerId: null, storeId: null })).toBeNull();
  });

  it("links the seller-action types (0116)", () => {
    const one = { type: "product_created", sellerId: ID, storeId: null, data: { productId: ID, count: 1 } };
    expect(adminNotificationHref(one)).toBe(`/products/${ID}`);
    expect(adminNotificationHref({ ...one, data: { productId: ID, count: 7 } })).toBe(`/products?seller=${ID}`);
    expect(adminNotificationHref({ ...one, sellerId: null, data: {} })).toBe("/products");
    expect(
      adminNotificationHref({ type: "first_order_received", sellerId: ID, storeId: ID, data: { orderId: ID } })
    ).toBe(`/orders/${ID}`);
    expect(adminNotificationHref({ type: "first_order_received", sellerId: ID, storeId: ID })).toBe("/orders");
    expect(adminNotificationHref({ type: "integration_connected", sellerId: ID, storeId: ID })).toBe("/integrations");
    expect(adminNotificationHref({ type: "store_unpublished", sellerId: ID, storeId: ID })).toBe(`/stores/${ID}`);
    expect(adminNotificationHref({ type: "store_deleted", sellerId: ID, storeId: ID })).toBe(`/sellers/${ID}`);
  });

  it("links a paid top-up and a referral signup (0173)", () => {
    const REF = "22222222-2222-4222-8222-222222222222";
    expect(adminNotificationHref({ type: "top_up_paid", sellerId: ID, storeId: null })).toBe(`/sellers/${ID}`);
    expect(adminNotificationHref({ type: "top_up_paid", sellerId: null, storeId: null })).toBe("/sellers");
    expect(
      adminNotificationHref({ type: "referral_signup", sellerId: ID, storeId: null, data: { referrerId: REF } })
    ).toBe(`/referrals/${REF}`);
    // A malformed referrer id falls back to the new seller's page.
    expect(
      adminNotificationHref({ type: "referral_signup", sellerId: ID, storeId: null, data: { referrerId: "../x" } })
    ).toBe(`/sellers/${ID}`);
    expect(adminNotificationHref({ type: "referral_signup", sellerId: null, storeId: null })).toBe("/referrals");
  });

  it("lists the 0173 admin types", () => {
    expect(ADMIN_NOTIFICATION_TYPES).toContain("top_up_paid");
    expect(ADMIN_NOTIFICATION_TYPES).toContain("referral_signup");
  });
});

describe("notificationCount", () => {
  it("reads a positive integer count, else 1", () => {
    expect(notificationCount({ count: 12 })).toBe(12);
    expect(notificationCount({})).toBe(1);
    expect(notificationCount({ count: "3" })).toBe(1);
    expect(notificationCount({ count: 0 })).toBe(1);
  });
});

describe("sellerNotificationHref", () => {
  it("opens the order, or the list when the id is missing", () => {
    expect(sellerNotificationHref({ type: "order_created", data: { orderId: ID } })).toBe(`/orders?order=${ID}`);
    expect(sellerNotificationHref({ type: "order_created", data: {} })).toBe("/orders");
    expect(sellerNotificationHref({ type: "whatsapp_order_confirmed", data: { orderId: ID } })).toBe(`/orders?order=${ID}`);
    expect(sellerNotificationHref({ type: "whatsapp_order_cancelled", data: { orderId: ID } })).toBe(`/orders?order=${ID}`);
    // A row with its store opens that store's orders (F-145d); a forged store id is ignored.
    expect(sellerNotificationHref({ type: "order_created", data: { orderId: ID }, storeId: ID })).toBe(`/stores/${ID}/orders?order=${ID}`);
    expect(sellerNotificationHref({ type: "deposit_paid", data: {}, storeId: ID })).toBe(`/stores/${ID}/orders`);
    expect(sellerNotificationHref({ type: "order_created", data: { orderId: ID }, storeId: "../x" })).toBe(`/orders?order=${ID}`);
  });

  it("encodes data it puts in the URL", () => {
    expect(sellerNotificationHref({ type: "order_created", data: { orderId: "a&b" } })).toBe("/orders?order=a%26b");
  });

  it("links the other types", () => {
    expect(sellerNotificationHref({ type: "top_up_rejected", data: {} })).toBe("/wallet");
    expect(sellerNotificationHref({ type: "review_received", data: {} })).toBe("/reviews");
    // F-145d: a row with its store opens that store's reviews; a forged store id is ignored.
    expect(sellerNotificationHref({ type: "review_received", data: {}, storeId: ID })).toBe(`/stores/${ID}/reviews`);
    expect(sellerNotificationHref({ type: "question_received", data: {}, storeId: ID })).toBe(`/stores/${ID}/reviews`);
    expect(sellerNotificationHref({ type: "question_received", data: {}, storeId: "../x" })).toBe("/reviews");
    expect(sellerNotificationHref({ type: "referral_commission_earned", data: {} })).toBe("/earn");
    expect(sellerNotificationHref({ type: "referral_payout_paid", data: {} })).toBe("/earn");
    expect(sellerNotificationHref({ type: "referral_payout_rejected", data: {} })).toBe("/earn");
    expect(sellerNotificationHref({ type: "nope", data: {} })).toBeNull();
  });

  it("opens a low-stock alert on the product's inventory history", () => {
    expect(sellerNotificationHref({ type: "low_stock", data: { productId: ID } })).toBe(`/products/inventory?product=${ID}`);
    expect(sellerNotificationHref({ type: "low_stock", data: {} })).toBe("/products/inventory");
    // F-87c: a row that names its store opens that store's Products pages.
    expect(sellerNotificationHref({ type: "low_stock", data: { productId: ID, storeId: ID } })).toBe(`/stores/${ID}/products/inventory?product=${ID}`);
  });
});

describe("orders locked (F-84, owner 2026-11-16)", () => {
  const row = { id: "n1", type: "order_created", data: { orderId: ID, orderNumber: "1042", amount: "250.00", customerName: "Mona" } };

  it("masks a new-order row down to { locked: true }, keeping the rest of the row", () => {
    const masked = maskLockedOrderNotification(row);
    expect(masked).toEqual({ id: "n1", type: "order_created", data: { locked: true } });
    expect(JSON.stringify(masked)).not.toMatch(/1042|250|Mona|6f1c2a3b/);
    expect(isLockedOrderNotification(masked)).toBe(true);
    // The original row is untouched (it shows in full after activation).
    expect(row.data.orderNumber).toBe("1042");
    expect(isLockedOrderNotification(row)).toBe(false);
  });

  it("leads a masked row to the top-up page, never to the order", () => {
    expect(sellerNotificationHref(maskLockedOrderNotification(row))).toBe("/wallet/top-up");
    expect(sellerNotificationHref(row)).toBe(`/orders?order=${ID}`);
  });

  it("leaves other types alone", () => {
    const other = { type: "low_stock", data: { productId: ID } };
    expect(maskLockedOrderNotification(other)).toBe(other);
    expect(isLockedOrderNotification({ type: "low_stock", data: { locked: true } })).toBe(false);
  });
});

describe("notificationText", () => {
  it("returns strings only", () => {
    expect(notificationText({ a: "x", b: 3 }, "a")).toBe("x");
    expect(notificationText({ a: "x", b: 3 }, "b")).toBe("");
  });
});

describe("admin messages (0131)", () => {
  it("isDashboardPath accepts in-app paths only", () => {
    expect(isDashboardPath("/wallet")).toBe(true);
    expect(isDashboardPath("/orders?order=1")).toBe(true);
    expect(isDashboardPath("//evil.com")).toBe(false);
    expect(isDashboardPath("/\\evil.com")).toBe(false);
    expect(isDashboardPath("https://evil.com")).toBe(false);
    expect(isDashboardPath("javascript:alert(1)")).toBe(false);
    expect(isDashboardPath("/a b")).toBe(false);
    expect(isDashboardPath(`/${"a".repeat(300)}`)).toBe(false);
  });

  it("links an admin message only to a safe dashboard path", () => {
    expect(sellerNotificationHref({ type: "admin_message", data: { link: "/wallet" } })).toBe("/wallet");
    expect(sellerNotificationHref({ type: "admin_message", data: { link: "//evil.com" } })).toBeNull();
    expect(sellerNotificationHref({ type: "admin_message", data: {} })).toBeNull();
  });

  it("sellerNotificationValues passes the row's currency to the formatter", () => {
    const format = (amount: string, currency: string | null) => `${currency ?? "EGP"} ${amount}`;
    expect(sellerNotificationValues({ amount: "2.50", currency: "USD" }, format).amount).toBe("USD 2.50");
    expect(sellerNotificationValues({ amount: "100.00" }, format).amount).toBe("EGP 100.00");
  });

  it("sellerNotificationValues formats what the bell shows", () => {
    const values = sellerNotificationValues({ amount: "100.00", orderNumber: "7", name: "Mug", variantTitle: "Red", stock: 2 }, (a) => `EGP ${a}`);
    expect(values).toMatchObject({ amount: "EGP 100.00", orderNumber: "7", name: "Mug · Red", stock: 2, count: 1, rating: 0 });
    expect(sellerNotificationValues({}, () => "x").amount).toBe("");
  });
});

describe("sellerNotificationHref › app bills (F-93)", () => {
  const STORE = "11111111-1111-4111-8111-111111111111";
  it("opens the app's page in the App Center, else the App Center, else the wallet", () => {
    expect(sellerNotificationHref({ type: "app_renewed", data: { storeId: STORE, appKey: "customer_notifications" } })).toBe(`/stores/${STORE}/apps/customer-notifications`);
    expect(sellerNotificationHref({ type: "app_ended", data: { storeId: STORE, appKey: "gone" } })).toBe(`/stores/${STORE}/apps`);
    expect(sellerNotificationHref({ type: "app_renewal_failed", data: {} })).toBe("/wallet");
  });
});

describe("supplier bells (0239, F-99)", () => {
  const STORE = "22222222-2222-4222-8222-222222222222";
  const PRODUCT = "33333333-3333-4333-8333-333333333333";

  it("opens the product whose price is too low, and the store's apps after a refused sign-in", () => {
    expect(SELLER_NOTIFICATION_TYPES).toEqual(expect.arrayContaining(["supplier_price_low", "supplier_disconnected"]));
    expect(sellerNotificationHref({ type: "supplier_price_low", data: { productId: PRODUCT }, storeId: STORE })).toBe(`/stores/${STORE}/products/${PRODUCT}`);
    expect(sellerNotificationHref({ type: "supplier_price_low", data: { productId: "../x" }, storeId: STORE })).toBe(`/stores/${STORE}/products`);
    expect(sellerNotificationHref({ type: "supplier_disconnected", data: { provider: "taager" }, storeId: STORE })).toBe(`/stores/${STORE}/apps`);
    expect(sellerNotificationHref({ type: "supplier_disconnected", data: {}, storeId: null })).toBe("/stores");
  });

  it("names the supplier", () => {
    expect(sellerNotificationValues({ provider: "taager" }, (amount) => amount).supplier).toBe("taager");
    expect(sellerNotificationValues({}, (amount) => amount).supplier).toBe("other");
  });
});

describe("Tallaby Pay bells (0176, F-100g)", () => {
  const STORE = "22222222-2222-4222-8222-222222222222";
  const SELLER_TYPES = [
    "tallaby_pay_sale_credited",
    "tallaby_pay_earnings_available",
    "tallaby_pay_refunded",
    "tallaby_pay_refund_declined",
    "tallaby_pay_payout_paid",
    "tallaby_pay_payout_rejected",
    "tallaby_pay_kyc_verified",
    "tallaby_pay_kyc_rejected",
  ] as const;

  it("lists every type the migration adds", () => {
    expect(ADMIN_NOTIFICATION_TYPES).toEqual(
      expect.arrayContaining(["tallaby_pay_payout_requested", "tallaby_pay_kyc_submitted", "tallaby_pay_refund_requested"]),
    );
    expect(SELLER_NOTIFICATION_TYPES).toEqual(expect.arrayContaining([...SELLER_TYPES]));
  });

  it("opens the store's earnings page, else the store list", () => {
    for (const type of SELLER_TYPES) {
      expect(sellerNotificationHref({ type, data: { storeId: STORE } })).toBe(`/stores/${STORE}/earnings`);
      expect(sellerNotificationHref({ type, data: {} })).toBe("/stores");
      expect(sellerNotificationHref({ type, data: { storeId: "../wallet" } })).toBe("/stores");
    }
  });

  it("hides the rows that name an order while orders are locked", () => {
    expect(ORDER_DETAIL_TYPES).toEqual(
      expect.arrayContaining([
        "tallaby_pay_sale_credited",
        "tallaby_pay_earnings_available",
        "tallaby_pay_refunded",
        "tallaby_pay_refund_declined",
      ]),
    );
    expect(ORDER_DETAIL_TYPES).not.toContain("tallaby_pay_payout_paid");
  });

  it("opens the matching Admin queue", () => {
    const base = { sellerId: null, storeId: null };
    expect(adminNotificationHref({ ...base, type: "tallaby_pay_payout_requested" })).toBe("/tallaby-pay/payouts");
    expect(adminNotificationHref({ ...base, type: "tallaby_pay_kyc_submitted" })).toBe("/tallaby-pay/kyc");
    expect(adminNotificationHref({ ...base, type: "tallaby_pay_refund_requested" })).toBe("/tallaby-pay/refunds");
  });
});

describe("freelancers bell (0223)", () => {
  it("replaced the media buyers bell", () => {
    expect(ADMIN_NOTIFICATION_TYPES.filter((type) => type.startsWith("media_buyer"))).toEqual([]);
  });

  it("opens the review list, or the reports", () => {
    expect(ADMIN_NOTIFICATION_TYPES).toEqual(expect.arrayContaining(["freelancer_service_submitted", "freelancer_reported"]));
    expect(adminNotificationHref({ type: "freelancer_service_submitted", sellerId: null, storeId: null })).toBe("/freelancers");
    expect(adminNotificationHref({ type: "freelancer_reported", sellerId: ID, storeId: null })).toBe("/freelancers?tab=reports");
  });
});

describe("account deletion bell (0207)", () => {
  it("is an admin type that opens the seller", () => {
    expect(ADMIN_NOTIFICATION_TYPES).toContain("account_deletion_requested");
    expect(adminNotificationHref({ type: "account_deletion_requested", sellerId: ID, storeId: null })).toBe("/account-deletions");
    expect(adminNotificationHref({ type: "account_deletion_requested", sellerId: null, storeId: null })).toBe("/account-deletions");
  });
});

describe("hiddenSellerNotificationTypes", () => {
  it("hides retired rows always and order-detail rows only while orders are locked", async () => {
    const { hiddenSellerNotificationTypes, ORDER_DETAIL_TYPES, RETIRED_SELLER_TYPES } = await import("./notifications.lib");
    expect([...hiddenSellerNotificationTypes(false)]).toEqual([...RETIRED_SELLER_TYPES]);
    expect([...hiddenSellerNotificationTypes(true)]).toEqual([...RETIRED_SELLER_TYPES, ...ORDER_DETAIL_TYPES]);
    expect(hiddenSellerNotificationTypes(true)).not.toContain("order_created");
  });
});
