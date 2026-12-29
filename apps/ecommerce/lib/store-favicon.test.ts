import { existsSync } from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/custom-domain-lookup", () => ({
  storeHostForSubdomain: vi.fn(async () => null),
  storeHostForCustomDomain: vi.fn(async () => null),
}));
vi.mock("@/supabase/middleware", () => ({ updateSession: vi.fn(async (_request: NextRequest, response: NextResponse) => response) }));

const { proxy, config } = await import("@/proxy");
const rewriteOf = async (host: string) =>
  (await proxy(new NextRequest(`https://${host}/favicon.ico`, { headers: { host } }))).headers.get("x-middleware-rewrite");

describe("/favicon.ico", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
  afterEach(() => vi.unstubAllEnvs());

  it("is the store's own icon on a seller's domain, and Tallaby's on Tallaby's hosts", async () => {
    expect(await rewriteOf("noor-shop.com")).toBe("https://noor-shop.com/app-icon/192.png");
    for (const host of ["www.tallaby.com", "souq.tallaby.com"]) expect(await rewriteOf(host)).toBeNull();
  });

  it("is the store's own icon on its subdomain", async () => {
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
    expect(await rewriteOf("noor.mytallaby.com")).toBe("https://noor.mytallaby.com/app-icon/192.png");
  });

  it("reaches the proxy, and is no app/ file that Next.js would link on every store page", () => {
    const pages = config.matcher.find((entry) => typeof entry === "string")!;
    expect(new RegExp(`^${pages}$`).test("/favicon.ico")).toBe(true);
    expect(existsSync("app/favicon.ico")).toBe(false);
    expect(existsSync("public/favicon.ico")).toBe(true);
  });
});
