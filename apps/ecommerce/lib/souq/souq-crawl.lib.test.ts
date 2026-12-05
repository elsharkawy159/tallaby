import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import { serializeRobots } from "@/lib/sitemap/robots.lib";
import { buildSouqSitemapEntries, serializeSouqSitemap, souqRobotsFile, souqSitemapCategories } from "./souq-crawl.lib";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
afterEach(() => vi.unstubAllEnvs());

function node(slug: string, directCount: number, children: SouqCategoryNode[] = []): SouqCategoryNode {
  const totalCount = children.reduce((s, c) => s + c.totalCount, directCount);
  return { id: slug, parentId: null, slug, name: slug, nameAr: slug, imageUrl: null, image: null, directCount, totalCount, children };
}

describe("souqRobotsFile", () => {
  const text = serializeRobots(souqRobotsFile("https://souq.tallaby.com"));

  it("allows all, keeps search and filter/sort parameters out, and names the sitemap", () => {
    expect(text).toContain("User-Agent: *\nAllow: /\n");
    for (const line of ["Disallow: /search", "Disallow: /en/search", "Disallow: /*?sort=", "Disallow: /*&sort=", "Disallow: /*?store=", "Disallow: /*?q=", "Disallow: /*&dept="]) {
      expect(text).toContain(`${line}\n`);
    }
    expect(text).toContain("Sitemap: https://souq.tallaby.com/sitemap.xml\n");
  });

  it("keeps crawlers off the buy links, not off pages whose path starts with go", () => {
    expect(text).toContain("Disallow: /go?\n");
    expect(text).toContain("Disallow: /en/go?\n");
    expect(text).not.toContain("Disallow: /go\n");
  });

  it("never disallows paging or the whole site for search engines", () => {
    expect(text).not.toMatch(/Disallow: \/\*[?&]page=/);
    expect(text.split("User-Agent: GPTBot")[0]).not.toContain("Disallow: /\n");
  });
});

describe("souq sitemap", () => {
  const tree = [
    node("wrapper", 0, [node("only-child", 8)]), // collapsed: only the child is listed
    node("electronics", 2, [node("phones", 10), node("cables", 3)]), // cables is thin
    node("tiny", 2),
  ];

  it("lists category link targets that are not thin", () => {
    expect(souqSitemapCategories(tree).map((n) => n.slug)).toEqual(["only-child", "electronics", "phones"]);
  });

  it("lists home, deals, the stores index, categories and stores in both locales with alternates", () => {
    const entries = buildSouqSitemapEntries({
      tree,
      stores: [{ subdomain: "ward" }],
      newestProductAt: "2026-12-01T10:00:00.000Z",
      newestDealAt: null,
      hasDeals: true,
    });
    expect(entries.map((e) => e.url)).toEqual([
      "https://souq.tallaby.com/",
      "https://souq.tallaby.com/en",
      "https://souq.tallaby.com/deals",
      "https://souq.tallaby.com/en/deals",
      "https://souq.tallaby.com/stores",
      "https://souq.tallaby.com/en/stores",
      "https://souq.tallaby.com/c/only-child",
      "https://souq.tallaby.com/en/c/only-child",
      "https://souq.tallaby.com/c/electronics",
      "https://souq.tallaby.com/en/c/electronics",
      "https://souq.tallaby.com/c/phones",
      "https://souq.tallaby.com/en/c/phones",
      "https://souq.tallaby.com/s/ward",
      "https://souq.tallaby.com/en/s/ward",
    ]);
    expect(entries[0]!.lastModified).toBe("2026-12-01T10:00:00.000Z");
    expect(entries[4]!.alternates).toEqual({
      ar: "https://souq.tallaby.com/stores",
      en: "https://souq.tallaby.com/en/stores",
      "x-default": "https://souq.tallaby.com/stores",
    });
    expect(entries[7]!.alternates).toEqual({
      ar: "https://souq.tallaby.com/c/only-child",
      en: "https://souq.tallaby.com/en/c/only-child",
      "x-default": "https://souq.tallaby.com/c/only-child",
    });
  });

  it("leaves deals and the stores index out when there are none, and writes no stylesheet line", () => {
    const entries = buildSouqSitemapEntries({ tree: [], stores: [], newestProductAt: null, newestDealAt: null, hasDeals: false });
    expect(entries).toHaveLength(2);
    const xml = serializeSouqSitemap(entries);
    expect(xml).not.toContain("xml-stylesheet");
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="en" href="https://souq.tallaby.com/en" />');
  });
});
