import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { asStaff, defaultWorld, OWNER, STAFF, STORE, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Google Sheets OAuth for staff (F-09d, T8): a manager of a shared store may
 * connect it, in the OWNER's account; the signed state binds the user who
 * started it, and the callback refuses a state minted for anyone else.
 */

let world: World = defaultWorld();
const h = vi.hoisted(() => ({
  signed: [] as unknown[],
  state: null as null | { sellerId: string; storeId: string; nonce: string; userId: string },
  save: vi.fn(async () => ({ success: true })),
  exchange: vi.fn(async () => ({ ok: true, data: { refreshToken: "r", scopes: [] } })),
}));

vi.mock("@/lib/auth/require-seller.server", async () => (await import("@/lib/auth/staff-world.fixture")).staffWorldModule(() => world));
vi.mock("@/lib/integrations/google-oauth.server", () => ({
  GOOGLE_OAUTH_COOKIE_PATH: "/api/integrations/google",
  GOOGLE_OAUTH_NONCE_COOKIE: "nonce",
  googleOAuthClient: () => ({ clientId: "c", clientSecret: "s", redirectUri: "https://x/cb" }),
}));
vi.mock("@workspace/lib/integrations", () => ({ buildGoogleAuthUrl: () => "https://accounts.google.com/o", exchangeGoogleCode: h.exchange }));
vi.mock("@workspace/lib/integrations/server", () => ({
  newOAuthNonce: () => "n0nce",
  OAUTH_STATE_TTL_MS: 600_000,
  signOAuthState: (payload: unknown) => (h.signed.push(payload), "signed"),
  verifyOAuthState: () => h.state,
  nonceMatches: (a: string, b: string) => a === b,
  saveGoogleSheetsConnection: h.save,
}));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));

const start = await import("./start/route");
const callback = await import("./callback/route");

const startReq = () => new NextRequest(`https://dashboard.test/api/integrations/google/start?storeId=${STORE}`);
const callbackReq = () => {
  const req = new NextRequest("https://dashboard.test/api/integrations/google/callback?state=s&code=c");
  req.cookies.set("nonce", "n0nce");
  return req;
};
const location = (res: Response) => res.headers.get("location") ?? "";

beforeEach(() => {
  world = defaultWorld();
  h.signed = [];
  h.state = null;
  vi.clearAllMocks();
});

describe("Google OAuth start", () => {
  it("binds the owner as before", async () => {
    const res = await start.GET(startReq());
    expect(res.status).toBe(307);
    expect(h.signed).toEqual([{ sellerId: OWNER, storeId: STORE, nonce: "n0nce", userId: OWNER }]);
  });

  it("binds a manager to the owner's account and to themselves", async () => {
    asStaff(world, "manager");
    expect((await start.GET(startReq())).status).toBe(307);
    expect(h.signed).toEqual([{ sellerId: OWNER, storeId: STORE, nonce: "n0nce", userId: STAFF }]);
  });

  it("404s the other roles", async () => {
    for (const role of ["orders", "products", "website"]) {
      asStaff(world, role);
      expect((await start.GET(startReq())).status).toBe(404);
    }
    expect(h.signed).toEqual([]);
  });
});

describe("Google OAuth callback", () => {
  it("the owner connects with an owner state", async () => {
    h.state = { sellerId: OWNER, storeId: STORE, nonce: "n0nce", userId: OWNER };
    expect(location(await callback.GET(callbackReq()))).toContain("google=connected");
    expect(h.save).toHaveBeenCalledWith(OWNER, OWNER, STORE, expect.anything());
  });

  it("a manager connects with their own state, in the owner's account", async () => {
    asStaff(world, "manager");
    h.state = { sellerId: OWNER, storeId: STORE, nonce: "n0nce", userId: STAFF };
    expect(location(await callback.GET(callbackReq()))).toContain("google=connected");
    expect(h.save).toHaveBeenCalledWith(OWNER, STAFF, STORE, expect.anything());
  });

  it("rejects a state minted for another user", async () => {
    asStaff(world, "manager");
    h.state = { sellerId: OWNER, storeId: STORE, nonce: "n0nce", userId: OWNER };
    expect(location(await callback.GET(callbackReq()))).toContain("google=invalid");
    world = defaultWorld();
    h.state = { sellerId: OWNER, storeId: STORE, nonce: "n0nce", userId: STAFF };
    expect(location(await callback.GET(callbackReq()))).toContain("google=invalid");
    expect(h.exchange).not.toHaveBeenCalled();
    expect(h.save).not.toHaveBeenCalled();
  });

  it("rejects the other roles", async () => {
    for (const role of ["orders", "products", "website"]) {
      asStaff(world, role);
      h.state = { sellerId: OWNER, storeId: STORE, nonce: "n0nce", userId: STAFF };
      expect(location(await callback.GET(callbackReq()))).toContain("google=invalid");
    }
    expect(h.save).not.toHaveBeenCalled();
  });
});
