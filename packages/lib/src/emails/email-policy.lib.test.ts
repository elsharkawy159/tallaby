import { describe, expect, it } from "vitest";
import { EMAIL_RULES, emailDecision, orderNotificationChargeable, type AutomaticEmailType } from "./email-policy.lib";

const live = { storeId: "store", usdLive: true, subscribed: true };
const types = Object.keys(EMAIL_RULES) as AutomaticEmailType[];
const ofRule = (rule: string) => types.filter((type) => EMAIL_RULES[type] === rule);

describe("email policy", () => {
  it("keeps the agreed list in each state", () => {
    expect(ofRule("order_app").sort()).toEqual(
      ["order_cancelled", "order_delivered", "order_shipped", "refund_issued"].sort(),
    );
    expect(ofRule("store_order")).toEqual(["order_confirmation"]);
    expect(ofRule("keep").sort()).toEqual([
      "digital_delivery",
      "seller_first_week",
      "seller_setup_reminder_day1",
      "seller_setup_reminder_day7",
      "seller_store_created",
      "seller_store_offline",
      "seller_store_offline_reminder",
      "seller_store_offline_soon",
      "seller_weekly_insights",
      "tallaby_pay_kyc_rejected",
      "tallaby_pay_payout_paid",
      "tallaby_pay_payout_rejected",
      "theme_request_declined",
      "theme_request_ready",
    ]);
    expect(ofRule("manual").sort()).toEqual(["store_campaign", "store_campaign_test"]);
  });

  it("sends and charges an order email for a subscribed store after the switch", () => {
    for (const type of ofRule("order_app") as AutomaticEmailType[]) {
      expect(emailDecision({ ...live, type })).toEqual({ action: "send", charge: true });
    }
  });

  it("skips an order email for a store that isn't subscribed, the default", () => {
    expect(emailDecision({ ...live, type: "order_shipped", subscribed: false })).toEqual({
      action: "skip",
      reason: "not_subscribed",
    });
  });

  it("sends a store order's confirmation on every plan, charging only a subscribed store", () => {
    expect(emailDecision({ ...live, type: "order_confirmation", subscribed: false })).toEqual({ action: "send", charge: false });
    expect(emailDecision({ ...live, type: "order_confirmation", subscribed: true })).toEqual({ action: "send", charge: true });
  });

  it("skips the confirmation of an order with no store after the switch", () => {
    expect(emailDecision({ ...live, type: "order_confirmation", storeId: null })).toEqual({ action: "skip", reason: "paused" });
  });

  it("skips an order email with no store once paused", () => {
    expect(emailDecision({ ...live, type: "refund_issued", storeId: null })).toEqual({ action: "skip", reason: "paused" });
  });

  it("pauses everything else after the switch, even for a subscribed store", () => {
    for (const type of ofRule("paused") as AutomaticEmailType[]) {
      expect(emailDecision({ ...live, type })).toEqual({ action: "skip", reason: "paused" });
    }
  });

  it("always sends the store-ready email and a seller's own campaign, uncharged", () => {
    for (const type of ["seller_store_created", "store_campaign", "store_campaign_test"] as const) {
      expect(emailDecision({ type, storeId: null, usdLive: true, subscribed: false })).toEqual({ action: "send", charge: false });
    }
  });

  it("sends everything as today before the switch, uncharged", () => {
    for (const type of types) {
      expect(emailDecision({ type, storeId: null, usdLive: false, subscribed: false })).toEqual({ action: "send", charge: false });
      expect(emailDecision({ type, storeId: "store", usdLive: false, subscribed: true })).toEqual({ action: "send", charge: false });
    }
  });

  it("doesn't send a type missing from the list", () => {
    expect(emailDecision({ ...live, type: "new_type" as AutomaticEmailType })).toEqual({ action: "skip", reason: "paused" });
  });
});

describe("order notification charge", () => {
  it("skips a card order still waiting for its payment", () => {
    expect(orderNotificationChargeable("payment_processing")).toBe(false);
    expect(orderNotificationChargeable(null)).toBe(false);
  });

  it("charges every other order", () => {
    expect(orderNotificationChargeable("pending")).toBe(true);
    expect(orderNotificationChargeable("confirmed")).toBe(true);
    expect(orderNotificationChargeable("cancelled")).toBe(true);
  });
});
