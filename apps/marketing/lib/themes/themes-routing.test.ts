import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { offeredTemplates } from "@workspace/lib/store-sites/server";
import { RETIRED_THEMES } from "@workspace/store-sections/retired-themes";
import { platformRedirects } from "../../platform-redirects.mjs";
import { redirects } from "../../redirects.mjs";
import { DELETED_TEMPLATES, isInternalThemesPath, templatesRedirect, themesDecision } from "./themes-routing";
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

describe("themes that left the gallery (F-179)", () => {
  it("sends each old page to the theme that serves its trade now", async () => {
    const offered = offeredTemplates().map(({ key }) => key);
    for (const [key, replacement] of Object.entries(RETIRED_THEMES)) {
      expect(offered).not.toContain(key);
      expect(offered).toContain(replacement);
    }
    expect(await ask("https://themes.tallaby.com/en/themes/sitara?x=1")).toMatchObject({ status: 307, location: "https://themes.tallaby.com/en/themes/riwaq?x=1" });
    expect(await ask("https://themes.tallaby.com/themes/sitara")).toMatchObject({ status: 307, location: "https://themes.tallaby.com/themes/riwaq" });
  });
});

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
    expect((await ask("https://docs.tallaby.com/themes-site/themes")).rewrite).toBe("/en/docs-site/_missing");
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

describe("tallaby.com/templates moved here (F-122)", () => {
  it.each([
    ["/templates", "/themes"],
    ["/en/templates", "/en/themes"],
    ["/ar/templates", "/themes"],
    ["/templates/vella", "/themes/vella"],
    ["/en/templates/vella", "/en/themes/vella"],
    // The theme page always shows the theme's own edition.
    ["/templates/vella?edition=dresses&utm_source=x", "/themes/vella?utm_source=x"],
    ["/templates?category=fa&niche=dresses&utm_source=x", "/themes?industry=fa&niche=dresses&utm_source=x"],
    ["/en/templates?category=fa", "/en/themes?industry=fa"],
    ["/templates?industry=be,fa", "/themes?industry=fa%2Cbe"],
    ["/templates?industry=be&category=fa", "/themes?industry=fa%2Cbe"],
    ["/templates?category=all", "/themes"],
    ["/templates?industry=all&sort=newest", "/themes"],
    ["/templates?category=nope&sort=price", "/themes"],
    ["/templates?sort=featured", "/themes?sort=featured"],
    ["/templates?niche=", "/themes"],
    ["/templates?utm_source=a&utm_campaign=b%20c&ref=omar&fbclid=1", "/themes?utm_source=a&utm_campaign=b+c&ref=omar&fbclid=1"],
    // Never a theme: the themes 404.
    ["/templates/no-such-theme", "/themes/no-such-theme"],
    ["/templates/a/b", "/themes/a/b"],
    // Deleted templates went to their industry's list.
    ["/templates/lulu", "/themes?industry=jw"],
    ["/en/templates/sakan?utm_source=x", "/en/themes?industry=ho&utm_source=x"],
  ])("%s → %s", async (from, to) => {
    for (const origin of ["https://www.tallaby.com", "https://tallaby.com"]) {
      expect(await ask(`${origin}${from}`)).toMatchObject({ status: 308, location: `https://themes.tallaby.com${to}` });
    }
  });

  it("sends an English browser to the language of the address, in one step", async () => {
    const english = { "cf-ipcountry": "US", "accept-language": "en-US", "sec-fetch-dest": "document" };
    expect((await ask("https://www.tallaby.com/templates", english)).location).toBe("https://themes.tallaby.com/themes");
  });

  it("remembers an affiliate link before leaving tallaby.com", async () => {
    const response = await proxy(new NextRequest("https://www.tallaby.com/templates?ref=AB3CDEF", { headers: { host: "www.tallaby.com" } }));
    expect(response.headers.get("location")).toBe("https://themes.tallaby.com/themes?ref=AB3CDEF");
    expect(response.headers.get("set-cookie")).toContain("AB3CDEF");
  });

  it.each(["/template-preview/vella", "/template-previews/vella.ar.webp", "/templates-x", "/pricing", "/themes", "/docs/templates"])("leaves %s alone", (path) => {
    expect(templatesRedirect(path, "")).toBeNull();
  });

  it("is the only redirect those addresses have", () => {
    const rows = [...redirects, ...platformRedirects("tallaby.com")] as { source: string; destination: string }[];
    expect(rows.filter((row) => row.source.includes("/templates") || row.destination.includes("/templates"))).toEqual([]);
  });

  it("has no deleted template that is a theme again", () => {
    expect(Object.values(DELETED_TEMPLATES).flat().filter((key) => offeredTemplates().some((template) => template.key === key))).toEqual([]);
  });

  it("works in development", async () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect((await ask("http://localhost:3004/en/templates/vella")).location).toBe("http://themes.localhost:3004/en/themes/vella");
  });
});
