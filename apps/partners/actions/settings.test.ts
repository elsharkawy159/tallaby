import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthUnreachable } from "@/lib/auth/unreachable.lib";

const now = vi.hoisted(() => ({ user: "a" as string | null, outage: false, partner: {} as object | null, saved: true }));
const calls = vi.hoisted(() => ({ updatePartnerSettings: vi.fn() }));
vi.mock("@/lib/auth/session.server", () => ({
  sessionUserId: async () => {
    if (now.outage) throw new AuthUnreachable();
    return now.user;
  },
  freshUserId: async () => now.user,
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/partners/server", () => ({
  getPartner: async () => now.partner,
  updatePartnerSettings: calls.updatePartnerSettings.mockImplementation(async () => ({ success: now.saved })),
}));

import { saveSettings } from "./settings";

const active = { status: "active", termsAccepted: true };

describe("saveSettings", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.clearAllMocks();
    Object.assign(now, { user: "a", outage: false, partner: active, saved: true });
  });

  it("saves for the partner of the session, a suspended one too", async () => {
    expect(await saveSettings({ name: "Mona", partnerId: "someone-else" } as { name: string })).toEqual({ error: null });
    now.partner = { ...active, status: "suspended" };
    expect(await saveSettings({ emailPayouts: false })).toEqual({ error: null });
    expect(calls.updatePartnerSettings.mock.calls.map(([id]) => id)).toEqual(["a", "a"]);
  });

  it.each([
    ["signed_out", { user: null }],
    ["closed", { partner: { ...active, status: "closed" } }],
    ["unavailable", { outage: true }],
  ])("answers %s and saves nothing", async (error, state) => {
    Object.assign(now, state);
    expect(await saveSettings({ name: "Mona" })).toEqual({ error });
    expect(calls.updatePartnerSettings).not.toHaveBeenCalled();
  });

  it("says when the input was refused", async () => {
    now.saved = false;
    expect(await saveSettings({ name: "" })).toEqual({ error: "invalid_input" });
  });
});
