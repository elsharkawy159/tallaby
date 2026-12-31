import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { WHOLE_PAGE_AGENT } from "./storefront-routing";
import { accountOwnRoute, isPlatformSitePath, noStoreResponse, platformSiteOf, strayPlatformResponse } from "./platform-site-routing";

/** Every store here sells "bag" and "rose" only. */
const storeProductAt = vi.hoisted(() => vi.fn(async (key: string) => (/\/(?:bag|rose)$/.test(key) ? true : null)));

// The proxy's database lookups and Supabase session refresh are not what these tests cover.
vi.mock("@/lib/custom-domain-lookup", () => ({
  renamedStoreHost: async () => null,
  storeHostForSubdomain: vi.fn(async () => null),
  // faster-eg.com is stored as the apex (today's rows); www.ward-eg.com is a
  // store kept on its www. host (a DNS host with no apex ALIAS).
  storeHostForCustomDomain: vi.fn(async (domain: string) =>
    domain === "faster-eg.com"
      ? { subdomain: "faster", customDomain: "faster-eg.com", defaultLocale: "ar", locales: ["ar", "en"] }
      : domain === "www.ward-eg.com"
        ? { subdomain: "ward", customDomain: "www.ward-eg.com", defaultLocale: "ar", locales: ["ar", "en"] }
        : null,
  ),
  storeProductAt,
}));
vi.mock("@/supabase/middleware", () => ({
  updateSession: vi.fn(async (_request: NextRequest, response: NextResponse) => response),
}));

const { proxy } = await import("@/proxy");

const MARKETING = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";

function get(host: string, path: string, headers: Record<string, string> = {}) {
  return proxy(new NextRequest(new URL(`http://${host}${path}`), { headers: { host, "accept-language": "ar", ...headers } }));
}

