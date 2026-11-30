import { beforeEach, describe, expect, it, vi } from "vitest";

// The request identity (docs/plans/auth-calls-reduction.md step 2): claims, not
// getUser(); anything but claims with a subject reads as signed out.
const getClaims = vi.fn();
const getUser = vi.fn();
vi.mock("@/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims, getUser } }),
}));

const { sessionUserFromClaims } = await import("./session.lib");
const { getAuthResult, getSessionUser, getVerifiedSessionUser } = await import("./session.server");

const claims = {
  sub: "user-1",
  email: "seller@example.com",
  phone: "201000000000",
  user_metadata: { full_name: "Seller" },
  app_metadata: { provider: "email" },
  is_anonymous: false,
  role: "authenticated",
  aud: "authenticated",
  exp: 2_000_000_000,
  iat: 1_000_000_000,
  iss: "https://example.supabase.co/auth/v1",
  aal: "aal1",
  session_id: "s-1",
};

describe("sessionUserFromClaims", () => {
  it("maps the token's fields and nothing else", () => {
    expect(sessionUserFromClaims(claims as never)).toEqual({
      id: "user-1",
      email: "seller@example.com",
      phone: "201000000000",
      user_metadata: { full_name: "Seller" },
      app_metadata: { provider: "email" },
      is_anonymous: false,
    });
  });

  it("fills empty metadata and a missing email or phone", () => {
    expect(sessionUserFromClaims({ sub: "user-2" } as never)).toEqual({
      id: "user-2",
      email: undefined,
      phone: undefined,
      user_metadata: {},
      app_metadata: {},
      is_anonymous: false,
    });
  });

  it("returns null without a usable subject", () => {
    expect(sessionUserFromClaims(null)).toBeNull();
    expect(sessionUserFromClaims(undefined)).toBeNull();
    expect(sessionUserFromClaims({ ...claims, sub: "" } as never)).toBeNull();
    expect(sessionUserFromClaims({ ...claims, sub: "  " } as never)).toBeNull();
    expect(sessionUserFromClaims({ ...claims, sub: undefined } as never)).toBeNull();
  });
});

describe("getAuthResult", () => {
  beforeEach(() => {
    getClaims.mockReset();
    getUser.mockReset();
  });

  it("reads the user from the claims, without getUser()", async () => {
    getClaims.mockResolvedValue({ data: { claims, header: {}, signature: new Uint8Array() }, error: null });
    const result = await getAuthResult();
    expect(result.error).toBeNull();
    expect(result.data.user?.id).toBe("user-1");
    expect(await getSessionUser()).toMatchObject({ id: "user-1", email: "seller@example.com" });
    expect(getUser).not.toHaveBeenCalled();
  });

  it("treats an auth error as signed out", async () => {
    getClaims.mockResolvedValue({ data: null, error: { message: "invalid JWT" } });
    expect(await getAuthResult()).toEqual({ data: { user: null }, error: { message: "invalid JWT" } });
    expect(await getSessionUser()).toBeNull();
  });

  it("treats a thrown error as signed out", async () => {
    getClaims.mockRejectedValue(new Error("JWKS fetch failed"));
    expect(await getAuthResult()).toEqual({ data: { user: null }, error: { message: "JWKS fetch failed" } });
    expect(await getSessionUser()).toBeNull();
  });

  it("treats no session or a token without sub as signed out, with getUser()'s error", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    expect(await getAuthResult()).toEqual({ data: { user: null }, error: { message: "Auth session missing!" } });

    getClaims.mockResolvedValue({ data: { claims: { ...claims, sub: "" } }, error: null });
    expect(await getSessionUser()).toBeNull();
  });
});

describe("getVerifiedSessionUser", () => {
  beforeEach(() => {
    getClaims.mockReset();
    getUser.mockReset();
  });

  it("asks the Auth server and returns the full user", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "user-1", email_confirmed_at: "2026-01-01" } }, error: null });
    expect(await getVerifiedSessionUser()).toEqual({ id: "user-1", email_confirmed_at: "2026-01-01" });
    expect(getClaims).not.toHaveBeenCalled();
  });

  it("returns null when the Auth server refuses the session", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { message: "revoked" } });
    expect(await getVerifiedSessionUser()).toBeNull();
  });
});
