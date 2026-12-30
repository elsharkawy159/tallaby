import { beforeEach, describe, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({ user: "a" as string | null, answer: {} as object, settingsFail: false }));
const calls = vi.hoisted(() => ({ joinPartners: vi.fn(), updatePartnerSettings: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/auth/session.server", () => ({ sessionUserId: async () => now.user }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/i18n/navigation", () => ({ redirect: calls.redirect }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/partners/server", () => ({
  joinPartners: calls.joinPartners.mockImplementation(async () => now.answer),
  updatePartnerSettings: calls.updatePartnerSettings.mockImplementation(async () => {
    if (now.settingsFail) throw new Error("database");
  }),
}));

import { join } from "./join";

const INPUT = { name: "Mona", phone: "01012345678", acceptTerms: true };

describe("join", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.clearAllMocks();
    Object.assign(now, { user: "a", answer: { success: true }, settingsFail: false });
  });

  it("joins the person of the session, saves the page's language and opens the dashboard", async () => {
    await join(INPUT);
    expect(calls.joinPartners).toHaveBeenCalledWith("a", INPUT);
    expect(calls.updatePartnerSettings).toHaveBeenCalledWith("a", { locale: "en" });
    expect(calls.redirect).toHaveBeenCalledWith({ href: "/overview", locale: "en" });
  });

  it("opens the dashboard also when the language wasn't saved", async () => {
    now.settingsFail = true;
    await join(INPUT);
    expect(calls.redirect).toHaveBeenCalled();
  });

  it.each(["invalid_input", "not_open", "closed"])("says %s and changes nothing else", async (error) => {
    now.answer = { success: false, error };
    expect(await join(INPUT)).toEqual({ error });
    expect(calls.updatePartnerSettings).not.toHaveBeenCalled();
    expect(calls.redirect).not.toHaveBeenCalled();
  });

  it("asks nothing of the database when signed out", async () => {
    now.user = null;
    expect(await join(INPUT)).toEqual({ error: "signed_out" });
    expect(calls.joinPartners).not.toHaveBeenCalled();
  });
});
