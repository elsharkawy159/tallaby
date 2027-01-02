import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Where the callback sends a seller who came for a theme (themes.tallaby.com, F-122c).
const mocks = vi.hoisted(() => ({
  exchange: vi.fn(),
  getUser: vi.fn(),
  sellerRows: vi.fn(),
  completeSignup: vi.fn(),
  intentFromMetadata: vi.fn(),
  userHasSharedStores: vi.fn(),
  noteSignIn: vi.fn(),
}));
vi.mock("@/lib/staff/memberships.server", () => ({ userHasSharedStores: mocks.userHasSharedStores }));
vi.mock("@/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchange, getUser: mocks.getUser } }),
}));
vi.mock("@workspace/db", () => ({
  db: { select: () => ({ from: () => ({ where: () => ({ limit: mocks.sellerRows }) }) }) },
  eq: vi.fn(),
  sellers: {},
}));
vi.mock("@workspace/lib/notifications/server", () => ({ noteSignIn: mocks.noteSignIn }));
vi.mock("@/app/[locale]/signup/signup-complete.server", () => ({
  completeSignup: mocks.completeSignup,
  signupIntentFromMetadata: mocks.intentFromMetadata,
}));
vi.mock("@/app/[locale]/signup/signup-intent.server", () => ({ readSignupIntentCookie: async () => null }));

const { GET } = await import("./route");

const THEME = "/themes/use?theme=vella&edition=abayas";

async function land(query: Record<string, string>, locale?: string) {
  const request = new NextRequest(`https://dashboard.example.com/api/auth/callback?${new URLSearchParams(query)}`, {
    headers: { host: "dashboard.example.com", ...(locale && { cookie: `locale=${locale}` }) },
  });
  const url = new URL((await GET(request)).headers.get("location")!);
  return { path: url.pathname, next: url.searchParams.get("next"), url: url.pathname + url.search };
}

describe("auth callback with a theme", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.exchange.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    mocks.sellerRows.mockResolvedValue([]);
    mocks.intentFromMetadata.mockReturnValue(null);
    mocks.userHasSharedStores.mockResolvedValue(false);
  });

  it("opens the dashboard for a user with no seller account but stores shared with them (F-09c)", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1", email: "a@b.co" } }, error: null });
    mocks.userHasSharedStores.mockResolvedValue(true);
    expect((await land({ code: "c", next: "/" })).path).toBe("/");
    expect(mocks.userHasSharedStores).toHaveBeenCalledWith("u1", "a@b.co");
  });

  it("takes an existing seller (Google sign-in) to the theme, in their language", async () => {
    mocks.sellerRows.mockResolvedValue([{ id: "u1" }]);
    expect((await land({ code: "c", next: THEME })).url).toBe(THEME);
    expect((await land({ code: "c", next: THEME }, "en")).url).toBe(`/en${THEME}`);
    // The admin hears of the sign-in (F-215).
    expect(mocks.noteSignIn).toHaveBeenLastCalledWith(expect.any(Function), "dashboard", "u1");
  });

  it("takes a new account (Google or a confirmed email) to the store step, keeping the theme", async () => {
    expect(await land({ code: "c", next: THEME })).toMatchObject({ path: "/signup", next: THEME });
  });

  it("opens the theme once a pending signup becomes a store", async () => {
    mocks.intentFromMetadata.mockReturnValue({ subdomain: "a", phone: "1" });
    mocks.completeSignup.mockResolvedValue({ success: true, signup: "email" });
    expect((await land({ code: "c", next: THEME })).url).toBe(`${THEME}&welcome=1&signup=email`);
    mocks.completeSignup.mockResolvedValue({ success: false, error: "taken" });
    expect(await land({ code: "c", next: THEME })).toMatchObject({ path: "/signup", next: THEME });
  });

  it("keeps the theme on the login page when the link was opened in another browser", async () => {
    mocks.exchange.mockResolvedValue({ error: new Error("no code verifier") });
    expect(await land({ code: "c", next: THEME })).toMatchObject({ path: "/login", next: THEME });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect((await land({ type: "signup", token_hash: "t", next: THEME })).url).toContain("/login?verified=true&next=");
    expect(await land({ error: "access_denied", next: THEME })).toMatchObject({ path: "/login", next: THEME });
  });

  it("drops any other target on the way to login or signup", async () => {
    expect((await land({ code: "c", next: "//evil.com" })).url).toBe("/signup");
    expect((await land({ code: "c", next: "/themes/use?theme=vella&next=//evil.com" })).url).toBe("/signup");
    mocks.exchange.mockResolvedValue({ error: new Error("x") });
    expect((await land({ code: "c", next: "/orders" })).url).toBe("/login");
  });
});

describe("auth callback with the password reset link", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.exchange.mockResolvedValue({ error: null });
    mocks.sellerRows.mockResolvedValue([]);
  });

  it("opens the set-a-new-password page, even for an account with no seller row", async () => {
    expect((await land({ code: "c", next: "/reset-password" })).url).toBe("/reset-password");
    expect(mocks.completeSignup).not.toHaveBeenCalled();
  });

  it("sends an expired or used link to sign in with an explanation, not a success message", async () => {
    mocks.exchange.mockResolvedValue({ error: new Error("expired") });
    expect((await land({ code: "c", next: "/reset-password" })).url).toBe("/login?reset=expired");
  });
});
