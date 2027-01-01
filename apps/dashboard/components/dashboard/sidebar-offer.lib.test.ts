import { describe, expect, it } from "vitest";
import { ORDERS_UNLOCKED, orderLockState } from "@workspace/lib/billing/order-grace";
import { sidebarOffer } from "./sidebar-offer.lib";

const at = new Date("2026-12-30T12:00:00Z");
const hoursAgo = (hours: number) => new Date(at.getTime() - hours * 3_600_000).toISOString();
const newSeller = (signedUpHoursAgo: number, hasPendingManualTopUp = false) =>
  orderLockState({
    billingLive: true,
    seller: { plan: "free", planExpiresAt: null, planGraceUntil: null, createdAt: hoursAgo(signedUpHoursAgo) },
    hasTopUp: false,
    hasHadPositiveBalance: false,
    hasPendingManualTopUp,
    firstOrders: [],
    at,
  });
const base = { free: true, lock: ORDERS_UNLOCKED, firstTopUpAt: null, upgradeHidden: false, orders: 150, at };

describe("sidebarOffer", () => {
  it("asks a new seller for the first top-up, with the trial's days left", () => {
    expect(sidebarOffer({ ...base, lock: newSeller(1) })).toEqual({ kind: "topUp", orders: 150, daysLeft: 7 });
    expect(sidebarOffer({ ...base, lock: newSeller(145) })).toEqual({ kind: "topUp", orders: 150, daysLeft: 1 });
  });

  it("keeps asking once the trial is over, and after the plans card was hidden", () => {
    expect(sidebarOffer({ ...base, lock: newSeller(200), upgradeHidden: true })).toEqual({ kind: "topUp", orders: 150, daysLeft: 0 });
  });

  it("asks for nothing while a top-up is in review", () => {
    expect(sidebarOffer({ ...base, lock: newSeller(1, true) })).toBeNull();
  });

  it("shows the plans from 24 hours after the first top-up", () => {
    expect(sidebarOffer({ ...base, firstTopUpAt: hoursAgo(23.9) })).toBeNull();
    expect(sidebarOffer({ ...base, firstTopUpAt: hoursAgo(24) })).toEqual({ kind: "upgrade" });
    expect(sidebarOffer(base)).toEqual({ kind: "upgrade" });
  });

  it("shows nothing when the plans card is hidden or the seller is on a paid plan", () => {
    expect(sidebarOffer({ ...base, upgradeHidden: true })).toBeNull();
    expect(sidebarOffer({ ...base, free: false, lock: newSeller(1) })).toBeNull();
  });
});
