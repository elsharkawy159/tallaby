import { describe, expect, it } from "vitest";
import type { SellerTrialStatus } from "../../sellers/seller-trial.lib";
import { storeLive, trialFact, type StoreLiveInput } from "./store-live.lib";

const at = new Date("2026-12-25T12:00:00Z");
const activated: SellerTrialStatus = { state: "activated", endsAt: null };
const ended: SellerTrialStatus = { state: "offline", endsAt: "2026-12-20T10:00:00Z" };
const running: SellerTrialStatus = { state: "in_trial", endsAt: "2026-12-27T10:00:00Z" };
const store = (over: Partial<StoreLiveInput> = {}) =>
  storeLive({ status: "active", siteStatus: "published", sellerStatus: "approved", trial: activated, ...over }, at);
const codes = (over: Partial<StoreLiveInput>) => store(over).reasons.map((reason) => reason.code);

describe("storeLive", () => {
  it("is live only when nothing stops it", () => {
    expect(store()).toMatchObject({ live: true, reasons: [], tone: "success" });
  });

  it("names each single reason", () => {
    expect(store({ siteStatus: "draft" })).toMatchObject({ live: false, detail: "Never published", tone: "neutral" });
    expect(store({ status: "suspended" })).toMatchObject({ live: false, detail: "Suspended by Tallaby", tone: "danger" });
    expect(store({ status: "archived" })).toMatchObject({ live: false, detail: "Store is archived", tone: "danger" });
    expect(store({ trial: ended })).toMatchObject({ live: false, detail: "Trial ended Dec 20, 2026 with no top-up", tone: "danger" });
    expect(store({ sellerStatus: "pending" })).toMatchObject({ live: false, detail: "Seller account is pending", tone: "danger" });
  });

  it("says who switched the site off when it is known", () => {
    expect(store({ siteStatus: "unpublished", switchedOffBy: "seller" })).toMatchObject({ detail: "Switched off by the seller", tone: "warning" });
    expect(store({ siteStatus: "unpublished", switchedOffBy: "admin" }).detail).toBe("Switched off by Tallaby");
    expect(store({ siteStatus: "unpublished" }).detail).toBe("Switched off");
  });

  it("gives every reason, not only the first", () => {
    expect(codes({ status: "suspended", sellerStatus: "suspended", trial: ended, siteStatus: "draft" })).toEqual([
      "suspended",
      "seller_not_approved",
      "trial_ended",
      "never_published",
    ]);
    expect(store({ trial: ended, siteStatus: "unpublished", switchedOffBy: "seller" })).toMatchObject({
      detail: "Trial ended Dec 20, 2026 with no top-up. Switched off by the seller",
      tone: "danger",
    });
  });

  it("stays live during the trial and while a top-up is in review, and says so", () => {
    expect(store({ trial: running })).toMatchObject({ live: true, detail: "Goes offline Dec 27, 2026 without a top-up (2 days left)" });
    expect(store({ trial: { ...ended, state: "in_review" } })).toMatchObject({ live: true, detail: "Trial ended; a top-up in review keeps it online" });
  });

  it("doesn't call a store offline because a fact couldn't be read, but says it is not sure", () => {
    expect(store({ sellerStatus: undefined, trial: null })).toMatchObject({ live: true });
    expect(store({ trial: null }).detail).toContain("could not be checked");
    // A seller row with no status is pending, as in the database default.
    expect(codes({ sellerStatus: null })).toEqual(["seller_not_approved"]);
  });
});

describe("trialFact", () => {
  it("shows the whole days left, rounded up, and never zero while the trial runs", () => {
    expect(trialFact(running, at)).toMatchObject({ value: "2 days", tone: "warning" });
    expect(trialFact({ state: "in_trial", endsAt: "2026-12-28T11:00:00Z" }, at)).toMatchObject({ value: "3 days", tone: "primary" });
    expect(trialFact({ state: "in_trial", endsAt: at.toISOString() }, at).value).toBe("1 day");
  });

  it("covers the other states", () => {
    expect(trialFact(activated, at).value).toBe("No limit");
    expect(trialFact(ended, at)).toMatchObject({ value: "Ended", tone: "danger" });
    expect(trialFact({ ...ended, state: "in_review" }, at).value).toBe("In review");
    expect(trialFact(null, at).value).toBe("Unknown");
  });
});