/** Everything a test compares: status, where it goes, what it rewrites to and the robots header. */
async function shape(host: string, path: string) {
  const response = await get(host, path);
  return {
    status: response.status,
    location: response.headers.get("location"),
    // The rewrite keeps the request host; compare the path it goes to.
    rewrite: response.headers.get("x-middleware-rewrite")?.replace(/^https?:\/\/[^/]+/, "") ?? null,
    next: response.headers.get("x-middleware-next"),
    robots: response.headers.get("x-robots-tag"),
  };
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("platformSiteOf / isPlatformSitePath", () => {
  it("knows only account.<root> and preview.<root>", () => {
    expect(platformSiteOf("account.tallaby.com")).toBe("account");
    expect(platformSiteOf("preview.tallaby.com")).toBe("preview");
    for (const host of ["tallaby.com", "www.tallaby.com", "glow.tallaby.com", "faster-eg.com", "localhost:3000", null]) {
      expect(platformSiteOf(host)).toBeNull();
    }
  });

  it("allows the account pages with or without a locale prefix", () => {
    for (const path of ["/auth", "/en/auth", "/ar/auth", "/cart", "/cart/checkout", "/en/cart/checkout/payment", "/orders/abc", "/profile", "/profile/wallet", "/en/profile/orders", "/returns", "/shipping", "/payment", "/cookies", "/en/cookies"]) {
      expect(isPlatformSitePath("account", path)).toBe(true);
    }
    for (const path of ["/", "/en", "/pricing", "/authx", "/cartoon", "/template-preview/sage", "/robots.txt", "/sitemap.xml", "/fr/auth"]) {
      expect(isPlatformSitePath("account", path)).toBe(false);
    }
  });

  it("allows the preview pages with or without a locale prefix", () => {
    for (const path of ["/template-preview/sage", "/en/template-preview/sage/about", "/dev-library", "/en/dev-library/section/x", "/whatsapp-messages", "/en/whatsapp-messages"]) {
      expect(isPlatformSitePath("preview", path)).toBe(true);
    }
    for (const path of ["/", "/auth", "/templates", "/template-previews/sage.ar.webp", "/robots.txt"]) {
      expect(isPlatformSitePath("preview", path)).toBe(false);
    }
  });
});

describe("proxy on the reserved subdomains", () => {
  it("serves the account pages, marked noindex", async () => {
    expect(await shape("account.tallaby.com", "/auth")).toMatchObject({ status: 200, location: null, rewrite: "/ar/auth", robots: "noindex, nofollow" });
    expect((await shape("account.tallaby.com", "/en/profile/wallet")).robots).toBe("noindex, nofollow");
  });

  it("sends other account paths to tallaby.com (308, noindex), keeping the query", async () => {
    expect(await shape("account.tallaby.com", "/pricing?x=1")).toMatchObject({ status: 308, location: `${MARKETING}/pricing?x=1`, robots: "noindex, nofollow" });
    expect(await shape("account.tallaby.com", "/")).toMatchObject({ status: 308, location: `${MARKETING}/` });
    // Its own robots.txt (app/robots.ts) keeps crawlers off the download links (F-108c).
    expect(await shape("account.tallaby.com", "/robots.txt")).toMatchObject({ status: 200, next: "1", location: null, robots: "noindex, nofollow" });
    expect(await shape("account.tallaby.com", "/template-preview/sage")).toMatchObject({ status: 308 });
  });

  it("passes the download page straight to its route on account.<root> only (F-108c)", async () => {
    const token = "a".repeat(64);
    for (const path of [`/d/${token}`, `/d/${token}?lang=en`]) {
      expect(await shape("account.tallaby.com", path)).toMatchObject({ status: 200, next: "1", location: null, rewrite: null });
    }
    expect(accountOwnRoute("account", `/d/${token}`)).toBe("download");
    expect(accountOwnRoute("account", "/robots.txt")).toBe("robots");
    for (const path of ["/d", "/d/", `/d/${token}/x`, `/en/d/${token}`, "/dx/1"]) expect(accountOwnRoute("account", path)).toBeNull();
    expect(accountOwnRoute("preview", `/d/${token}`)).toBeNull();
    expect((await shape("preview.tallaby.com", `/d/${token}`)).status).toBe(308);
  });
  it("serves the template preview on preview.<root> and sends the rest to tallaby.com", async () => {
    expect(await shape("preview.tallaby.com", "/template-preview/sage?thumb=1")).toMatchObject({
      status: 200,
      location: null,
      rewrite: "/ar/template-preview/sage?thumb=1",
      robots: "noindex, nofollow",
    });
    expect(await shape("preview.tallaby.com", "/")).toMatchObject({ status: 308, location: `${MARKETING}/`, robots: "noindex, nofollow" });
    expect(await shape("preview.tallaby.com", "/auth")).toMatchObject({ status: 308, location: `${MARKETING}/auth` });
  });
});

describe("tallaby.com addresses with no site here", () => {
  const SITE = "https://www.tallaby.com";

  it("sends a reserved name to tallaby.com's home, for now only (307, never cached)", () => {
    for (const host of ["shop.tallaby.com", "help.tallaby.com", "themes.tallaby.com", "docs.tallaby.com", "apps.tallaby.com", "tallaby.com", "a.b.tallaby.com"]) {
      const response = strayPlatformResponse(host, SITE);
      expect(response?.status, host).toBe(307);
      expect(response?.headers.get("location"), host).toBe(`${SITE}/`);
      expect(response?.headers.get("cache-control"), host).toBe("no-store");
    }
  });

  it("answers 503 on tallaby.com itself, so it can't redirect to itself", () => {
    const response = strayPlatformResponse("www.tallaby.com", SITE);
    expect(response?.status).toBe(503);
    expect(response?.headers.get("retry-after")).toBe("30");
    expect(response?.headers.get("location")).toBeNull();
    expect(strayPlatformResponse("tallaby.com", "https://tallaby.com")?.status).toBe(503);
  });

  it("leaves stores, sellers' domains, IPs and local development alone", () => {
    for (const host of ["sara.tallaby.com", "faster-eg.com", "nottallaby.com", "127.0.0.1:3000", "localhost:3000", null]) {
      expect(strayPlatformResponse(host, SITE), String(host)).toBeNull();
    }
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    for (const host of ["localhost:3000", "www.localhost:3000", "themes.localhost:3000"]) expect(strayPlatformResponse(host, SITE), host).toBeNull();
  });

  it("is what the proxy does", async () => {
    expect(await shape("shop.tallaby.com", "/pricing")).toMatchObject({ status: 307, location: `${MARKETING}/`, rewrite: null });
    expect((await shape("tallaby.com", "/storefront/x")).rewrite).toBeNull();
  });
});

describe("a store product that doesn't exist (F-185e)", () => {
  const BROWSER = "Mozilla/5.0 Chrome/140";
  /** The user agent the page is given: the marker makes Next.js send the page whole, with its own status. */
  const agentFor = async (host: string, path: string, headers: Record<string, string> = {}, method = "GET") => {
    const request = new NextRequest(new URL(`http://${host}${path}`), { method, headers: { host, "user-agent": BROWSER, ...headers } });
    const response = await proxy(request);
    expect(response.headers.get("x-middleware-rewrite")).toContain("/storefront/");
    return response.headers.get("x-middleware-request-user-agent");
  };

  beforeEach(() => {
    storeProductAt.mockClear();
  });

  it("sends the page whole, on a subdomain and a seller's own domain, in either language", async () => {
    for (const [host, path, key] of [
      ["sara.tallaby.com", "/products/gone", "sara/ar/gone"],
      ["sara.tallaby.com", "/products/gone/?utm_source=fb", "sara/ar/gone"],
      ["faster-eg.com", "/en/products/gone", "faster/en/gone"],
      ["sara.tallaby.com", "/products/%D9%85%D8%B5", "sara/ar/%D9%85%D8%B5"],
      ["sara.tallaby.com", "/products/%E0%A4%A", "sara/ar/%E0%A4%A"],
    ] as const) {
      expect(await agentFor(host, path), `${host}${path}`).toBe(`${BROWSER} ${WHOLE_PAGE_AGENT}`);
      expect(storeProductAt).toHaveBeenLastCalledWith(key);
    }
    expect(await agentFor("sara.tallaby.com", "/products/gone", {}, "HEAD")).toContain(WHOLE_PAGE_AGENT);
  });

  it("leaves a real product as it was", async () => {
    expect(await agentFor("faster-eg.com", "/products/bag")).toBe(BROWSER);
  });

  it("looks nothing up for other pages, moves inside the store and posts", async () => {
    expect(await agentFor("sara.tallaby.com", "/")).toBe(BROWSER);
    expect(await agentFor("sara.tallaby.com", "/products?q=gone")).toBe(BROWSER);
    expect(await agentFor("sara.tallaby.com", "/products/gone", { "sec-fetch-dest": "empty" })).toBe(BROWSER);
    expect(await agentFor("sara.tallaby.com", "/products/gone", {}, "POST")).toBe(BROWSER);
    expect(storeProductAt).not.toHaveBeenCalled();
  });

  it("the marker is one next.config.mjs sends whole", () => {
    const config = readFileSync(new URL("../next.config.mjs", import.meta.url), "utf8");
    expect(/htmlLimitedBots:\s*\/(.+)\/i,/.exec(config)?.[1]?.split("|")).toContain(WHOLE_PAGE_AGENT);
  });
});

describe("the store domain itself (F-185c)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
  });

  it("answers a noindex 404 on the root, www. and every name that is no store", async () => {
    for (const host of ["mytallaby.com", "www.mytallaby.com", "shop.mytallaby.com", "a.b.mytallaby.com", "MyTallaby.com:443"]) {
      for (const path of ["/", "/en", "/auth", "/robots.txt", "/sitemap.xml", "/favicon.ico"]) {
        expect(await shape(host, path), `${host}${path}`).toEqual({
          status: 404,
          location: null,
          rewrite: null,
          next: null,
          robots: "noindex, nofollow",
        });
      }
    }
  });

  it("leaves stores, the stores sitemap, tallaby.com and sellers' domains alone", async () => {
    expect((await shape("sara.mytallaby.com", "/")).rewrite).toContain("/ar/storefront/sara");
    expect((await shape("stores.mytallaby.com", "/sitemap.xml")).rewrite).toBe("/api/stores-sitemap");
    for (const host of ["sara.mytallaby.com", "tallaby.com", "account.tallaby.com", "souq.tallaby.com", "faster-eg.com", "notmytallaby.com", "127.0.0.1:3000", "localhost:3000", null]) {
      expect(noStoreResponse(host), String(host)).toBeNull();
    }
  });

  it("does nothing while stores live on tallaby.com, or in local development", () => {
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "");
    for (const host of ["tallaby.com", "www.tallaby.com", "shop.tallaby.com"]) expect(noStoreResponse(host), host).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(noStoreResponse("localhost:3000")).toBeNull();
  });
});

