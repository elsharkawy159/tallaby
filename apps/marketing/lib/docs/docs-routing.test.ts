import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { docsPath, docsUrl } from "./docs-urls.lib";

vi.mock("@/supabase/middleware", () => ({ updateSession: vi.fn(async (_request: unknown, response: Response) => response) }));
const { updateSession } = await import("@/supabase/middleware");

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

async function ask(url: string, headers: Record<string, string> = {}) {
  const { host, pathname, search } = new URL(url);
  const response = await proxy(new NextRequest(url, { headers: { host, ...headers } }));
  const rewrite = response.headers.get("x-middleware-rewrite");
  return {
    status: response.status,
    location: response.headers.get("location"),
    rewrite: rewrite ? new URL(rewrite).pathname + new URL(rewrite).search : null,
    passed: response.headers.get("x-middleware-next") === "1",
    asked: pathname + search,
  };
}

describe("docs.tallaby.com routing (F-123)", () => {
  it.each([
    ["/", "/ar/docs-site"],
    ["/en", "/en/docs-site"],
    ["/orders/shipping", "/ar/docs-site/orders/shipping"],
    ["/en/orders/shipping?x=1", "/en/docs-site/orders/shipping?x=1"],
    ["/orders/shipping.md", "/ar/docs-site/orders/shipping/md"],
    ["/en/orders/shipping.md", "/en/docs-site/orders/shipping/md"],
    ["/orders", "/ar/docs-site/orders"],
    ["/en/orders", "/en/docs-site/orders"],
    ["/en/orders.md", "/en/docs-site/orders/md"],
    ["/robots.txt", "/ar/docs-site/files/robots"],
    ["/sitemap.xml", "/ar/docs-site/files/sitemap"],
    ["/llms.txt", "/ar/docs-site/files/llms"],
    ["/llms-full.txt", "/ar/docs-site/files/llms-full"],
    ["/llms-full-ar.txt", "/ar/docs-site/files/llms-full-ar"],
    ["/search.json", "/ar/docs-site/files/search"],
    ["/en/search.json", "/en/docs-site/files/search"],
  ])("serves %s", async (path, target) => {
    expect((await ask(`https://docs.tallaby.com${path}`)).rewrite).toBe(target);
  });

  it.each(["/nope", "/nope/page", "/nope.md", "/orders/md", "/orders/a/b", "/files/robots", "/docs-site/orders/shipping", "/en/robots.txt", "/pricing", "/storefront/x", "/Orders/shipping"])(
    "shows the docs 404 for %s",
    async (path) => {
      expect((await ask(`https://docs.tallaby.com${path}`)).rewrite).toMatch(/^\/(ar|en)\/docs-site\/_missing$/);
    },
  );

  it("drops the Arabic prefix for good, keeping the query", async () => {
    expect(await ask("https://docs.tallaby.com/ar/orders/shipping?x=1")).toMatchObject({ status: 308, location: "https://docs.tallaby.com/orders/shipping?x=1" });
    expect((await ask("https://docs.tallaby.com/ar")).location).toBe("https://docs.tallaby.com/");
  });

  it("makes no session call and never guesses the language", async () => {
    const english = { "cf-ipcountry": "US", "x-vercel-ip-country": "US", "accept-language": "en-US", "sec-fetch-dest": "document" };
    expect((await ask("https://docs.tallaby.com/orders/shipping", english)).rewrite).toBe("/ar/docs-site/orders/shipping");
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("works on docs.localhost in development", async () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect((await ask("http://docs.localhost:3004/en/orders/shipping")).rewrite).toBe("/en/docs-site/orders/shipping");
    expect((await ask("http://localhost:3004/docs")).location).toBe("http://docs.localhost:3004/");
  });
});

describe("the docs from tallaby.com", () => {
  it.each([
    ["https://www.tallaby.com/docs", "https://docs.tallaby.com/"],
    ["https://tallaby.com/docs/orders/shipping?x=1", "https://docs.tallaby.com/orders/shipping?x=1"],
    ["https://www.tallaby.com/en/docs", "https://docs.tallaby.com/en"],
    ["https://www.tallaby.com/en/docs/orders/shipping", "https://docs.tallaby.com/en/orders/shipping"],
    ["https://www.tallaby.com/ar/docs/orders/shipping", "https://docs.tallaby.com/orders/shipping"],
  ])("sends %s to the docs host", async (from, to) => {
    expect(await ask(from)).toMatchObject({ status: 308, location: to });
  });

  it.each(["/docs-site", "/ar/docs-site", "/en/docs-site/orders/shipping"])("hides the internal path %s", async (path) => {
    expect((await ask(`https://www.tallaby.com${path}`)).status).toBe(404);
  });

  it("keeps tallaby.com's own pages and files", async () => {
    expect((await ask("https://www.tallaby.com/llms.txt")).passed).toBe(true);
    expect((await ask("https://www.tallaby.com/robots.txt")).passed).toBe(true);
    expect((await ask("https://www.tallaby.com/documents")).rewrite).toBe("/ar/documents");
  });
});

describe("docs addresses", () => {
  it("prefixes English only", () => {
    expect(docsPath("ar", "/")).toBe("/");
    expect(docsPath("en", "/")).toBe("/en");
    expect(docsPath("en", "/#orders")).toBe("/en#orders");
    expect(docsPath("ar", "/#orders")).toBe("/#orders");
    expect(docsPath("en", "/orders/shipping#zones")).toBe("/en/orders/shipping#zones");
    expect(docsUrl("ar", "/")).toBe("https://docs.tallaby.com");
    expect(docsUrl("en", "/")).toBe("https://docs.tallaby.com/en");
  });
});
