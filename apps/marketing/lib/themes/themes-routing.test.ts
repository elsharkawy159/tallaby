import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { isInternalThemesPath, themesDecision } from "./themes-routing";
import { themesHreflang, themesPath, themesUrl } from "./themes-urls.lib";

vi.mock("@/supabase/middleware", () => ({ updateSession: vi.fn(async (_request: unknown, response: Response) => response) }));
const { updateSession } = await import("@/supabase/middleware");

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

async function ask(url: string, headers: Record<string, string> = {}) {
  const response = await proxy(new NextRequest(url, { headers: { host: new URL(url).host, ...headers } }));
  const rewrite = response.headers.get("x-middleware-rewrite");
  return {
    status: response.status,
    location: response.headers.get("location"),
    rewrite: rewrite ? new URL(rewrite).pathname + new URL(rewrite).search : null,
    passed: response.headers.get("x-middleware-next") === "1",
  };
}

describe("themes.tallaby.com routing (F-122)", () => {
  it.each([
    ["/", "/ar/themes-site"],
    ["/en", "/en/themes-site"],
    ["/themes", "/ar/themes-site/themes"],
    ["/en/themes", "/en/themes-site/themes"],
    ["/themes?industry=fashion&page=2", "/ar/themes-site/themes?industry=fashion&page=2"],
    ["/themes/tallaby-classic", "/ar/themes-site/themes/tallaby-classic"],
    ["/en/themes/tallaby-classic?x=1", "/en/themes-site/themes/tallaby-classic?x=1"],
    ["/collections/new", "/ar/themes-site/collections/new"],
    ["/en/collections/new", "/en/themes-site/collections/new"],
    ["/robots.txt", "/ar/themes-site/files/robots"],
    ["/sitemap.xml", "/ar/themes-site/files/sitemap"],
  ])("serves %s", async (path, target) => {
    expect((await ask(`https://themes.tallaby.com${path}`)).rewrite).toBe(target);
  });

  it.each([
    ["/pricing", "ar"],
    ["/en/pricing", "en"],
    ["/themes/a/b", "ar"],
    ["/en/themes/a/b", "en"],
    ["/themes/Vella", "ar"],
    ["/themes/vella.md", "ar"],
    ["/collections", "ar"],
    ["/collections/a/b", "ar"],
    ["/en/robots.txt", "en"],
    ["/en/sitemap.xml", "en"],
    ["/files/robots", "ar"],
    ["/themes-site/themes", "ar"],
    ["/en/themes-site/themes", "en"],
    ["/docs-site", "ar"],
    ["/docs", "ar"],
    ["/storefront/x", "ar"],
    ["/llms.txt", "ar"],
  ])("shows the themes 404 for %s", async (path, locale) => {
    expect((await ask(`https://themes.tallaby.com${path}`)).rewrite).toBe(`/${locale}/themes-site/_missing`);
  });

  it("drops the Arabic prefix for good, keeping the query", async () => {
    expect(await ask("https://themes.tallaby.com/ar/themes?x=1")).toMatchObject({ status: 308, location: "https://themes.tallaby.com/themes?x=1" });
    expect((await ask("https://themes.tallaby.com/ar")).location).toBe("https://themes.tallaby.com/");
  });

  it("shares tallaby.com's readable sitemap page", async () => {
    expect(themesDecision("/sitemap.xsl")).toEqual({ action: "pass" });
    expect((await ask("https://themes.tallaby.com/sitemap.xsl")).passed).toBe(true);
  });

  it("makes no session call and never guesses the language", async () => {
    const english = { "cf-ipcountry": "US", "x-vercel-ip-country": "US", "accept-language": "en-US", "sec-fetch-dest": "document" };
    expect((await ask("https://themes.tallaby.com/themes", english)).rewrite).toBe("/ar/themes-site/themes");
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("works on themes.localhost in development", async () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect((await ask("http://themes.localhost:3004/en/themes")).rewrite).toBe("/en/themes-site/themes");
    expect((await ask("http://themes.localhost:3004/ar/themes")).location).toBe("http://themes.localhost:3004/themes");
  });
});

describe("the internal themes path", () => {
  it.each(["/themes-site", "/themes-site/x", "/ar/themes-site", "/en/themes-site/x"])("hides %s on tallaby.com", async (path) => {
    expect(isInternalThemesPath(path)).toBe(true);
    expect((await ask(`https://www.tallaby.com${path}`)).status).toBe(404);
  });

  it("is not served by the docs host either", async () => {
    expect((await ask("https://docs.tallaby.com/themes-site/themes")).rewrite).toBe("/ar/docs-site/_missing");
  });

  it.each(["/", "/themes", "/en/themes", "/themes-sites", "/templates"])("doesn't claim %s", (path) => {
    expect(isInternalThemesPath(path)).toBe(false);
  });
});

describe("themes addresses", () => {
  it("prefixes English only", () => {
    expect(themesPath("ar", "/")).toBe("/");
    expect(themesPath("en", "/")).toBe("/en");
    expect(themesPath("en", "/#top")).toBe("/en#top");
    expect(themesPath("ar", "/themes/vella")).toBe("/themes/vella");
    expect(themesPath("en", "/themes?industry=fashion")).toBe("/en/themes?industry=fashion");
    expect(themesUrl("ar", "/")).toBe("https://themes.tallaby.com");
    expect(themesUrl("en", "/")).toBe("https://themes.tallaby.com/en");
    expect(themesUrl("en", "/themes/vella")).toBe("https://themes.tallaby.com/en/themes/vella");
  });

  it("lists both languages, Arabic as the default", () => {
    expect(themesHreflang("/themes")).toEqual({
      ar: "https://themes.tallaby.com/themes",
      en: "https://themes.tallaby.com/en/themes",
      "x-default": "https://themes.tallaby.com/themes",
    });
  });
});
