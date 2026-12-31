import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Google's answer for somebody who came from the page of an invite (ROADMAP.md F-202d). */
const mocks = vi.hoisted(() => ({ jar: new Map<string, string>(), exchange: vi.fn(), complete: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (mocks.jar.has(name) ? { name, value: mocks.jar.get(name) } : undefined),
    set: (name: string, value: string) => void mocks.jar.set(name, value),
    delete: (name: string) => void mocks.jar.delete(name),
  }),
}));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchange, getUser: async () => ({ data: { user: null } }) } }) }));
vi.mock("@/components/marketing/signup/signup-complete.server", () => ({ completeSignup: mocks.complete }));

const land = async (query: string) => {
  const { GET } = await import("@/app/api/auth/signup-callback/route");
  const answer = await GET(new NextRequest(`https://www.tallaby.com/api/auth/signup-callback${query}`));
  return new URL(answer.headers.get("location")!);
};

describe("back from Google to an invite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.jar.clear();
    mocks.exchange.mockResolvedValue({ error: null });
  });

  it.each([
    ["ar", "/invite/back"],
    ["en", "/en/invite/back"],
  ])("signs in and goes back in %s, without making a store", async (invite, path) => {
    mocks.jar.set("tallaby_signup_hint", JSON.stringify({ invite }));
    const to = await land("?from=google&code=c");
    expect([to.pathname, to.search]).toEqual([path, ""]);
    expect(mocks.exchange).toHaveBeenCalledWith("c");
    expect(mocks.complete).not.toHaveBeenCalled();
    // Only once: the next sign-up in this browser is an ordinary one.
    expect(mocks.jar.has("tallaby_signup_hint")).toBe(false);
  });

  it("goes back and says so when Google was closed or refused, or can't be reached", async () => {
    const answers = [
      ["?from=google&error=access_denied", () => {}],
      ["?from=google&code=old", () => mocks.exchange.mockResolvedValue({ error: new Error("used") })],
      ["?from=google&code=c", () => mocks.exchange.mockRejectedValue(new Error("no answer"))],
    ] as const;
    for (const [query, prepare] of answers) {
      mocks.jar.set("tallaby_signup_hint", JSON.stringify({ invite: "en" }));
      prepare();
      const to = await land(query);
      expect([to.pathname, to.search], query).toEqual(["/en/invite/back", "?google=unfinished"]);
    }
  });

  it("the link of an ordinary sign-up finishes that sign-up, although they left an invite for Google before", async () => {
    mocks.jar.set("tallaby_signup_hint", JSON.stringify({ invite: "ar" }));
    expect((await land("?code=c")).pathname).not.toContain("invite");
    expect(mocks.exchange).toHaveBeenCalledWith("c");
  });

  it("an ordinary sign-up isn't touched", async () => {
    for (const query of ["?code=c", "?from=google&code=c"]) expect((await land(query)).pathname).not.toContain("invite");
  });
});
