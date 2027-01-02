import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "@/proxy";
import { DOCS_SECTIONS } from "./docs-sections";
import { docsHreflang, docsMarkdownUrl, docsPath, docsUrl } from "./docs-urls.lib";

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
    ["/", "/en/docs-site"],
    ["/ar", "/ar/docs-site"],
    ["/orders/shipping", "/en/docs-site/orders/shipping"],
    ["/ar/orders/shipping?x=1", "/ar/docs-site/orders/shipping?x=1"],
    ["/orders/shipping.md", "/en/docs-site/orders/shipping/md"],
    ["/ar/orders/shipping.md", "/ar/docs-site/orders/shipping/md"],
    ["/orders", "/en/docs-site/orders"],
    ["/ar/orders", "/ar/docs-site/orders"],
    ["/ar/orders.md", "/ar/docs-site/orders/md"],
    ["/robots.txt", "/en/docs-site/files/robots"],
    ["/sitemap.xml", "/en/docs-site/files/sitemap"],
    ["/llms.txt", "/en/docs-site/files/llms"],
    ["/llms-ar.txt", "/en/docs-site/files/llms-ar"],
    ["/llms-full.txt", "/en/docs-site/files/llms-full"],
    ["/llms-full-ar.txt", "/en/docs-site/files/llms-full-ar"],
    ["/search.json", "/en/docs-site/files/search"],
    ["/ar/search.json", "/ar/docs-site/files/search"],
  ])("serves %s", async (path, target) => {
    expect((await ask(`https://docs.tallaby.com${path}`)).rewrite).toBe(target);
  });

  it.each(["/nope", "/nope/page", "/nope.md", "/orders/md", "/orders/a/b", "/files/robots", "/docs-site/orders/shipping", "/ar/robots.txt", "/pricing", "/storefront/x", "/Orders/shipping"])(
    "shows the docs 404 for %s",
    async (path) => {
      expect((await ask(`https://docs.tallaby.com${path}`)).rewrite).toMatch(/^\/(ar|en)\/docs-site\/_missing$/);
    },
  );

  it("drops the English prefix for good, keeping the query", async () => {
    expect(await ask("https://docs.tallaby.com/en/orders/shipping?x=1")).toMatchObject({ status: 308, location: "https://docs.tallaby.com/orders/shipping?x=1" });
    expect((await ask("https://docs.tallaby.com/en")).location).toBe("https://docs.tallaby.com/");
  });

  it.each([
    ["/marketing/media-buyers", "/marketing/freelancers"],
    ["/ar/marketing/media-buyers?x=1", "/ar/marketing/freelancers?x=1"],
    ["/marketing/media-buyers.md", "/marketing/freelancers.md"],
  ])("sends the renamed page %s to its new address for good", async (from, to) => {
    expect(await ask(`https://docs.tallaby.com${from}`)).toMatchObject({ status: 308, location: `https://docs.tallaby.com${to}` });
  });

  it.each([
    ["/orders/shipping", "/en/docs-site/orders/shipping/md"],
    ["/ar/orders", "/ar/docs-site/orders/md"],
    ["/", "/en/docs-site/files/llms"],
    ["/ar", "/ar/docs-site/files/llms-ar"],
    ["/orders/shipping.md", "/en/docs-site/orders/shipping/md"],
    ["/sitemap.xml", "/en/docs-site/files/sitemap"],
    ["/nope", "/en/docs-site/_missing"],
  ])("gives Markdown at %s to whoever asks for it", async (path, target) => {
    expect((await ask(`https://docs.tallaby.com${path}`, { accept: "text/markdown, text/html;q=0.9, */*;q=0.8" })).rewrite).toBe(target);
  });

  it.each(["text/html,application/xhtml+xml,*/*;q=0.8", "*/*", "text/html, text/markdown;q=0"])("gives the page to %s", async (accept) => {
    expect((await ask("https://docs.tallaby.com/orders/shipping", { accept })).rewrite).toBe("/en/docs-site/orders/shipping");
  });

  it("makes no session call and never guesses the language", async () => {
    const arabic = { "cf-ipcountry": "EG", "x-vercel-ip-country": "EG", "accept-language": "ar-EG", "sec-fetch-dest": "document" };
    expect((await ask("https://docs.tallaby.com/orders/shipping", arabic)).rewrite).toBe("/en/docs-site/orders/shipping");
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("works on docs.localhost in development", async () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect((await ask("http://docs.localhost:3004/ar/orders/shipping")).rewrite).toBe("/ar/docs-site/orders/shipping");
    expect((await ask("http://localhost:3004/docs")).location).toBe("http://docs.localhost:3004/");
  });
});

