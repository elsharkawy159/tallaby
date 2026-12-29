import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

// The proxy's session check (supabase/middleware.ts, A1 of docs/plans/dashboard-performance.md):
// getClaims() decides redirects; anything but valid claims reads as signed out.
const getClaims = vi.fn();
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims } }),
}));

const { updateSession } = await import("@/supabase/middleware");

async function run(path: string) {
  const request = new NextRequest(new URL(path, "https://dashboard.example.com"));
  const response = NextResponse.next();
  const result = await updateSession(request, response);
  return { result, response, location: result.headers.get("location") };
}

const signedIn = () => getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });

describe("updateSession", () => {
  beforeEach(() => {
    getClaims.mockReset();
  });

  it("passes a signed-in seller through", async () => {
    signedIn();
    const { result, response } = await run("/orders");
    expect(result).toBe(response);
  });

  it("sends a signed-out visitor to /login, keeping the English prefix", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    expect((await run("/orders")).location).toBe("https://dashboard.example.com/login");
    expect((await run("/en/orders")).location).toBe("https://dashboard.example.com/en/login");
  });

  it("treats an auth error or a missing sub as signed out", async () => {
    getClaims.mockResolvedValue({ data: null, error: new Error("invalid") });
    expect((await run("/orders")).location).toContain("/login");
    getClaims.mockResolvedValue({ data: { claims: {} }, error: null });
    expect((await run("/orders")).location).toContain("/login");
  });

  it("treats a thrown error (e.g. a failed JWKS fetch) as signed out", async () => {
    getClaims.mockImplementation(async () => {
      throw new TypeError("fetch failed");
    });
    expect((await run("/orders")).location).toContain("/login");
  });

  it("keeps the next param for the OAuth consent and the AI builder", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    const oauth = new URL((await run("/oauth/authorize?client_id=a")).location!);
    expect(oauth.searchParams.get("next")).toBe("/oauth/authorize?client_id=a");
    const builder = new URL((await run("/ai-builder?x=1")).location!);
    expect(builder.searchParams.get("next")).toBe("/ai-builder");
  });

  it("keeps a theme's link through the login, without the rest of its query", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    const next = async (path: string) => {
      const url = new URL((await run(path)).location!);
      return [url.pathname, url.searchParams.get("next")];
    };
    expect(await next("/themes/use?theme=vella&edition=abayas")).toEqual(["/login", "/themes/use?theme=vella&edition=abayas"]);
    expect(await next("/en/themes/use?utm_source=x&theme=vella")).toEqual(["/en/login", "/themes/use?theme=vella"]);
    expect(await next("/themes/use?theme=%2F%2Fevil.com")).toEqual(["/login", null]);
    expect(await next("/themes/use")).toEqual(["/login", null]);
    expect(await next("/themes/other?theme=vella")).toEqual(["/login", null]);
  });

  it("keeps a freelancer or service page through the login, and nothing else under /freelancers", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    const id = "4b6f2a1e-8c3d-4e5f-9a0b-1c2d3e4f5a6b";
    const next = async (path: string) => {
      const url = new URL((await run(path)).location!);
      return [url.pathname, url.searchParams.get("next")];
    };
    expect(await next(`/freelancers/${id}`)).toEqual(["/login", `/freelancers/${id}`]);
    expect(await next(`/en/freelancers/services/${id}?utm_source=x`)).toEqual(["/en/login", `/freelancers/services/${id}`]);
    for (const path of ["/freelancers", "/freelancers?q=logo", "/freelancers/nope", `/freelancers/${id}/x`, "/freelancers/%2F%2Fevil.com"]) {
      expect(await next(path), path).toEqual(["/login", null]);
    }
  });

  it("leaves public paths open when signed out", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    for (const path of ["/login", "/signup", "/signup/seller", "/roadmap", "/.well-known/oauth-authorization-server"]) {
      expect((await run(path)).location).toBeNull();
    }
  });

  it("sends a signed-in user away from /login", async () => {
    signedIn();
    expect((await run("/login")).location).toBe("https://dashboard.example.com/");
    expect((await run("/en/login")).location).toBe("https://dashboard.example.com/en");
  });
});
