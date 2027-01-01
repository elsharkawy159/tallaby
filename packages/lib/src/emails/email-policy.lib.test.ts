import { describe, expect, it } from "vitest";
import { EMAIL_RULES, emailDecision, orderNotificationChargeable, type AutomaticEmailType } from "./email-policy.lib";

const live = { storeId: "store", billingLive: true, subscribed: true };
const types = Object.keys(EMAIL_RULES) as AutomaticEmailType[];
const ofRule = (rule: string) => types.filter((type) => EMAIL_RULES[type] === rule);

describe("email policy", () => {
  it("keeps the agreed list in each state", () => {
    expect(ofRule("order_app").sort()).toEqual(
      ["order_cancelled", "order_delivered", "order_shipped", "refund_issued"].sort(),
    );
    expect(ofRule("store_order")).toEqual(["order_confirmation"]);
    expect(ofRule("keep").sort()).toEqual([
      "affiliate_sign_in_code",
      "careers_application_received",
      "careers_interview_cancelled",
      "careers_interview_change_asked",
      "careers_interview_changed",
      "careers_interview_reminder",
      "careers_interview_scheduled",
      "careers_message",
      "careers_sign_in_code",
      "chat_data_deleted",
      "chat_plan_ends",
      "chat_stopped",
      "digital_delivery",
      "freelancer_service_reviewed",
      "merchant_invite",
      "merchant_invite_reminder",
      "partner_close_code",
      "partner_first_payment",
      "partner_identity_rejected",
      "partner_identity_verified",
      "partner_merchant_signed_up",
      "partner_payout_paid",
      "partner_payout_rejected",
      "sales_team_invitation",
      "seller_account_deletion_code",
      "seller_first_week",
      "seller_setup_reminder_day1",
      "seller_setup_reminder_day7",
      "seller_store_created",
      "seller_store_offline",
      "seller_store_offline_reminder",
      "seller_store_offline_soon",
      "seller_weekly_insights",
      "store_staff_added",
      "talent_job_invitation",
      "talent_job_removed",
      "talent_message_unread",
      "talent_project_step",
      "talent_proposal_decided",
      "talent_proposal_received",
      "talent_quote_accepted",
      "talent_review_received",
      "talent_text_reviewed",
      "tallaby_pay_kyc_rejected",
      "tallaby_pay_payout_paid",
      "tallaby_pay_payout_rejected",
      "theme_request_declined",
      "theme_request_ready",
    ]);
    expect(ofRule("manual").sort()).toEqual(["cart_reminder", "store_campaign", "store_campaign_test"]);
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

  it("sends a store order's confirmation for free, with or without the status pack (F-127)", () => {
    expect(emailDecision({ ...live, type: "order_confirmation", subscribed: false })).toEqual({ action: "send", charge: false });
    expect(emailDecision({ ...live, type: "order_confirmation", subscribed: true })).toEqual({ action: "send", charge: false });
  });

  it("stops only the confirmation when the seller turned it off", () => {
    expect(emailDecision({ ...live, type: "order_confirmation", confirmationOff: true })).toEqual({ action: "skip", reason: "turned_off" });
    expect(emailDecision({ ...live, type: "order_shipped", confirmationOff: true })).toEqual({ action: "send", charge: true });
  });

  it("stops every order email, and nothing else, to a customer the seller muted", () => {
    for (const type of types) {
      const orderEmail = EMAIL_RULES[type] === "order_app" || EMAIL_RULES[type] === "store_order";
      const decision = emailDecision({ ...live, type, muted: true });
      if (orderEmail) expect(decision, type).toEqual({ action: "skip", reason: "muted" });
      else expect(decision, type).toEqual(emailDecision({ ...live, type }));
    }
    expect(emailDecision({ type: "digital_delivery", storeId: "store", billingLive: true, subscribed: false, muted: true }).action).toBe("send");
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
      expect(emailDecision({ type, storeId: null, billingLive: true, subscribed: false })).toEqual({ action: "send", charge: false });
    }
  });

  it("sends everything as today before the switch, uncharged", () => {
    for (const type of types) {
      expect(emailDecision({ type, storeId: null, billingLive: false, subscribed: false })).toEqual({ action: "send", charge: false });
      expect(emailDecision({ type, storeId: "store", billingLive: false, subscribed: true })).toEqual({ action: "send", charge: false });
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
