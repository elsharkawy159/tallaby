import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { isApiPath, legacyRedirectHeaders, legacyRedirectStatus, legacyStoreRedirectTarget } from "./legacy-store-host.lib";

// faster has its own domain; plain has none; anything else is no store.
const storeHostForSubdomain = vi.fn(async (sub: string) =>
  sub === "faster"
    ? { subdomain: "faster", customDomain: "faster-eg.com", defaultLocale: "ar", locales: ["ar", "en"] }
    : sub === "plain"
      ? { subdomain: "plain", customDomain: null, defaultLocale: "ar", locales: ["ar", "en"] }
      : null,
);
// "oldplain" is now plain, "oldfaster" is now faster.
const renamedStoreHost = vi.fn(async (sub: string) => (sub.startsWith("old") ? storeHostForSubdomain(sub.slice(3)) : null));
vi.mock("@/lib/custom-domain-lookup", () => ({
  renamedStoreHost: (sub: string) => renamedStoreHost(sub),
  storeHostForSubdomain: (sub: string) => storeHostForSubdomain(sub),
  storeHostForCustomDomain: vi.fn(async () => null),
  readyStoreLanguages: vi.fn(async () => new Set()),
}));
vi.mock("@/supabase/middleware", () => ({
  updateSession: vi.fn(async (_request: NextRequest, response: NextResponse) => response),
}));

const { proxy, config } = await import("@/proxy");

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
  vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
  storeHostForSubdomain.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("legacy store host helpers", () => {
  it("301 for GET/HEAD, 308 for anything else", () => {
    expect(legacyRedirectStatus("GET")).toBe(301);
    expect(legacyRedirectStatus("head")).toBe(301);
    for (const m of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) expect(legacyRedirectStatus(m)).toBe(308);
  });

  it("keeps path and query; pages go to the custom domain, API paths to the new subdomain", () => {
    expect(legacyStoreRedirectTarget("faster", "/en/products/x?ref=1", null)).toBe("https://faster.mytallaby.com/en/products/x?ref=1");
    expect(legacyStoreRedirectTarget("faster", "/", "faster-eg.com")).toBe("https://faster-eg.com/");
    expect(legacyStoreRedirectTarget("faster", "/api/store-payments/return?o=1", "faster-eg.com")).toBe(
      "https://faster.mytallaby.com/api/store-payments/return?o=1",
    );
  });

  it("knows API paths and caches only page redirects", () => {
    expect(isApiPath("/api/feeds/google.xml")).toBe(true);
    expect(isApiPath("/apis")).toBe(false);
    expect(legacyRedirectHeaders("/api/x")).toEqual({ "Cache-Control": "no-store" });
    expect(legacyRedirectHeaders("/robots.txt")).toEqual({ "Cache-Control": "public, max-age=86400" });
  });
});

function send(host: string, path: string, method = "GET") {
  return proxy(new NextRequest(new URL(`https://${host}${path}`), { method, headers: { host, "accept-language": "ar" } }));
}

describe("proxy on an old store address", () => {
  it.each([
    ["/", "https://plain.mytallaby.com/"],
    ["/en/products/shirt?color=red", "https://plain.mytallaby.com/en/products/shirt?color=red"],
    ["/robots.txt", "https://plain.mytallaby.com/robots.txt"],
    ["/sitemap.xml", "https://plain.mytallaby.com/sitemap.xml"],
    ["/api/feeds/google.xml?k=1", "https://plain.mytallaby.com/api/feeds/google.xml?k=1"],
  ])("GET %s → 301 %s", async (path, location) => {
    const response = await send("plain.tallaby.com", path);
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe(location);
  });

  it("sends pages of a store with its own domain straight there, in one lookup", async () => {
    const response = await send("faster.tallaby.com", "/cart?x=1");
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://faster-eg.com/cart?x=1");
    expect(storeHostForSubdomain).toHaveBeenCalledTimes(1);
  });

  it("keeps a POST a POST (308) and never looks the store up for an API path", async () => {
    const response = await send("faster.tallaby.com", "/api/store-payments/return", "POST");
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://faster.mytallaby.com/api/store-payments/return");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(storeHostForSubdomain).not.toHaveBeenCalled();
  });

  it("still redirects a label that is no store", async () => {
    const response = await send("nosuchstore.tallaby.com", "/x");
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://nosuchstore.mytallaby.com/x");
  });

  it("leaves reserved platform hosts and other hosts' API paths alone", async () => {
    const account = await send("account.tallaby.com", "/api/auth/callback");
    expect(account.status).toBe(200);
    expect(account.headers.get("x-middleware-next")).toBe("1");
    const store = await send("plain.mytallaby.com", "/api/feeds/google.xml");
    expect(store.headers.get("x-middleware-next")).toBe("1");
    expect(store.headers.get("location")).toBeNull();
  });

  it("does nothing while stores share the platform root", async () => {
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "");
    const response = await send("plain.tallaby.com", "/api/feeds/google.xml");
    expect(response.headers.get("location")).toBeNull();
  });
});

describe("proxy on a renamed store's old name", () => {
  it.each([
    ["/", "https://plain.mytallaby.com/"],
    ["/en/products/shirt?color=red", "https://plain.mytallaby.com/en/products/shirt?color=red"],
    ["/sitemap.xml", "https://plain.mytallaby.com/sitemap.xml"],
  ])("GET %s → 301 to the same page", async (path, location) => {
    const response = await send("oldplain.mytallaby.com", path);
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe(location);
    expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
  });

  it("goes straight to the store's own domain", async () => {
    const response = await send("oldfaster.mytallaby.com", "/products/shirt");
    expect(response.headers.get("location")).toBe("https://faster-eg.com/products/shirt");
  });

  it("never asks for a store that has the name now, and shows an unknown name as before", async () => {
    renamedStoreHost.mockClear();
    expect((await send("plain.mytallaby.com", "/products")).headers.get("location")).toBeNull();
    expect(renamedStoreHost).not.toHaveBeenCalled();
    expect((await send("nosuchstore.mytallaby.com", "/products")).headers.get("location")).toBeNull();
  });
});

describe("proxy matcher for API paths", () => {
  const entry = config.matcher.find((m): m is { source: string; has: { type: string; value: string }[] } => typeof m !== "string");
  const hostPattern = new RegExp(`^${entry!.has[0]!.value}$`);

  it("matches old store hosts only", () => {
    expect(entry!.source).toBe("/api/:path*");
    for (const host of ["faster.tallaby.com", "a-1.tallaby.com"]) expect(hostPattern.test(host)).toBe(true);
    for (const host of ["tallaby.com", "www.tallaby.com", "account.tallaby.com", "preview.tallaby.com", "souq.tallaby.com", "souk.tallaby.com", "faster.mytallaby.com", "faster-eg.com", "a.b.tallaby.com"]) {
      expect(hostPattern.test(host)).toBe(false);
    }
  });
});
