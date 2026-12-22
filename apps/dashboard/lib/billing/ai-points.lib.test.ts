import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_POINTS_ADDED_EVENT, AI_POINTS_EVENT, aiPointsOffer, announceAiPoints, askForAiPoints } from "./ai-points.lib";

const answer = (body: unknown, ok = true) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok, json: async () => body })));

describe("aiPointsOffer", () => {
  it("asks a seller who never topped up to do it first, whatever the balance", () => {
    expect(aiPointsOffer({ notActivated: true, walletPiastres: 0 }).mode).toBe("activate");
    expect(aiPointsOffer({ notActivated: true, walletPiastres: 90000 }).mode).toBe("activate");
  });

  it("sells points only while the wallet pays for a pack", () => {
    expect(aiPointsOffer({ notActivated: false, walletPiastres: 5000 })).toEqual({ mode: "buy", walletPiastres: 5000 });
    for (const walletPiastres of [4999, 0, -50]) expect(aiPointsOffer({ notActivated: false, walletPiastres }).mode).toBe("topUp");
  });

  it("carries when the weekly credits come back, for the pop-up's reset line", () => {
    const resetsAt = "2026-12-25T22:00:00.000Z";
    expect(aiPointsOffer({ notActivated: false, walletPiastres: 0, resetsAt })).toEqual({ mode: "topUp", walletPiastres: 0, resetsAt });
    expect(aiPointsOffer({ notActivated: false, walletPiastres: 5000, resetsAt }).resetsAt).toBe(resetsAt);
  });
});

describe("askForAiPoints", () => {
  const opened = vi.fn((event: Event) => event.preventDefault());

  beforeEach(() => {
    opened.mockClear();
    vi.stubGlobal("window", new EventTarget());
    window.addEventListener(AI_POINTS_EVENT, opened);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens the pop-up with the offer that fits the seller", async () => {
    answer({ live: true, total: 0, notActivated: true, walletPiastres: 0 });
    expect(await askForAiPoints()).toBe(true);
    answer({ live: true, total: 0, notActivated: false, walletPiastres: 45000 });
    expect(await askForAiPoints()).toBe(true);
    expect(opened.mock.calls.map(([event]) => (event as CustomEvent).detail.mode)).toEqual(["activate", "buy"]);
  });

  it("leaves the caller's own message when points don't apply or can't be read", async () => {
    answer({ live: false });
    expect(await askForAiPoints()).toBe(false);
    answer(null, false);
    expect(await askForAiPoints()).toBe(false);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await askForAiPoints()).toBe(false);
    expect(opened).not.toHaveBeenCalled();
  });

  it("says it showed nothing when no pop-up is listening", async () => {
    window.removeEventListener(AI_POINTS_EVENT, opened);
    answer({ live: true, total: 0, notActivated: true, walletPiastres: 0 });
    expect(await askForAiPoints()).toBe(false);
  });

  it("tells the open screen the new total after a purchase", async () => {
    const added = vi.fn();
    window.addEventListener(AI_POINTS_ADDED_EVENT, (event) => added((event as CustomEvent<number>).detail));
    answer({ live: true, total: 300, notActivated: false, walletPiastres: 150 });
    await announceAiPoints();
    expect(added).toHaveBeenCalledExactlyOnceWith(300);
  });
});
