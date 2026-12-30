import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, type NextResponse } from "next/server";
import { isInternalAffiliatePath } from "./affiliate-routing";

const storeHostForSubdomain = vi.fn(async (..._args: [string]) => null);
vi.mock("@/lib/custom-domain-lookup", () => ({
  storeHostForSubdomain: (subdomain: string) => storeHostForSubdomain(subdomain),
  storeHostForCustomDomain: vi.fn(async () => null),
}));
vi.mock("@/supabase/middleware", () => ({ updateSession: vi.fn(async (_request: NextRequest, response: NextResponse) => response) }));

const { proxy } = await import("@/proxy");

async function shape(host: string, path: string) {
  const response = await proxy(new NextRequest(new URL(`http://${host}${path}`), { headers: { host } }));
  return {
    status: response.status,
    location: response.headers.get("location"),
    rewrite: response.headers.get("x-middleware-rewrite")?.replace(/^https?:\/\/[^/]+/, "") ?? null,
    robots: response.headers.get("x-robots-tag"),
    cache: response.headers.get("cache-control"),
  };
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
  storeHostForSubdomain.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("proxy on affiliate.<root>", () => {
  it("shows the page in Arabic and English, never indexed or cached", async () => {
    const secret = { status: 200, robots: "noindex, nofollow", cache: "private, no-store" };
    expect(await shape("affiliate.tallaby.com", "/")).toMatchObject({ ...secret, rewrite: "/ar/affiliate-site" });
    expect(await shape("affiliate.tallaby.com", "/en")).toMatchObject({ ...secret, rewrite: "/en/affiliate-site" });
    expect(await shape("affiliate.tallaby.com", "/ar")).toMatchObject({ status: 308, location: "http://affiliate.tallaby.com/" });
    expect(storeHostForSubdomain).not.toHaveBeenCalled();
  });

  it("has no other page, and the internal path is reachable nowhere", async () => {
    for (const path of ["/cart", "/en/orders", "/affiliate-site", "/en/affiliate-site"]) expect((await shape("affiliate.tallaby.com", path)).status).toBe(404);
    expect((await shape("account.tallaby.com", "/ar/affiliate-site")).rewrite).toBeNull();
  });
});

it("knows its internal path", () => {
  for (const path of ["/affiliate-site", "/ar/affiliate-site", "/en/affiliate-site/x"]) expect(isInternalAffiliatePath(path)).toBe(true);
  for (const path of ["/", "/affiliate-sites", "/p/affiliate-site"]) expect(isInternalAffiliatePath(path)).toBe(false);
});
