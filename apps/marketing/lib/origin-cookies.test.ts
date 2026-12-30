import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

/** Where a visitor came from, kept until they open a store (F-202d). The rules themselves: packages/lib/src/sales/origin.lib.test.ts. */
vi.mock("@/supabase/middleware", () => ({ updateSession: vi.fn(async (_request: unknown, response: Response) => response) }));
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

describe("the first page a visitor opens", () => {
  it("is remembered with its campaign and the site before it", async () => {
    const got = await visit("https://tallaby.com/en/pricing?utm_source=fb&utm_medium=paid&fbclid=x", { headers: { referer: "https://l.facebook.com/l.php?u=1" } });
    expect(got.src).toMatchObject({ path: "/en/pricing", utm: { source: "fb", medium: "paid" }, ref: "l.facebook.com", ad: "meta" });
  });

  it.each(["https://docs.tallaby.com/en", "https://themes.tallaby.com/themes", "https://apps.tallaby.com/en"])("also on %s", async (url) => {
    const got = await visit(`${url}?ref=E123406`);
    expect(got.src).toMatchObject({ path: new URL(url).pathname });
    expect(got.emp).toBe("E123406");
  });

  it("the code decides which cookie a link sets", async () => {
    expect(await visit("https://tallaby.com/en?ref=e123406")).toMatchObject({ names: ["tallaby_emp", "tallaby_src"], emp: "E123406" });
    expect(await visit("https://tallaby.com/en?ref=AB3CDEF")).toMatchObject({ names: ["tallaby_ref", "tallaby_src"], ref: "AB3CDEF" });
  });

  it("a partner's link and an employee's never block each other", async () => {
    expect(await visit("https://tallaby.com/en?ref=AB3CDEF", { cookie: "tallaby_emp=E123406" })).toMatchObject({ ref: "AB3CDEF" });
    expect(await visit("https://tallaby.com/en?ref=E123406", { cookie: "tallaby_ref=AB3CDEF" })).toMatchObject({ emp: "E123406" });
  });

  it("sets nothing again on the next page", async () => {
    const { src } = await visit("https://tallaby.com/en");
    expect((await visit("https://tallaby.com/en/pricing?ref=E000001", { cookie: `tallaby_emp=E123406; tallaby_src=${encodeURIComponent(JSON.stringify(src))}` })).names).toEqual([]);
  });

  it.each([
    ["a move inside the site", "https://tallaby.com/en", { headers: { "sec-fetch-dest": "empty", accept: "*/*" } }],
    ["a prefetch", "https://tallaby.com/en", { headers: { "sec-purpose": "prefetch" } }],
    ["robots.txt", "https://tallaby.com/robots.txt", {}],
    ["the docs' robots.txt", "https://docs.tallaby.com/robots.txt", {}],
    ["a sitemap", "https://themes.tallaby.com/sitemap.xml", {}],
    ["a text file for AI", "https://docs.tallaby.com/llms.txt", {}],
    ["a WhatsApp button's link", "https://tallaby.com/wa/t/abc", {}],
    ["a seller's store", "https://faster.tallaby.com/", {}],
    ["a seller's domain", "https://faster-eg.com/", {}],
  ])("never for %s", async (_, url, options) => expect((await visit(`${url}?ref=E123406`, options)).names).toEqual([]));
});
