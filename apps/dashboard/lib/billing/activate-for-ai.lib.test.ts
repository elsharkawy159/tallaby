import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVATE_FOR_AI_EVENT, askToActivateForAi } from "./activate-for-ai.lib";

const answer = (body: unknown, ok = true) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok, json: async () => body })));

describe("askToActivateForAi", () => {
  const opened = vi.fn((event: Event) => event.preventDefault());

  beforeEach(() => {
    opened.mockClear();
    vi.stubGlobal("window", new EventTarget());
    window.addEventListener(ACTIVATE_FOR_AI_EVENT, opened);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens the pop-up for a seller who isn't activated", async () => {
    answer({ live: true, total: 0, notActivated: true });
    expect(await askToActivateForAi()).toBe(true);
    expect(opened).toHaveBeenCalledOnce();
  });

  it("leaves the caller's own message to an activated seller, or when credits can't be read", async () => {
    answer({ live: true, total: 0, notActivated: false });
    expect(await askToActivateForAi()).toBe(false);
    answer({ live: false });
    expect(await askToActivateForAi()).toBe(false);
    answer(null, false);
    expect(await askToActivateForAi()).toBe(false);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await askToActivateForAi()).toBe(false);
    expect(opened).not.toHaveBeenCalled();
  });

  it("says it showed nothing when no pop-up is listening", async () => {
    window.removeEventListener(ACTIVATE_FOR_AI_EVENT, opened);
    answer({ live: true, total: 0, notActivated: true });
    expect(await askToActivateForAi()).toBe(false);
  });
});
