import { beforeEach, describe, expect, it, vi } from "vitest";

const { getWelcomeGiftWatch, getBillingState } = vi.hoisted(() => ({
  getWelcomeGiftWatch: vi.fn(),
  getBillingState: vi.fn(),
}));

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@workspace/lib/store-wallet/server", () => ({ getWelcomeGiftWatch }));
// The layout reads the 60 s display memo (getBillingStateForDisplay); the mock stands in for it.
vi.mock("@workspace/lib/billing/server", () => ({ getBillingStateForDisplay: getBillingState }));

import { loadWelcomeGiftWatch } from "./welcome-gift.data";

const unseen = { state: "unseen", amount: "100.00", expiresAt: "2026-12-01" } as const;

describe("loadWelcomeGiftWatch", () => {
  beforeEach(() => vi.resetAllMocks());

  it("keeps the pop-up while the USD switch is off", async () => {
    getWelcomeGiftWatch.mockResolvedValue(unseen);
    getBillingState.mockResolvedValue({ billingLive: false });
    expect(await loadWelcomeGiftWatch("s")).toEqual(unseen);
  });

  it("hides the pop-up once the USD switch is on", async () => {
    getWelcomeGiftWatch.mockResolvedValue({ state: "pending" });
    getBillingState.mockResolvedValue({ billingLive: true });
    expect(await loadWelcomeGiftWatch("s")).toEqual({ state: "none" });
  });

  it("keeps today's behaviour if the billing read fails", async () => {
    getWelcomeGiftWatch.mockResolvedValue(unseen);
    getBillingState.mockRejectedValue(new Error("no table"));
    expect(await loadWelcomeGiftWatch("s")).toEqual(unseen);
  });

  // Billing is read once per request anyway; once the gift has ended the gift row isn't read.
  it("skips the gift read once the USD switch is on", async () => {
    getBillingState.mockResolvedValue({ billingLive: true });
    expect(await loadWelcomeGiftWatch("s")).toEqual({ state: "none" });
    expect(getWelcomeGiftWatch).not.toHaveBeenCalled();
  });

  it("shows nothing when the gift read fails", async () => {
    getBillingState.mockResolvedValue({ billingLive: false });
    getWelcomeGiftWatch.mockRejectedValue(new Error("no column"));
    expect(await loadWelcomeGiftWatch("s")).toEqual({ state: "none" });
  });
});
