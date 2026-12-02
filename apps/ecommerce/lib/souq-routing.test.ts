import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { isInternalSouqPath } from "./souq-routing";

const storeHostForSubdomain = vi.fn(async (..._args: [string]) => null);
vi.mock("@/lib/custom-domain-lookup", () => ({
  storeHostForSubdomain: (subdomain: string) => storeHostForSubdomain(subdomain),
  storeHostForCustomDomain: vi.fn(async () => null),
}));
vi.mock("@/supabase/middleware", () => ({
  updateSession: vi.fn(async (_request: NextRequest, response: NextResponse) => response),
}));

const { proxy } = await import("@/proxy");

function get(host: string, path: string) {
  return proxy(new NextRequest(new URL(`http://${host}${path}`), { headers: { host, "accept-language": "ar" } }));
}

async function shape(host: string, path: string) {
  const response = await get(host, path);
  return {
    status: response.status,
    location: response.headers.get("location"),
    rewrite: response.headers.get("x-middleware-rewrite")?.replace(/^https?:\/\/[^/]+/, "") ?? null,
    robots: response.headers.get("x-robots-tag"),
    csp: response.headers.get("content-security-policy") ?? response.headers.get("content-security-policy-report-only"),
  };
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
  storeHostForSubdomain.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isInternalSouqPath", () => {
  it("matches the segment with or without a locale", () => {
    for (const p of ["/souq-site", "/en/souq-site", "/ar/souq-site/c/x", "/souq-site/"]) expect(isInternalSouqPath(p)).toBe(true);
    for (const p of ["/souq-sites", "/c/souq-site", "/fr/souq-site", "/"]) expect(isInternalSouqPath(p)).toBe(false);
  });
});

describe("proxy on souq.<root>", () => {
  it("rewrites Arabic (unprefixed) and English (/en) to the souq-site group", async () => {
    expect(await shape("souq.tallaby.com", "/")).toMatchObject({ status: 200, rewrite: "/ar/souq-site" });
    expect((await shape("souq.tallaby.com", "/c/fashion?sort=newest")).rewrite).toBe("/ar/souq-site/c/fashion?sort=newest");
    expect((await shape("souq.tallaby.com", "/en/p/ward/scarf")).rewrite).toBe("/en/souq-site/p/ward/scarf");
    expect((await shape("souq.tallaby.com", "/en")).rewrite).toBe("/en/souq-site");
  });

  it("serves clean category, store and deals URLs from their ISR twins", async () => {
    expect((await shape("souq.tallaby.com", "/c/fashion")).rewrite).toBe("/ar/souq-site/cached/c/fashion");
    expect((await shape("souq.tallaby.com", "/en/c/fashion")).rewrite).toBe("/en/souq-site/cached/c/fashion");
    expect((await shape("souq.tallaby.com", "/s/ward")).rewrite).toBe("/ar/souq-site/cached/s/ward");
    expect((await shape("souq.tallaby.com", "/deals")).rewrite).toBe("/ar/souq-site/cached/deals");
    expect((await shape("souq.tallaby.com", "/stores")).rewrite).toBe("/ar/souq-site/cached/stores");
    expect((await shape("souq.tallaby.com", "/en/stores")).rewrite).toBe("/en/souq-site/cached/stores");
    // Parameters Souq ignores (and page=1, the default) still get the cached page.
    expect((await shape("souq.tallaby.com", "/c/fashion?utm_source=fb&fbclid=1&page=1")).rewrite).toBe(
      "/ar/souq-site/cached/c/fashion?utm_source=fb&fbclid=1&page=1",
    );
  });

  it("sends a filter, sort, page or search to the dynamic page", async () => {
    for (const query of ["sort=newest", "page=2", "min=10", "store=ward", "sale=1", "stock=1", "rating=4", "q=x"]) {
      expect((await shape("souq.tallaby.com", `/c/fashion?${query}`)).rewrite).toBe(`/ar/souq-site/c/fashion?${query}`);
    }
    expect((await shape("souq.tallaby.com", "/deals?sort=price_asc")).rewrite).toBe("/ar/souq-site/deals?sort=price_asc");
    expect((await shape("souq.tallaby.com", "/search")).rewrite).toBe("/ar/souq-site/search");
    expect((await shape("souq.tallaby.com", "/stores?dept=fashion")).rewrite).toBe("/ar/souq-site/stores?dept=fashion");
    expect((await shape("souq.tallaby.com", "/stores?page=2")).rewrite).toBe("/ar/souq-site/stores?page=2");
    expect((await shape("souq.tallaby.com", "/c/a/b")).rewrite).toBe("/ar/souq-site/c/a/b");
  });

  it("404s a public request for a cached twin path", async () => {
    for (const path of ["/cached", "/cached/c/fashion", "/en/cached/deals"]) {
      expect((await shape("souq.tallaby.com", path)).status).toBe(404);
    }
    expect((await shape("souq.tallaby.com", "/cachedx")).rewrite).toBe("/ar/souq-site/cachedx");
  });

  it("redirects the /ar prefix to the unprefixed address (308), keeping the query", async () => {
    expect(await shape("souq.tallaby.com", "/ar/c/fashion?x=1")).toMatchObject({ status: 308 });
    expect((await shape("souq.tallaby.com", "/ar/c/fashion?x=1")).location).toMatch(/\/c\/fashion\?x=1$/);
    expect((await shape("souq.tallaby.com", "/ar")).location).toMatch(/\/$/);
  });

  it("sends no X-Robots-Tag (the page meta decides, F-118g) and no storefront CSP", async () => {
    for (const path of ["/", "/en/c/x", "/ar/c/x", "/c/x?sort=newest", "/robots.txt", "/sitemap.xml"]) {
      const result = await shape("souq.tallaby.com", path);
      expect(result.robots).toBeNull();
      expect(result.csp).toBeNull();
    }
  });

  it("serves its own robots.txt and sitemap.xml", async () => {
    expect(await shape("souq.tallaby.com", "/robots.txt")).toMatchObject({ status: 200, rewrite: "/ar/souq-site/robots.txt" });
    expect(await shape("souq.tallaby.com", "/sitemap.xml")).toMatchObject({ status: 200, rewrite: "/ar/souq-site/sitemap-index" });
  });

  it("404s the crawl routes under another path", async () => {
    for (const path of ["/sitemap-index", "/en/robots.txt", "/en/sitemap.xml", "/en/sitemap-index"]) {
      expect((await shape("souq.tallaby.com", path)).status).toBe(404);
    }
  });

  it("never looks up a store", async () => {
    await get("souq.tallaby.com", "/c/fashion");
    await get("souq.tallaby.com", "/ar/c/fashion");
    expect(storeHostForSubdomain).not.toHaveBeenCalled();
  });
});

