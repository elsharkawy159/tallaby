import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Where a visitor came from, kept until they open a store (F-202d). The rules themselves: packages/lib/src/sales/origin.lib.test.ts. */
vi.mock("@/supabase/middleware", () => ({ updateSession: vi.fn(async (_request: unknown, response: Response) => response) }));
vi.mock("../supabase/middleware", () => ({ updateSession: vi.fn(async (_request: unknown, response: Response) => response) }));
vi.mock("@/lib/custom-domain-lookup", () => {
  const store = { subdomain: "faster", customDomain: null, defaultLocale: "ar", locales: ["ar"] };
  return { readyStoreLanguages: async () => new Set(), storeHostForCustomDomain: async () => store, storeHostForSubdomain: async () => store, storeProductAt: async () => true };
});
const { proxy } = await import("@/proxy");
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
  vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
});
afterEach(() => vi.unstubAllEnvs());

const page = { "sec-fetch-dest": "document", accept: "text/html" };
/** The names of the cookies set, with the first touch read. */
async function visit(url: string, { headers = {}, cookie = "", method = "GET" }: { headers?: Record<string, string>; cookie?: string; method?: string } = {}) {
  const response = await proxy(new NextRequest(url, { method, headers: { host: new URL(url).host, ...page, ...headers, ...(cookie && { cookie }) } }));
  const mine = response.cookies.getAll().filter(({ name }) => name.startsWith("tallaby_"));
  const value = (name: string) => mine.find((one) => one.name === name)?.value;
  const src = value("tallaby_src");
  return { names: mine.map(({ name }) => name).sort(), ref: value("tallaby_ref"), emp: value("tallaby_emp"), src: src ? JSON.parse(src) : null };
}

describe("the first page a visitor opens on the marketplace's hosts", () => {
  it("is remembered on souq. and account., and the code decides which cookie a link sets", async () => {
    expect(await visit("https://souq.tallaby.com/?ref=E123406")).toMatchObject({ emp: "E123406", src: { path: "/" } });
    expect(await visit("https://account.tallaby.com/auth?ref=E123406")).toMatchObject({ emp: "E123406", ref: undefined, src: { path: "/auth" } });
    expect(await visit("https://account.tallaby.com/auth?ref=AB3CDEF")).toMatchObject({ emp: undefined, ref: "AB3CDEF" });
  });

  it("holds no order number or secret of the address", async () => {
    const { src } = await visit("https://account.tallaby.com/orders/9b2f0c1e-1111-4222-8333-444455556666");
    expect(src.path).toBe("/orders/:id");
  });

  it.each([
    ["a store", "https://faster.mytallaby.com/", {}],
    ["a store's checkout", "https://faster.mytallaby.com/checkout", {}],
    ["a store's sign-in", "https://faster.mytallaby.com/auth", {}],
    ["a store's own domain", "https://faster-eg.com/", {}],
    ["a store's own domain, checkout", "https://faster-eg.com/checkout", {}],
    ["an old store address", "https://faster.tallaby.com/", {}],
    ["a move inside the site", "https://souq.tallaby.com/", { headers: { "sec-fetch-dest": "empty", accept: "*/*" } }],
    ["a page inside a frame", "https://preview.tallaby.com/template-preview", { headers: { "sec-fetch-dest": "iframe" } }],
    ["a download", "https://account.tallaby.com/d/abc", {}],
    ["an API call", "https://account.tallaby.com/api/x", {}],
  ])("never for %s", async (_, url, options) => {
    const { names } = await visit(`${url}?ref=E123406`, options);
    expect(names.filter((name) => name !== "tallaby_ref")).toEqual([]);
  });
});
