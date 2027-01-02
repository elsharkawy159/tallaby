import { describe, expect, it } from "vitest";
import {
  ADMIN_PRODUCTS,
  ADMIN_TOPICS,
  adminNotificationProduct,
  adminNotificationTopic,
  alertsDevice,
  parseMutedTopics,
} from "./admin-activity.lib";
import { ADMIN_NOTIFICATION_TYPES, adminNotificationHref } from "./notifications.lib";

const ID = "f9de6575-0000-4000-8000-000000000001";
const signIn = (product: string, data = {}) => ({ type: "product_sign_in", data: { product, userId: ID, ...data }, sellerId: null, storeId: null });

describe("topics and products", () => {
  it("gives every type a topic and a product", () => {
    for (const type of ADMIN_NOTIFICATION_TYPES) {
      const row = { type, data: { product: "chat" }, storeId: null };
      expect(ADMIN_TOPICS, type).toContain(adminNotificationTopic(row));
      expect(ADMIN_PRODUCTS, type).toContain(adminNotificationProduct(row));
    }
  });

  it("tells shoppers from everyone else", () => {
    expect(adminNotificationTopic(signIn("stores"))).toBe("shoppers");
    expect(adminNotificationTopic(signIn("marketplace"))).toBe("shoppers");
    expect(adminNotificationTopic(signIn("partners"))).toBe("sign_ins");
    expect(adminNotificationProduct(signIn("partners"))).toBe("partners");
    expect(adminNotificationProduct(signIn("nonsense"))).toBeNull();
  });

  it("names the marketplace on an order with no store", () => {
    expect(adminNotificationProduct({ type: "order_created", data: {}, storeId: ID })).toBe("stores");
    expect(adminNotificationProduct({ type: "order_created", data: {}, storeId: null })).toBe("marketplace");
  });

  it("alerts a device unless its topic is muted, and always for an unknown type", () => {
    expect(alertsDevice(["shoppers"], signIn("stores"))).toBe(false);
    expect(alertsDevice(["shoppers"], signIn("chat"))).toBe(true);
    expect(alertsDevice([...ADMIN_TOPICS], { type: "something_new", data: {} })).toBe(true);
  });

  it("keeps only known topics of a device's choice", () => {
    expect(parseMutedTopics(["orders", "orders", "x", 1])).toEqual(["orders"]);
    expect(parseMutedTopics([])).toEqual([]);
    expect(parseMutedTopics("orders")).toBeNull();
  });
});

describe("where a row leads", () => {
  it("opens the order, the partner, or the person who signed in", () => {
    expect(adminNotificationHref({ type: "order_created", data: { orderId: ID }, sellerId: null, storeId: null })).toBe(`/orders/${ID}`);
    expect(adminNotificationHref({ type: "partner_joined", data: { partnerId: ID }, sellerId: null, storeId: null })).toBe(`/referrals/${ID}`);
    expect(adminNotificationHref(signIn("partners", { personName: "Omar", isPartner: true, isSeller: true }))).toBe(`/referrals/${ID}`);
    expect(adminNotificationHref(signIn("chat", { personName: "Omar", isSeller: true }))).toBe(`/sellers/${ID}`);
    expect(adminNotificationHref(signIn("stores", { personName: "Omar" }))).toBe(`/customers/${ID}`);
    // The account is deleted.
    expect(adminNotificationHref(signIn("stores"))).toBeNull();
    expect(adminNotificationHref({ type: "seller_created", data: {}, sellerId: ID, storeId: null })).toBe(`/sellers/${ID}`);
  });
});