describe("souk alias", () => {
  it("redirects to souq.<root> (308) with path and query", async () => {
    expect(await shape("souk.tallaby.com", "/x?y=1")).toMatchObject({ status: 308, location: "https://souq.tallaby.com/x?y=1" });
  });
});

describe("crawl files on other hosts", () => {
  it("keeps tallaby.com's own robots.txt and sitemap.xml", async () => {
    for (const path of ["/robots.txt", "/sitemap.xml"]) {
      const result = await shape("tallaby.com", path);
      expect(result.status).toBe(200);
      expect(result.rewrite ?? "").not.toMatch(/souq-site/);
    }
  });

  it("keeps a store host's own crawl files", async () => {
    expect((await shape("ward.tallaby.com", "/robots.txt")).rewrite).toBe("/ar/storefront/ward/robots.txt");
    expect((await shape("ward.tallaby.com", "/sitemap.xml")).rewrite).toBe("/ar/storefront/ward/sitemap-index");
  });
});

describe("the internal route stays unreachable elsewhere", () => {
  it("404s on tallaby.com", async () => {
    expect((await shape("tallaby.com", "/souq-site")).status).toBe(404);
    expect((await shape("tallaby.com", "/en/souq-site/c/x")).status).toBe(404);
  });

  it("does not expose it on a store host", async () => {
    const result = await shape("ward.tallaby.com", "/souq-site");
    expect(result.rewrite ?? "").not.toMatch(/^\/(?:ar|en)\/souq-site/);
  });
});

describe("the cart handoff (F-118e)", () => {
  it("serves Souq's /go on the Souq host only", async () => {
    expect((await shape("souq.tallaby.com", "/go?s=ward&p=x&q=1")).rewrite).toBe("/ar/souq-site/go?s=ward&p=x&q=1");
    expect((await shape("souq.tallaby.com", "/en/go?s=ward&p=x")).rewrite).toBe("/en/souq-site/go?s=ward&p=x");
    const store = await shape("ward.tallaby.com", "/go?s=ward&p=x");
    expect(store.rewrite ?? "").not.toContain("souq-site");
  });

  it("serves /souq/add on a store host only, never on the Souq host or tallaby.com", async () => {
    expect((await shape("ward.tallaby.com", "/souq/add?t=a.b")).rewrite).toBe("/ar/storefront/ward/souq/add?t=a.b");
    expect((await shape("souq.tallaby.com", "/souq/add?t=a.b")).rewrite).toBe("/ar/souq-site/souq/add?t=a.b");
    const platform = await shape("tallaby.com", "/souq/add?t=a.b");
    expect(platform.rewrite ?? "").not.toContain("storefront");
    expect((await shape("tallaby.com", "/ar/storefront/ward/souq/add?t=a.b")).status).toBe(404);
  });
});
