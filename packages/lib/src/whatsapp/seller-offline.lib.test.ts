import { describe, expect, it } from "vitest";
import { ORDERS_UNLOCKED, type OrderLock } from "../billing/order-lock.lib";
import {
  SELLER_STORE_OFFLINE_DAILY_CAP,
  SELLER_STORE_OFFLINE_PER_RUN,
  cairoHour,
  isOfflineForTrial,
  isSellerOfflineTemplateReady,
  isWithinSellerOfflineHours,
  pickSellerWhatsAppPhone,
  sellerOfflineRunLimit,
} from "./seller-offline.lib";

const OFFLINE: OrderLock = {
  activated: false,
  ordersLocked: false,
  firstOrderId: null,
  pendingReview: false,
  grace: { endsAt: "2026-12-01T00:00:00.000Z", firstOrderReceived: false, endedBy: "days", offlineAt: "2026-12-01T00:00:00.000Z" },
  storeOffline: true,
};

describe("store-offline seller message rules (F-138)", () => {
  it("caps a run at 10 and a Cairo day at 40", () => {
    expect(SELLER_STORE_OFFLINE_PER_RUN).toBe(10);
    expect(SELLER_STORE_OFFLINE_DAILY_CAP).toBe(40);
    expect(sellerOfflineRunLimit(0)).toBe(10);
    expect(sellerOfflineRunLimit(35)).toBe(5);
    expect(sellerOfflineRunLimit(40)).toBe(0);
    expect(sellerOfflineRunLimit(55)).toBe(0);
    expect(sellerOfflineRunLimit(Number.NaN)).toBe(0);
  });

  it("sends only from 10:00 to 21:00 Cairo time", () => {
    // Cairo is UTC+2 in December.
    expect(cairoHour(new Date("2026-12-08T08:00:00Z"))).toBe(10);
    expect(isWithinSellerOfflineHours(new Date("2026-12-08T07:59:59Z"))).toBe(false);
    expect(isWithinSellerOfflineHours(new Date("2026-12-08T08:00:00Z"))).toBe(true);
    expect(isWithinSellerOfflineHours(new Date("2026-12-08T18:59:59Z"))).toBe(true);
    expect(isWithinSellerOfflineHours(new Date("2026-12-08T19:00:00Z"))).toBe(false);
    expect(isWithinSellerOfflineHours(new Date("2026-12-08T22:30:00Z"))).toBe(false);
  });

  it("is due only while the stores are offline for the trial", () => {
    expect(isOfflineForTrial(OFFLINE)).toBe(true);
    expect(isOfflineForTrial(ORDERS_UNLOCKED)).toBe(false);
    expect(isOfflineForTrial({ ...OFFLINE, pendingReview: true, storeOffline: false })).toBe(false);
    expect(isOfflineForTrial({ ...OFFLINE, pendingReview: true })).toBe(false);
    expect(isOfflineForTrial({ ...OFFLINE, storeOffline: false })).toBe(false);
    expect(isOfflineForTrial({ ...OFFLINE, grace: null })).toBe(false);
  });

  it("uses the account phone, else the support phone", () => {
    expect(pickSellerWhatsAppPhone("01012345678", "01198765432")).toBe("201012345678");
    expect(pickSellerWhatsAppPhone("nope", "+201198765432")).toBe("201198765432");
    expect(pickSellerWhatsAppPhone(null, "")).toBeNull();
  });

  it("needs the approved template, with its content SID on Twilio", () => {
    expect(isSellerOfflineTemplateReady({ status: "approved", contentSid: "HX1" }, "twilio")).toBe(true);
    expect(isSellerOfflineTemplateReady({ status: "approved", contentSid: null }, "twilio")).toBe(false);
    expect(isSellerOfflineTemplateReady({ status: "approved", contentSid: null }, "meta")).toBe(true);
    expect(isSellerOfflineTemplateReady({ status: "pending", contentSid: "HX1" }, "twilio")).toBe(false);
    expect(isSellerOfflineTemplateReady(null, "meta")).toBe(false);
  });
});