describe("proxy on every other host (unchanged)", () => {
  it("routes a store subdomain and a custom domain through the storefront", async () => {
    expect(await shape("sara.tallaby.com", "/")).toMatchObject({ robots: null });
    expect((await shape("sara.tallaby.com", "/")).rewrite).toContain("/ar/storefront/sara");
    expect((await shape("faster-eg.com", "/products/bag")).rewrite).toContain("/ar/storefront/faster/products/bag");
    expect((await shape("faster-eg.com", "/products/bag")).robots).toBeNull();
    expect((await shape("unknown-shop.com", "/")).status).toBe(404);
  });
});

describe("proxy on www. of a custom domain", () => {
  it("sends www. to the apex row (308), keeping the path and query", async () => {
    expect(await shape("www.faster-eg.com", "/products/bag?color=red&utm_source=fb")).toMatchObject({
      status: 308,
      location: "https://faster-eg.com/products/bag?color=red&utm_source=fb",
      rewrite: null,
    });
    expect((await shape("www.faster-eg.com", "/")).location).toBe("https://faster-eg.com/");
  });

  it("keeps serving the apex itself, with no redirect", async () => {
    const apex = await shape("faster-eg.com", "/");
    expect(apex.status).not.toBe(308);
    expect(apex.location).toBeNull();
    expect(apex.rewrite).toContain("/ar/storefront/faster");
  });

  it("serves a store stored on its www. host as-is", async () => {
    const www = await shape("www.ward-eg.com", "/products/rose");
    expect(www.location).toBeNull();
    expect(www.rewrite).toContain("/ar/storefront/ward/products/rose");
  });

  it("404s a www. host whose apex is not an active custom domain", async () => {
    for (const host of ["www.unknown-shop.com", "ward-eg.com", "www.www.faster-eg.com"]) {
      expect(await shape(host, "/")).toMatchObject({ status: 404, location: null });
    }
  });

  it("leaves store subdomains and tallaby hosts unchanged", async () => {
    const { storeHostForCustomDomain } = await import("@/lib/custom-domain-lookup");
    vi.mocked(storeHostForCustomDomain).mockClear();
    expect((await shape("sara.tallaby.com", "/")).rewrite).toContain("/ar/storefront/sara");
    for (const host of ["tallaby.com", "www.tallaby.com", "account.tallaby.com"]) {
      expect((await shape(host, "/")).status).not.toBe(404);
    }
    // Platform hosts never reach the custom-domain lookup (or its www. fallback).
    expect(storeHostForCustomDomain).not.toHaveBeenCalled();
  });
});