describe("every docs section reaches the proxy", () => {
  // The matcher keeps /api/ and a few files for the app itself: a section with such a name would be a 404 (it happened with "api").
  const matcher = new RegExp(`^${config.matcher[0]}$`);
  it.each(DOCS_SECTIONS.map(({ id }) => id))("%s", (id) => {
    for (const path of [`/${id}`, `/${id}/page`, `/${id}/page.md`, `/ar/${id}/page`]) expect(matcher.test(path), path).toBe(true);
  });
  it("and /api/ doesn't", () => expect(matcher.test("/api/page")).toBe(false));
});

describe("the docs from tallaby.com", () => {
  it.each([
    ["https://www.tallaby.com/docs", "https://docs.tallaby.com/"],
    ["https://tallaby.com/docs/orders/shipping?x=1", "https://docs.tallaby.com/orders/shipping?x=1"],
    ["https://www.tallaby.com/en/docs", "https://docs.tallaby.com/"],
    ["https://www.tallaby.com/en/docs/orders/shipping", "https://docs.tallaby.com/orders/shipping"],
    ["https://www.tallaby.com/ar/docs/orders/shipping", "https://docs.tallaby.com/ar/orders/shipping"],
  ])("sends %s to the docs host", async (from, to) => {
    expect(await ask(from)).toMatchObject({ status: 308, location: to });
  });

  it.each(["/docs-site", "/en/docs-site", "/ar/docs-site/orders/shipping"])("hides the internal path %s", async (path) => {
    expect((await ask(`https://www.tallaby.com${path}`)).status).toBe(404);
  });

  it("keeps tallaby.com's own pages and files", async () => {
    expect((await ask("https://www.tallaby.com/llms.txt")).passed).toBe(true);
    expect((await ask("https://www.tallaby.com/robots.txt")).passed).toBe(true);
    expect((await ask("https://www.tallaby.com/documents")).rewrite).toBe("/ar/documents");
  });
});

describe("docs addresses", () => {
  it("prefixes Arabic only", () => {
    expect(docsPath("en", "/")).toBe("/");
    expect(docsPath("ar", "/")).toBe("/ar");
    expect(docsPath("ar", "/#orders")).toBe("/ar#orders");
    expect(docsPath("en", "/#orders")).toBe("/#orders");
    expect(docsPath("ar", "/orders/shipping#zones")).toBe("/ar/orders/shipping#zones");
    expect(docsUrl("en", "/")).toBe("https://docs.tallaby.com");
    expect(docsUrl("ar", "/")).toBe("https://docs.tallaby.com/ar");
    expect(docsHreflang("/orders")).toEqual({ en: "https://docs.tallaby.com/orders", ar: "https://docs.tallaby.com/ar/orders", "x-default": "https://docs.tallaby.com/orders" });
  });
});

describe("the Markdown twin each docs page advertises", () => {
  // <link rel="alternate" type="text/markdown"> is read by crawlers and AI assistants: it must never be a 404 (the Arabic home pointed at /ar/llms.txt).
  it.each(["en", "ar"].flatMap((locale) => ["/", "/orders", "/orders/shipping"].map((path) => [locale, path])))("%s %s", async (locale, path) => {
    const result = await ask(docsMarkdownUrl(locale, path));
    expect(result.rewrite).not.toMatch(/_missing$/);
    if (path === "/") expect(result.rewrite).toBe(`/en/docs-site/files/${locale === "ar" ? "llms-ar" : "llms"}`);
  });

  it("is the index of its language for the home pages", () => {
    expect(docsMarkdownUrl("en", "/")).toBe("https://docs.tallaby.com/llms.txt");
    expect(docsMarkdownUrl("ar", "/")).toBe("https://docs.tallaby.com/llms-ar.txt");
    expect(docsMarkdownUrl("ar", "/orders/shipping")).toBe("https://docs.tallaby.com/ar/orders/shipping.md");
  });
});
