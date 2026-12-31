import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { isStoresIndexRequest, serializeStoresIndex } from "./stores-index.lib";

vi.mock("@/lib/custom-domain-lookup", () => ({
  renamedStoreHost: async () => null,
  storeHostForSubdomain: vi.fn(async () => null),
  storeHostForCustomDomain: vi.fn(async () => null),
}));
vi.mock("@/supabase/middleware", () => ({
  updateSession: vi.fn(async (_request: NextRequest, response: NextResponse) => response),
}));

const { proxy } = await import("@/proxy");

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
  vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isStoresIndexRequest", () => {
  it("is only stores.<store root>/sitemap.xml", () => {
    expect(isStoresIndexRequest("stores.mytallaby.com", "/sitemap.xml")).toBe(true);
    for (const [host, path] of [
      ["stores.mytallaby.com", "/"],
      ["stores.mytallaby.com", "/robots.txt"],
      ["faster.mytallaby.com", "/sitemap.xml"],
      ["mytallaby.com", "/sitemap.xml"],
      ["stores.tallaby.com", "/sitemap.xml"],
      ["stores.mytallaby.com.evil.com", "/sitemap.xml"],
      [null, "/sitemap.xml"],
    ] as const) {
      expect(isStoresIndexRequest(host, path), `${host}${path}`).toBe(false);
    }
  });
});

describe("the proxy", () => {
  const get = (host: string, path: string) => proxy(new NextRequest(new URL(`http://${host}${path}`), { headers: { host } }));
  const rewriteOf = (response: NextResponse) => response.headers.get("x-middleware-rewrite")?.replace(/^https?:\/\/[^/]+/, "") ?? null;

  it("answers stores.<store root>/sitemap.xml with the stores index", async () => {
    expect(rewriteOf(await get("stores.mytallaby.com", "/sitemap.xml"))).toBe("/api/stores-sitemap");
  });

  it("leaves a store's own sitemap and the host's other paths as they were", async () => {
    expect(rewriteOf(await get("faster.mytallaby.com", "/sitemap.xml"))).toBe("/ar/storefront/faster/sitemap-index");
    expect(rewriteOf(await get("stores.mytallaby.com", "/robots.txt"))).toBeNull();
  });
});

describe("serializeStoresIndex", () => {
  it("lists each store's own sitemap with its last change", () => {
    const xml = serializeStoresIndex([
      { subdomain: "faster", lastModified: "2026-12-27T10:00:00Z" },
      { subdomain: "sofra", lastModified: null },
    ]);
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("<loc>https://faster.mytallaby.com/sitemap.xml</loc>\n<lastmod>2026-12-27T10:00:00Z</lastmod>");
    expect(xml).toContain("<loc>https://sofra.mytallaby.com/sitemap.xml</loc>\n</sitemap>");
    // This host has no /sitemap.xsl: naming one would show people a blank page.
    expect(xml).not.toContain("xml-stylesheet");
  });
});
