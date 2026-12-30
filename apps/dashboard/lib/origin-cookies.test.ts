import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

/** Where a visitor came from, kept until they open a store (F-202d). The rules themselves: packages/lib/src/sales/origin.lib.test.ts. */
vi.mock("@/supabase/middleware", () => ({ requestedLink: () => null, updateSession: vi.fn(async (_request: unknown, response: Response) => response) }));
beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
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

describe("the first page a visitor opens in the dashboard", () => {
  it("is remembered, and the code decides which cookie a link sets", async () => {
    expect(await visit("https://app.tallaby.com/signup?ref=E123406&utm_source=tiktok")).toMatchObject({ emp: "E123406", ref: undefined, src: { path: "/signup", utm: { source: "tiktok" } } });
    expect(await visit("https://app.tallaby.com/signup?ref=AB3CDEF")).toMatchObject({ emp: undefined, ref: "AB3CDEF" });
  });

  it.each([
    ["a move inside the dashboard", "https://app.tallaby.com/signup", { headers: { "sec-fetch-dest": "empty", accept: "*/*" } }],
    ["a prefetch", "https://app.tallaby.com/signup", { headers: { "sec-purpose": "prefetch" } }],
    ["a form", "https://app.tallaby.com/signup", { method: "POST" }],
    ["a file for programs", "https://app.tallaby.com/.well-known/oauth", {}],
  ])("never for %s", async (_, url, options) => expect((await visit(`${url}?ref=E123406`, options)).names).toEqual([]));
});
