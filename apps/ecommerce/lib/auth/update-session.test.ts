import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

// The storefront proxy's session step (supabase/middleware.ts): which auth
// call each path makes, and that the redirects are unchanged.
const auth = {
  getClaims: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
};
const createServerClient = vi.fn((_url: string, _key: string, _options: unknown) => ({ auth }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (url: string, key: string, options: unknown) => createServerClient(url, key, options),
}));

const { updateSession } = await import("@/supabase/middleware");

const SUB = "11111111-1111-4111-8111-111111111111";

function signedIn(metadata: Record<string, unknown> = {}) {
  auth.getClaims.mockResolvedValue({
    data: { claims: { sub: SUB, role: "authenticated", user_metadata: metadata }, header: {}, signature: new Uint8Array() },
    error: null,
  });
}

function signedOut() {
  auth.getClaims.mockResolvedValue({ data: null, error: null });
}

async function run(path: string, cookies: Record<string, string> = {}) {
  const request = new NextRequest(`https://shop.tallaby.com${path}`, {
    headers: {
      host: "shop.tallaby.com",
      cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; "),
    },
  });
  return updateSession(request, NextResponse.next());
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
});

describe("updateSession", () => {
  it("tags the client for Supabase's logs", async () => {
    signedOut();
    await run("/");
    const options = createServerClient.mock.calls[0]?.[2] as { global?: { headers?: Record<string, string> } };
    expect(options.global?.headers?.["x-client-info"]).toBe("tallaby-ecommerce");
  });

  it("only refreshes the session on paths that decide nothing", async () => {
    signedIn();
    const response = await run("/products/abc");
    expect(auth.getSession).toHaveBeenCalledTimes(1);
    expect(auth.getClaims).not.toHaveBeenCalled();
    expect(auth.getUser).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBeNull();
  });

  it("keeps the visitor on the page when the refresh throws", async () => {
    auth.getSession.mockRejectedValue(new Error("network"));
    const response = await run("/");
    expect(response.headers.get("location")).toBeNull();
  });

  it("sends a signed-in user away from /auth, keeping the locale prefix", async () => {
    signedIn();
    const response = await run("/en/auth");
    expect(auth.getClaims).toHaveBeenCalledTimes(1);
    expect(auth.getUser).not.toHaveBeenCalled();
    expect(new URL(response.headers.get("location")!).pathname).toBe("/en");
  });

  it("sends a signed-in seller from /onboarding to the dashboard", async () => {
    signedIn({ is_seller: true });
    const response = await run("/onboarding");
    expect(response.headers.get("location")).toBe("https://dashboard.tallaby.com/");
  });

  it("leaves a signed-in customer on /onboarding", async () => {
    signedIn();
    const response = await run("/onboarding");
    expect(response.headers.get("location")).toBeNull();
  });

  it("sends a signed-out visitor without a guest cookie from /profile to /auth", async () => {
    signedOut();
    const response = await run("/profile/orders");
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/auth");
    expect(location.searchParams.get("redirect")).toBe("/profile/orders");
  });

  it("lets a guest (guest_uid cookie) into /profile", async () => {
    signedOut();
    const response = await run("/profile", { guest_uid: "abc" });
    expect(response.headers.get("location")).toBeNull();
  });

  it("treats a claims error or a thrown error as signed out", async () => {
    auth.getClaims.mockResolvedValueOnce({ data: null, error: new Error("bad jwt") });
    expect(new URL((await run("/profile")).headers.get("location")!).pathname).toBe("/auth");
    auth.getClaims.mockRejectedValueOnce(new Error("jwks fetch failed"));
    expect(new URL((await run("/profile")).headers.get("location")!).pathname).toBe("/auth");
  });

  it("lets a signed-in user into /profile and leaves signed-out visitors on /auth", async () => {
    signedIn();
    expect((await run("/profile")).headers.get("location")).toBeNull();
    signedOut();
    expect((await run("/auth")).headers.get("location")).toBeNull();
  });
});
