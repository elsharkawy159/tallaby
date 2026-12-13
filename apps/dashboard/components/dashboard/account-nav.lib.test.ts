import { describe, expect, it } from "vitest";
import { ORDERS_UNLOCKED, type OrderLock } from "@workspace/lib/billing/order-grace";
import { trialDaysLeft } from "./account-nav.lib";

const NOW = new Date("2026-12-13T10:00:00Z");
const inTrial = (offlineAt: string, extra: Partial<OrderLock> = {}): OrderLock => ({
  ...ORDERS_UNLOCKED,
  activated: false,
  grace: { endsAt: offlineAt, firstOrderReceived: false, endedBy: null, offlineAt },
  ...extra,
});

describe("trialDaysLeft", () => {
  it("counts whole days until the stores go offline while the seller is in the trial", () => {
    expect(trialDaysLeft(inTrial("2026-12-16T09:00:00Z"), NOW)).toBe(3);
    expect(trialDaysLeft(inTrial("2026-12-13T12:00:00Z"), NOW)).toBe(1);
  });

  it("shows nothing for an activated seller, before the USD switch, or once the stores are offline", () => {
    expect(trialDaysLeft(ORDERS_UNLOCKED, NOW)).toBe(0);
    expect(trialDaysLeft({ ...ORDERS_UNLOCKED, activated: false }, NOW)).toBe(0);
    expect(trialDaysLeft(inTrial("2026-12-12T09:00:00Z", { storeOffline: true }), NOW)).toBe(0);
    expect(trialDaysLeft(inTrial("2026-12-12T09:00:00Z"), NOW)).toBe(0);
  });
});
